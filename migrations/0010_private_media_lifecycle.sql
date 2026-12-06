-- Durable multipart cleanup and fail-closed private-media inspection state.
-- This migration is independent of the optional PR #4 and PR #5 schema additions.
ALTER TABLE media_multipart_uploads
  ADD COLUMN last_activity_at TEXT;
UPDATE media_multipart_uploads SET last_activity_at = created_at WHERE last_activity_at IS NULL;
ALTER TABLE media_multipart_uploads
  ADD COLUMN cleanup_state TEXT NOT NULL DEFAULT 'active'
  CHECK (cleanup_state IN ('active','claimed','retry','orphan_review'));
ALTER TABLE media_multipart_uploads
  ADD COLUMN cleanup_attempts INTEGER NOT NULL DEFAULT 0 CHECK (cleanup_attempts >= 0);
ALTER TABLE media_multipart_uploads
  ADD COLUMN cleanup_lease_token TEXT;
ALTER TABLE media_multipart_uploads
  ADD COLUMN cleanup_lease_until TEXT;
ALTER TABLE media_multipart_uploads
  ADD COLUMN cleanup_last_error TEXT
  CHECK (cleanup_last_error IS NULL OR length(cleanup_last_error) <= 80);

CREATE INDEX media_multipart_cleanup_due
  ON media_multipart_uploads(status, cleanup_state, last_activity_at, cleanup_lease_until);

CREATE TABLE media_inspections (
  id TEXT PRIMARY KEY,
  media_id TEXT NOT NULL UNIQUE REFERENCES media_assets(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending','clean','infected','error')),
  scanner_name TEXT,
  scanner_version TEXT,
  signature_database_version TEXT,
  sha256 TEXT,
  attempts INTEGER NOT NULL DEFAULT 0 CHECK (attempts >= 0),
  lease_token TEXT,
  lease_until TEXT,
  last_error_code TEXT
    CHECK (last_error_code IS NULL OR length(last_error_code) <= 80),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  scanned_at TEXT,
  CHECK (
    status != 'clean' OR (
      scanner_name IS NOT NULL AND length(trim(scanner_name)) > 0
      AND scanner_version IS NOT NULL AND length(trim(scanner_version)) > 0
      AND signature_database_version IS NOT NULL AND length(trim(signature_database_version)) > 0
      AND sha256 IS NOT NULL AND length(sha256) = 64
      AND sha256 NOT GLOB '*[^0-9a-f]*'
      AND scanned_at IS NOT NULL
    )
  )
);

CREATE INDEX media_inspections_queue
  ON media_inspections(status, lease_until, created_at);

CREATE TRIGGER media_inspection_clean_requires_verified_metadata
BEFORE UPDATE OF status ON media_inspections
WHEN NEW.status = 'clean'
BEGIN
  SELECT CASE WHEN
    NEW.scanner_name IS NULL OR length(trim(NEW.scanner_name)) = 0
    OR NEW.scanner_version IS NULL OR length(trim(NEW.scanner_version)) = 0
    OR NEW.signature_database_version IS NULL OR length(trim(NEW.signature_database_version)) = 0
    OR NEW.sha256 IS NULL OR length(NEW.sha256) != 64
    OR NEW.sha256 GLOB '*[^0-9a-f]*'
    OR NEW.scanned_at IS NULL
  THEN RAISE(ABORT, 'clean inspection requires scanner identity, SHA-256 and scan timestamp') END;
END;
