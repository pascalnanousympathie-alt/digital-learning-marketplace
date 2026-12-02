CREATE TABLE media_multipart_uploads (
  id TEXT PRIMARY KEY,
  product_id TEXT NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  owner_user_id TEXT NOT NULL REFERENCES users(id),
  media_id TEXT NOT NULL UNIQUE,
  object_key TEXT NOT NULL UNIQUE,
  upload_id TEXT NOT NULL UNIQUE,
  original_filename TEXT NOT NULL,
  mime_type TEXT NOT NULL CHECK (mime_type IN ('application/pdf','video/mp4','video/webm')),
  total_size INTEGER NOT NULL CHECK (total_size > 0),
  part_size INTEGER NOT NULL CHECK (part_size >= 5242880),
  uploaded_parts_json TEXT NOT NULL DEFAULT '[]',
  status TEXT NOT NULL DEFAULT 'uploading' CHECK (status IN ('uploading')),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX media_multipart_owner_product ON media_multipart_uploads(owner_user_id, product_id, status);
CREATE INDEX media_multipart_created ON media_multipart_uploads(created_at);
