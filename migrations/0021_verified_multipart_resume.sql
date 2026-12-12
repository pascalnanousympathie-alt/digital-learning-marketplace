-- Optional verified resume protocol; legacy transfers retain NULL.
-- Deploy only after review; activation requires all writers sharing D1 aligned.
ALTER TABLE media_multipart_uploads ADD COLUMN resume_manifest_json TEXT
  CHECK (resume_manifest_json IS NULL OR
    (json_valid(resume_manifest_json) AND json_type(resume_manifest_json) = 'array'
      AND length(resume_manifest_json) <= 18000
      AND part_size = 8388608 AND total_size <= 2147483648
      AND json_array_length(resume_manifest_json) = (total_size + part_size - 1) / part_size));

CREATE TRIGGER multipart_resume_manifest_immutable
BEFORE UPDATE OF resume_manifest_json, total_size, part_size, media_id, owner_user_id, product_id, upload_id, object_key
ON media_multipart_uploads
WHEN OLD.resume_manifest_json IS NOT NULL AND (
  NEW.resume_manifest_json IS NOT OLD.resume_manifest_json OR NEW.total_size IS NOT OLD.total_size
  OR NEW.part_size IS NOT OLD.part_size OR NEW.media_id IS NOT OLD.media_id
  OR NEW.owner_user_id IS NOT OLD.owner_user_id OR NEW.product_id IS NOT OLD.product_id
  OR NEW.upload_id IS NOT OLD.upload_id OR NEW.object_key IS NOT OLD.object_key)
BEGIN
  SELECT RAISE(ABORT, 'Verified multipart identity is immutable');
END;

CREATE TRIGGER multipart_resume_manifest_cannot_attach_later
BEFORE UPDATE OF resume_manifest_json ON media_multipart_uploads
WHEN OLD.resume_manifest_json IS NULL AND NEW.resume_manifest_json IS NOT NULL
BEGIN
  SELECT RAISE(ABORT, 'Verified multipart identity must exist at creation');
END;

CREATE TRIGGER multipart_resume_manifest_validate
BEFORE INSERT ON media_multipart_uploads
WHEN NEW.resume_manifest_json IS NOT NULL
BEGIN
  SELECT CASE WHEN EXISTS (
    SELECT 1 FROM json_each(NEW.resume_manifest_json)
    WHERE type <> 'text' OR length(value) <> 64 OR value GLOB '*[^0-9a-f]*'
  ) THEN RAISE(ABORT, 'Invalid verified multipart hash') END;
  SELECT CASE WHEN NEW.uploaded_parts_json <> '[]'
    THEN RAISE(ABORT, 'Verified multipart must start empty') END;
END;

CREATE TRIGGER multipart_resume_parts_validate
BEFORE UPDATE OF uploaded_parts_json ON media_multipart_uploads
WHEN OLD.resume_manifest_json IS NOT NULL
BEGIN
  SELECT CASE WHEN NOT json_valid(NEW.uploaded_parts_json)
    OR json_type(NEW.uploaded_parts_json) <> 'array'
    THEN RAISE(ABORT, 'Invalid verified multipart parts') END;
  SELECT CASE WHEN EXISTS (
    SELECT 1 FROM json_each(NEW.uploaded_parts_json) AS part
    WHERE COALESCE(json_type(part.value,'$.partNumber'),'') <> 'integer'
      OR COALESCE(json_extract(part.value,'$.partNumber'),0) < 1
      OR json_extract(part.value,'$.partNumber') > json_array_length(OLD.resume_manifest_json)
      OR COALESCE(json_type(part.value,'$.etag'),'') <> 'text'
      OR COALESCE(length(json_extract(part.value,'$.etag')),0) NOT BETWEEN 1 AND 256
      OR COALESCE(json_extract(part.value,'$.sha256'),'') <>
        COALESCE(json_extract(OLD.resume_manifest_json,'$[' || (json_extract(part.value,'$.partNumber') - 1) || ']'),'invalid')
  ) OR (
    SELECT COUNT(DISTINCT json_extract(value,'$.partNumber')) FROM json_each(NEW.uploaded_parts_json)
  ) <> json_array_length(NEW.uploaded_parts_json)
  THEN RAISE(ABORT, 'Unverified multipart block') END;
  SELECT CASE WHEN EXISTS (
    SELECT 1 FROM json_each(OLD.uploaded_parts_json) AS old_part
    WHERE NOT EXISTS (
      SELECT 1 FROM json_each(NEW.uploaded_parts_json) AS new_part
      WHERE json_extract(new_part.value,'$.partNumber') = json_extract(old_part.value,'$.partNumber')
    )
  ) THEN RAISE(ABORT, 'Verified multipart receipt cannot disappear') END;
END;
