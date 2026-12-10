-- Record explicit seller consent for each individual private file before it can be scanned.
-- Existing multipart uploads default to no consent and must be restarted by the seller.
ALTER TABLE media_multipart_uploads
  ADD COLUMN scan_consent_accepted INTEGER NOT NULL DEFAULT 0
  CHECK (scan_consent_accepted IN (0, 1));
ALTER TABLE media_multipart_uploads
  ADD COLUMN scan_consent_notice_version TEXT;
ALTER TABLE media_multipart_uploads
  ADD COLUMN scan_consent_version TEXT;
ALTER TABLE media_multipart_uploads
  ADD COLUMN scan_consent_notice_sha256 TEXT
  CHECK (scan_consent_notice_sha256 IS NULL OR
    (length(scan_consent_notice_sha256) = 64 AND scan_consent_notice_sha256 NOT GLOB '*[^0-9a-f]*'));
ALTER TABLE media_multipart_uploads
  ADD COLUMN scan_consent_text_sha256 TEXT
  CHECK (scan_consent_text_sha256 IS NULL OR
    (length(scan_consent_text_sha256) = 64 AND scan_consent_text_sha256 NOT GLOB '*[^0-9a-f]*'));
ALTER TABLE media_multipart_uploads
  ADD COLUMN scan_consent_accepted_at TEXT;

CREATE TABLE media_scan_consents (
  id TEXT PRIMARY KEY,
  media_id TEXT NOT NULL UNIQUE REFERENCES media_assets(id) ON DELETE CASCADE,
  seller_user_id TEXT NOT NULL REFERENCES users(id),
  notice_version TEXT NOT NULL CHECK (length(trim(notice_version)) BETWEEN 1 AND 40),
  consent_version TEXT NOT NULL CHECK (length(trim(consent_version)) BETWEEN 1 AND 40),
  notice_text_sha256 TEXT NOT NULL
    CHECK (length(notice_text_sha256) = 64 AND notice_text_sha256 NOT GLOB '*[^0-9a-f]*'),
  consent_text_sha256 TEXT NOT NULL
    CHECK (length(consent_text_sha256) = 64 AND consent_text_sha256 NOT GLOB '*[^0-9a-f]*'),
  accepted_at TEXT NOT NULL,
  revoked_at TEXT,
  source TEXT NOT NULL DEFAULT 'seller_upload_ui'
    CHECK (source IN ('seller_upload_ui')),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CHECK (revoked_at IS NULL OR julianday(revoked_at) >= julianday(accepted_at))
);

CREATE INDEX media_scan_consents_seller
  ON media_scan_consents(seller_user_id, accepted_at);

CREATE TRIGGER media_scan_consent_matches_product_owner
BEFORE INSERT ON media_scan_consents
BEGIN
  SELECT CASE WHEN NOT EXISTS (
    SELECT 1 FROM media_assets m
    JOIN products p ON p.id = m.product_id
    WHERE m.id = NEW.media_id AND p.owner_user_id = NEW.seller_user_id
  ) THEN RAISE(ABORT, 'scan consent seller must own the media product') END;
END;

CREATE TRIGGER media_scan_consent_evidence_immutable
BEFORE UPDATE OF media_id, seller_user_id, notice_version, consent_version,
  notice_text_sha256, consent_text_sha256, accepted_at, source
ON media_scan_consents
BEGIN
  SELECT RAISE(ABORT, 'scan consent evidence is immutable');
END;

CREATE TRIGGER media_scan_consent_revocation_once
BEFORE UPDATE OF revoked_at ON media_scan_consents
WHEN OLD.revoked_at IS NOT NULL OR NEW.revoked_at IS NULL
BEGIN
  SELECT RAISE(ABORT, 'scan consent revocation is one-time and irreversible');
END;

CREATE TRIGGER media_scan_job_requires_active_seller_consent
BEFORE INSERT ON media_scan_jobs
BEGIN
  SELECT CASE WHEN NOT EXISTS (
    SELECT 1 FROM media_scan_consents c
    JOIN media_assets m ON m.id = c.media_id
    JOIN products p ON p.id = m.product_id
    WHERE c.media_id = NEW.media_id
      AND c.seller_user_id = p.owner_user_id
      AND c.revoked_at IS NULL
  ) THEN RAISE(ABORT, 'active per-file seller consent is required before scan job creation') END;
END;
