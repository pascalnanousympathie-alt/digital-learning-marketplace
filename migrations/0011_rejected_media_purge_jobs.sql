-- Durable, admin-requested purge workflow for rejected private media only.
ALTER TABLE media_assets ADD COLUMN purged_at TEXT;

CREATE TABLE media_purge_jobs (
  id TEXT PRIMARY KEY,
  media_id TEXT NOT NULL UNIQUE REFERENCES media_assets(id),
  product_id TEXT NOT NULL REFERENCES products(id),
  object_key TEXT NOT NULL,
  reason TEXT NOT NULL CHECK (length(trim(reason)) BETWEEN 5 AND 1000),
  requested_by TEXT NOT NULL REFERENCES users(id),
  status TEXT NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending','claimed','retry','deleted','orphan_review')),
  attempts INTEGER NOT NULL DEFAULT 0 CHECK (attempts >= 0),
  lease_token TEXT,
  lease_until TEXT,
  last_error_code TEXT CHECK (last_error_code IS NULL OR length(last_error_code) <= 80),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  completed_at TEXT,
  CHECK (
    (status = 'deleted' AND completed_at IS NOT NULL) OR
    (status != 'deleted' AND completed_at IS NULL)
  )
);

CREATE INDEX media_purge_queue
  ON media_purge_jobs(status, lease_until, created_at);

CREATE TRIGGER media_purge_job_snapshot_immutable
BEFORE UPDATE OF media_id, product_id, object_key, reason, requested_by, created_at
ON media_purge_jobs
BEGIN
  SELECT RAISE(ABORT, 'media purge job request is immutable');
END;

CREATE TRIGGER media_purge_job_no_delete
BEFORE DELETE ON media_purge_jobs
BEGIN
  SELECT RAISE(ABORT, 'media purge jobs are immutable');
END;
