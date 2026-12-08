-- Claim multipart finalization/abort atomically so concurrent requests cannot
-- complete or remove the same private object at the same time.
ALTER TABLE media_multipart_uploads
  ADD COLUMN completion_state TEXT NOT NULL DEFAULT 'open'
  CHECK (completion_state IN ('open','claimed','failed'));

ALTER TABLE media_multipart_uploads
  ADD COLUMN completion_token TEXT;

ALTER TABLE media_multipart_uploads
  ADD COLUMN completion_lease_until TEXT;

CREATE INDEX media_multipart_completion_lease
  ON media_multipart_uploads(status, completion_state, completion_lease_until);
