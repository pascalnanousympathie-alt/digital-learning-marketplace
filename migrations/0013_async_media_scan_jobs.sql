-- Durable nonce-bound jobs for asynchronous private-media scanning.
-- This schema does not dispatch a scanner or approve media by itself.
CREATE TABLE media_scan_jobs (
  id TEXT PRIMARY KEY,
  inspection_id TEXT NOT NULL REFERENCES media_inspections(id),
  media_id TEXT NOT NULL REFERENCES media_assets(id),
  object_key TEXT NOT NULL,
  object_size INTEGER NOT NULL CHECK (typeof(object_size) = 'integer' AND object_size > 0),
  attempt INTEGER NOT NULL CHECK (typeof(attempt) = 'integer' AND attempt > 0),
  nonce_sha256 TEXT NOT NULL UNIQUE
    CHECK (length(nonce_sha256) = 64 AND nonce_sha256 NOT GLOB '*[^0-9a-f]*'),
  lease_token_sha256 TEXT NOT NULL
    CHECK (length(lease_token_sha256) = 64 AND lease_token_sha256 NOT GLOB '*[^0-9a-f]*'),
  expires_at TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending','running','completed','failed','expired')),
  result_status TEXT CHECK (result_status IS NULL OR result_status IN ('clean','infected')),
  scanner_name TEXT,
  scanner_version TEXT,
  signature_database_version TEXT,
  sha256 TEXT CHECK (sha256 IS NULL OR (length(sha256) = 64 AND sha256 NOT GLOB '*[^0-9a-f]*')),
  bytes_scanned INTEGER CHECK (bytes_scanned IS NULL OR (typeof(bytes_scanned) = 'integer' AND bytes_scanned > 0)),
  scan_complete INTEGER CHECK (scan_complete IS NULL OR scan_complete IN (0,1)),
  limits_exceeded INTEGER CHECK (limits_exceeded IS NULL OR limits_exceeded IN (0,1)),
  callback_received_at TEXT,
  error_code TEXT CHECK (error_code IS NULL OR length(error_code) <= 80),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE (inspection_id, attempt),
  CHECK (
    status != 'completed' OR (
      callback_received_at IS NOT NULL
      AND result_status IS NOT NULL AND result_status IN ('clean','infected')
      AND scanner_name IS NOT NULL AND length(trim(scanner_name)) > 0
      AND scanner_version IS NOT NULL AND length(trim(scanner_version)) > 0
      AND signature_database_version IS NOT NULL AND length(trim(signature_database_version)) > 0
      AND sha256 IS NOT NULL
      AND bytes_scanned IS NOT NULL AND bytes_scanned = object_size
      AND scan_complete IS 1
      AND limits_exceeded IS 0
    )
  )
);

CREATE INDEX media_scan_jobs_due
  ON media_scan_jobs(status, expires_at, created_at);

CREATE UNIQUE INDEX media_scan_one_active_job
  ON media_scan_jobs(inspection_id)
  WHERE status IN ('pending','running');

CREATE TRIGGER media_scan_job_binding_matches_media_insert
BEFORE INSERT ON media_scan_jobs
BEGIN
  SELECT CASE WHEN NOT EXISTS (
    SELECT 1 FROM media_assets m
    JOIN media_inspections i ON i.media_id = m.id
    WHERE m.id = NEW.media_id
      AND i.id = NEW.inspection_id
      AND m.private_object_key = NEW.object_key
      AND m.byte_size = NEW.object_size
      AND m.review_status = 'pending'
      AND i.status IN ('pending','error')
  ) THEN RAISE(ABORT, 'scan job binding does not match pending private media') END;
END;

CREATE TRIGGER media_scan_job_binding_immutable
BEFORE UPDATE OF inspection_id, media_id, object_key, object_size, attempt,
  nonce_sha256, lease_token_sha256, expires_at, created_at
ON media_scan_jobs
BEGIN
  SELECT RAISE(ABORT, 'media scan job binding is immutable');
END;

CREATE TRIGGER media_scan_job_callback_once
BEFORE UPDATE ON media_scan_jobs
WHEN OLD.callback_received_at IS NOT NULL
BEGIN
  SELECT RAISE(ABORT, 'media scan callback is already consumed');
END;

CREATE TRIGGER media_scan_job_terminal_immutable
BEFORE UPDATE ON media_scan_jobs
WHEN OLD.status IN ('completed','failed','expired')
BEGIN
  SELECT RAISE(ABORT, 'terminal media scan job is immutable');
END;

CREATE TRIGGER media_scan_job_no_delete
BEFORE DELETE ON media_scan_jobs
BEGIN
  SELECT RAISE(ABORT, 'media scan jobs are immutable');
END;

CREATE TRIGGER media_scan_job_completion_updates_inspection
AFTER UPDATE OF status ON media_scan_jobs
WHEN NEW.status = 'completed'
BEGIN
  UPDATE media_inspections
  SET status = NEW.result_status,
      scanner_name = NEW.scanner_name,
      scanner_version = NEW.scanner_version,
      signature_database_version = NEW.signature_database_version,
      sha256 = NEW.sha256,
      scanned_at = NEW.callback_received_at,
      bytes_scanned = NEW.bytes_scanned,
      scan_complete = NEW.scan_complete,
      limits_exceeded = NEW.limits_exceeded,
      lease_token = NULL,
      lease_until = NULL,
      last_error_code = NULL,
      updated_at = NEW.callback_received_at
  WHERE id = NEW.inspection_id
    AND media_id = NEW.media_id
    AND status IN ('pending','error')
    AND EXISTS (
      SELECT 1 FROM media_assets
      WHERE id = NEW.media_id
        AND review_status = 'pending'
        AND private_object_key = NEW.object_key
        AND byte_size = NEW.object_size
    );
  SELECT CASE WHEN changes() != 1
    THEN RAISE(ABORT, 'completed scan job could not update its pending inspection') END;
  INSERT INTO audit_log (id, actor_user_id, action, resource_type, resource_id, metadata_json)
  VALUES (
    lower(hex(randomblob(16))),
    NULL,
    CASE NEW.result_status
      WHEN 'clean' THEN 'media_content_inspected_clean'
      ELSE 'media_content_inspected_infected'
    END,
    'media_asset',
    NEW.media_id,
    json_object(
      'scannerName', NEW.scanner_name,
      'scannerVersion', NEW.scanner_version,
      'signatureDatabaseVersion', NEW.signature_database_version,
      'sha256', NEW.sha256,
      'bytesScanned', NEW.bytes_scanned,
      'scanComplete', NEW.scan_complete,
      'limitsExceeded', NEW.limits_exceeded,
      'scanJobId', NEW.id
    )
  );
END;
