-- Persist complete scanner attestations beside the inspection decision.
-- A media row can be marked clean only when the stored scan covers its exact object size
-- and explicitly confirms completion with no exceeded limits.
ALTER TABLE media_inspections
  ADD COLUMN bytes_scanned INTEGER
  CHECK (bytes_scanned IS NULL OR (typeof(bytes_scanned) = 'integer' AND bytes_scanned > 0));

ALTER TABLE media_inspections
  ADD COLUMN scan_complete INTEGER
  CHECK (scan_complete IS NULL OR (typeof(scan_complete) = 'integer' AND scan_complete IN (0, 1)));

ALTER TABLE media_inspections
  ADD COLUMN limits_exceeded INTEGER
  CHECK (limits_exceeded IS NULL OR (typeof(limits_exceeded) = 'integer' AND limits_exceeded IN (0, 1)));

CREATE TRIGGER media_inspection_clean_requires_complete_attestation_insert
BEFORE INSERT ON media_inspections
WHEN NEW.status = 'clean'
BEGIN
  SELECT CASE WHEN
    NEW.scanner_name IS NULL OR length(trim(NEW.scanner_name)) = 0
    OR NEW.scanner_version IS NULL OR length(trim(NEW.scanner_version)) = 0
    OR NEW.signature_database_version IS NULL OR length(trim(NEW.signature_database_version)) = 0
    OR NEW.sha256 IS NULL OR length(NEW.sha256) != 64
    OR NEW.sha256 GLOB '*[^0-9a-f]*'
    OR NEW.scanned_at IS NULL
    OR NEW.bytes_scanned IS NULL
    OR NEW.bytes_scanned != (SELECT byte_size FROM media_assets WHERE id = NEW.media_id)
    OR NEW.scan_complete IS NOT 1
    OR NEW.limits_exceeded IS NOT 0
  THEN RAISE(ABORT, 'clean inspection requires complete scan attestation') END;
END;

CREATE TRIGGER media_inspection_clean_requires_complete_attestation_update
BEFORE UPDATE ON media_inspections
WHEN NEW.status = 'clean'
BEGIN
  SELECT CASE WHEN
    NEW.scanner_name IS NULL OR length(trim(NEW.scanner_name)) = 0
    OR NEW.scanner_version IS NULL OR length(trim(NEW.scanner_version)) = 0
    OR NEW.signature_database_version IS NULL OR length(trim(NEW.signature_database_version)) = 0
    OR NEW.sha256 IS NULL OR length(NEW.sha256) != 64
    OR NEW.sha256 GLOB '*[^0-9a-f]*'
    OR NEW.scanned_at IS NULL
    OR NEW.bytes_scanned IS NULL
    OR NEW.bytes_scanned != (SELECT byte_size FROM media_assets WHERE id = NEW.media_id)
    OR NEW.scan_complete IS NOT 1
    OR NEW.limits_exceeded IS NOT 0
  THEN RAISE(ABORT, 'clean inspection requires complete scan attestation') END;
END;
