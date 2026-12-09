-- Expand multipart upload MIME types for universal private media.
-- Rebuild the table because SQLite cannot alter the original CHECK constraint.
-- Existing upload rows and all cleanup/completion lease state are preserved.
CREATE TABLE media_multipart_uploads_new (
  id TEXT PRIMARY KEY,
  product_id TEXT NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  owner_user_id TEXT NOT NULL REFERENCES users(id),
  media_id TEXT NOT NULL UNIQUE,
  object_key TEXT NOT NULL UNIQUE,
  upload_id TEXT NOT NULL UNIQUE,
  original_filename TEXT NOT NULL,
  mime_type TEXT NOT NULL CHECK (mime_type IN (
    'application/pdf',
    'video/mp4',
    'video/webm',
    'application/zip',
    'application/vnd.rar',
    'application/x-7z-compressed',
    'application/gzip',
    'image/png',
    'image/jpeg',
    'image/gif',
    'image/bmp',
    'image/tiff',
    'image/webp',
    'audio/wav',
    'audio/mpeg',
    'audio/ogg',
    'audio/flac',
    'video/avi',
    'video/quicktime',
    'video/mpeg',
    'application/octet-stream'
  )),
  total_size INTEGER NOT NULL CHECK (total_size > 0),
  part_size INTEGER NOT NULL CHECK (part_size >= 5242880),
  uploaded_parts_json TEXT NOT NULL DEFAULT '[]',
  status TEXT NOT NULL DEFAULT 'uploading' CHECK (status IN ('uploading')),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  last_activity_at TEXT,
  cleanup_state TEXT NOT NULL DEFAULT 'active'
    CHECK (cleanup_state IN ('active','claimed','retry','orphan_review')),
  cleanup_attempts INTEGER NOT NULL DEFAULT 0 CHECK (cleanup_attempts >= 0),
  cleanup_lease_token TEXT,
  cleanup_lease_until TEXT,
  cleanup_last_error TEXT
    CHECK (cleanup_last_error IS NULL OR length(cleanup_last_error) <= 80),
  completion_state TEXT NOT NULL DEFAULT 'open'
    CHECK (completion_state IN ('open','claimed','failed')),
  completion_token TEXT,
  completion_lease_until TEXT
);

INSERT INTO media_multipart_uploads_new (
  id, product_id, owner_user_id, media_id, object_key, upload_id,
  original_filename, mime_type, total_size, part_size, uploaded_parts_json,
  status, created_at, last_activity_at, cleanup_state, cleanup_attempts,
  cleanup_lease_token, cleanup_lease_until, cleanup_last_error,
  completion_state, completion_token, completion_lease_until
)
SELECT
  id, product_id, owner_user_id, media_id, object_key, upload_id,
  original_filename, mime_type, total_size, part_size, uploaded_parts_json,
  status, created_at, last_activity_at, cleanup_state, cleanup_attempts,
  cleanup_lease_token, cleanup_lease_until, cleanup_last_error,
  completion_state, completion_token, completion_lease_until
FROM media_multipart_uploads;

DROP TABLE media_multipart_uploads;
ALTER TABLE media_multipart_uploads_new RENAME TO media_multipart_uploads;

CREATE INDEX media_multipart_owner_product
  ON media_multipart_uploads(owner_user_id, product_id, status);
CREATE INDEX media_multipart_created
  ON media_multipart_uploads(created_at);
CREATE INDEX media_multipart_cleanup_due
  ON media_multipart_uploads(status, cleanup_state, last_activity_at, cleanup_lease_until);
CREATE INDEX media_multipart_completion_lease
  ON media_multipart_uploads(status, completion_state, completion_lease_until);
