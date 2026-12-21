-- REVIEW ONLY outside migrations/. Requires 0020..0024. Apply in one transaction
-- with writers suspended and a tested backup. The policy table starts EMPTY.
-- Restore the pre-change backup for rollback before enabling any new writes.
DROP TRIGGER media_scan_job_requires_active_seller_consent;
DROP TRIGGER media_scan_consent_matches_product_owner;
DROP TRIGGER media_scan_consent_evidence_immutable;
DROP TRIGGER media_scan_consent_revocation_once;
DROP INDEX media_scan_consents_seller;
ALTER TABLE media_scan_consents RENAME TO prior_consents;
CREATE TABLE media_scan_consents (
  id TEXT NOT NULL PRIMARY KEY,
  revision INTEGER NOT NULL DEFAULT 0 CHECK(typeof(revision)='integer' AND revision>=0),
  media_id TEXT NOT NULL REFERENCES media_assets(id) ON DELETE CASCADE,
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
    CHECK (source IN ('seller_upload_ui','seller_renewal_ui')),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CHECK (revoked_at IS NULL OR julianday(revoked_at) >= julianday(accepted_at))
);


INSERT INTO media_scan_consents(id,media_id,seller_user_id,notice_version,consent_version,
  notice_text_sha256,consent_text_sha256,accepted_at,revoked_at,source,created_at)
SELECT id,media_id,seller_user_id,notice_version,consent_version,
  notice_text_sha256,consent_text_sha256,accepted_at,revoked_at,source,created_at FROM prior_consents;
DROP TABLE prior_consents;
CREATE UNIQUE INDEX media_consent_revision ON media_scan_consents(media_id,revision);
CREATE UNIQUE INDEX media_consent_active ON media_scan_consents(media_id) WHERE revoked_at IS NULL;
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

CREATE TRIGGER consent_identity_locked BEFORE UPDATE OF id,revision,created_at ON media_scan_consents
BEGIN SELECT RAISE(ABORT,'history protected'); END;
CREATE TRIGGER consent_no_delete BEFORE DELETE ON media_scan_consents
WHEN EXISTS (SELECT 1 FROM media_assets WHERE id=OLD.media_id)
BEGIN SELECT RAISE(ABORT,'history protected'); END;
CREATE TRIGGER consent_cancel_jobs AFTER UPDATE OF revoked_at ON media_scan_consents
BEGIN
  UPDATE media_scan_jobs SET status='expired',error_code='consent_revoked',updated_at=NEW.revoked_at
    WHERE media_id=NEW.media_id AND status IN ('pending','running');
  UPDATE media_inspections SET lease_token=NULL,lease_until=NULL,updated_at=NEW.revoked_at
    WHERE media_id=NEW.media_id AND status IN ('pending','error');
END;

-- Only an independently reviewed operator process may install a policy.
CREATE TABLE media_consent_policy (
  singleton INTEGER PRIMARY KEY CHECK(singleton=1),
  notice_version TEXT NOT NULL CHECK(length(trim(notice_version)) BETWEEN 1 AND 40 AND lower(notice_version) NOT LIKE '%draft%'),
  consent_version TEXT NOT NULL CHECK(length(trim(consent_version)) BETWEEN 1 AND 40 AND lower(consent_version) NOT LIKE '%draft%'),
  notice_hash TEXT NOT NULL CHECK(length(notice_hash)=64 AND notice_hash NOT GLOB '*[^0-9a-f]*'),
  consent_hash TEXT NOT NULL CHECK(length(consent_hash)=64 AND consent_hash NOT GLOB '*[^0-9a-f]*')
);
CREATE TRIGGER consent_job_exact_policy BEFORE INSERT ON media_scan_jobs
WHEN NOT EXISTS (
  SELECT 1 FROM media_scan_consents c JOIN media_consent_policy p
    ON c.notice_version=p.notice_version AND c.consent_version=p.consent_version
    AND c.notice_text_sha256=p.notice_hash AND c.consent_text_sha256=p.consent_hash
  WHERE c.media_id=NEW.media_id AND c.revoked_at IS NULL
)
BEGIN SELECT RAISE(ABORT,'no consent for approved policy'); END;

CREATE TABLE media_consent_decisions (
  request_id TEXT PRIMARY KEY NOT NULL,
  media_id TEXT NOT NULL REFERENCES media_assets(id) ON DELETE CASCADE,
  actor TEXT NOT NULL REFERENCES users(id),
  prior_id TEXT NOT NULL,
  prior_revoked_at TEXT,
  decision TEXT NOT NULL CHECK(decision IN ('withdraw','renew')),
  notice_version TEXT,consent_version TEXT,notice_hash TEXT,consent_hash TEXT,
  decided_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE TRIGGER consent_decision_immutable BEFORE UPDATE ON media_consent_decisions
BEGIN SELECT RAISE(ABORT,'history protected'); END;
CREATE TRIGGER consent_decision_no_delete BEFORE DELETE ON media_consent_decisions
WHEN EXISTS (SELECT 1 FROM media_assets WHERE id=OLD.media_id)
BEGIN SELECT RAISE(ABORT,'history protected'); END;

-- AFTER INSERT keeps idempotent ON CONFLICT DO NOTHING retries side-effect free.
CREATE TRIGGER consent_decide AFTER INSERT ON media_consent_decisions
BEGIN
  SELECT CASE WHEN NOT EXISTS (
    SELECT 1 FROM media_scan_consents c
    JOIN media_assets m ON m.id=c.media_id JOIN products p ON p.id=m.product_id
    WHERE c.id=NEW.prior_id AND c.media_id=NEW.media_id
      AND c.seller_user_id=NEW.actor AND p.owner_user_id=NEW.actor
      AND c.revoked_at IS NEW.prior_revoked_at
      AND (NEW.decision='renew' OR c.revoked_at IS NULL)
      AND julianday(NEW.decided_at)>=julianday(coalesce(c.revoked_at,c.accepted_at))
      AND c.revision=(SELECT max(revision) FROM media_scan_consents WHERE media_id=NEW.media_id)
  ) THEN RAISE(ABORT,'stale or unauthorized decision') END;
  SELECT CASE WHEN NEW.decision='renew' AND NOT EXISTS (
    SELECT 1 FROM media_consent_policy WHERE notice_version=NEW.notice_version
      AND consent_version=NEW.consent_version AND notice_hash=NEW.notice_hash
      AND consent_hash=NEW.consent_hash
  ) THEN RAISE(ABORT,'unapproved policy') END;
  UPDATE media_scan_consents SET revoked_at=NEW.decided_at
    WHERE id=NEW.prior_id AND revoked_at IS NULL;
  INSERT INTO media_scan_consents(id,revision,media_id,seller_user_id,notice_version,consent_version,
    notice_text_sha256,consent_text_sha256,accepted_at,source)
    SELECT NEW.request_id,revision+1,NEW.media_id,NEW.actor,NEW.notice_version,NEW.consent_version,
      NEW.notice_hash,NEW.consent_hash,NEW.decided_at,'seller_renewal_ui'
    FROM media_scan_consents WHERE id=NEW.prior_id AND NEW.decision='renew';
END;
