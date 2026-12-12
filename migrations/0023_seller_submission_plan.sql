-- A submitted lot is durable before the first provider allocation.
-- Only the first successful transfer admission binds the exact manifest.
CREATE TABLE seller_submission_items (
  media_id TEXT PRIMARY KEY,
  product_id TEXT NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  position INTEGER NOT NULL CHECK(typeof(position)='integer' AND position BETWEEN 0 AND 30),
  filename TEXT NOT NULL CHECK(length(filename) BETWEEN 1 AND 180),
  byte_size INTEGER NOT NULL CHECK(typeof(byte_size)='integer' AND byte_size BETWEEN 1 AND 2147483648),
  is_cover INTEGER NOT NULL CHECK(is_cover IN (0,1) AND (is_cover=0 OR byte_size<=5242880)),
  manifest_json TEXT DEFAULT NULL CHECK(manifest_json IS NULL OR json_valid(manifest_json)),
  UNIQUE(product_id,position)
);
CREATE UNIQUE INDEX seller_plan_one_cover ON seller_submission_items(product_id) WHERE is_cover=1;
CREATE TRIGGER seller_plan_initial_items
BEFORE INSERT ON seller_submission_items
BEGIN
  SELECT CASE WHEN NEW.manifest_json IS NOT NULL
    OR NOT EXISTS(SELECT 1 FROM products WHERE id=NEW.product_id AND status='pending')
    OR EXISTS(SELECT 1 FROM media_assets WHERE product_id=NEW.product_id)
    OR EXISTS(SELECT 1 FROM media_multipart_uploads WHERE product_id=NEW.product_id)
    OR (NEW.is_cover=0 AND (SELECT COUNT(*) FROM seller_submission_items WHERE product_id=NEW.product_id AND is_cover=0)>=30)
  THEN RAISE(ABORT,'Invalid submission plan') END;
END;
CREATE TRIGGER seller_plan_item_immutable
BEFORE UPDATE ON seller_submission_items
WHEN NEW.media_id IS NOT OLD.media_id OR NEW.product_id IS NOT OLD.product_id
  OR NEW.position IS NOT OLD.position OR NEW.filename IS NOT OLD.filename
  OR NEW.byte_size IS NOT OLD.byte_size OR NEW.is_cover IS NOT OLD.is_cover
  OR OLD.manifest_json IS NOT NULL OR NEW.manifest_json IS NULL
  OR NOT EXISTS(SELECT 1 FROM media_multipart_uploads u
    WHERE u.media_id=NEW.media_id AND u.product_id=NEW.product_id
      AND u.resume_manifest_json=NEW.manifest_json)
BEGIN SELECT RAISE(ABORT,'Submission item identity is immutable'); END;
CREATE TRIGGER seller_plan_item_no_partial_delete
BEFORE DELETE ON seller_submission_items
WHEN EXISTS(SELECT 1 FROM products WHERE id=OLD.product_id)
BEGIN SELECT RAISE(ABORT,'Submission plan cannot be partially deleted'); END;

CREATE TRIGGER seller_plan_transfer_admission
BEFORE INSERT ON media_multipart_uploads
WHEN EXISTS(SELECT 1 FROM seller_submission_items WHERE product_id=NEW.product_id)
BEGIN
  SELECT CASE WHEN NEW.resume_manifest_json IS NULL
    OR NOT EXISTS(SELECT 1 FROM seller_submission_items s WHERE s.product_id=NEW.product_id
      AND s.media_id=NEW.media_id AND s.filename=NEW.original_filename
      AND s.byte_size=NEW.total_size AND s.is_cover=NEW.is_cover AND s.manifest_json IS NULL)
  THEN RAISE(ABORT,'Transfer is outside the submission plan or requires reconciliation') END;
END;
CREATE TRIGGER seller_plan_bind_manifest
AFTER INSERT ON media_multipart_uploads
WHEN EXISTS(SELECT 1 FROM seller_submission_items WHERE product_id=NEW.product_id)
BEGIN
  UPDATE seller_submission_items SET manifest_json=NEW.resume_manifest_json
    WHERE product_id=NEW.product_id AND media_id=NEW.media_id;
END;

CREATE TRIGGER seller_plan_media_admission
BEFORE INSERT ON media_assets
WHEN EXISTS(SELECT 1 FROM seller_submission_items WHERE product_id=NEW.product_id)
BEGIN
  SELECT CASE WHEN NOT EXISTS(
    SELECT 1 FROM seller_submission_items s JOIN media_multipart_uploads u
      ON u.media_id=s.media_id AND u.product_id=s.product_id
    WHERE s.product_id=NEW.product_id AND s.media_id=NEW.id
      AND s.filename=NEW.original_filename AND s.byte_size=NEW.byte_size
      AND s.is_cover=NEW.is_cover AND u.object_key=NEW.private_object_key
      AND s.manifest_json=u.resume_manifest_json AND u.completion_state='claimed'
      AND NEW.review_status='pending')
  THEN RAISE(ABORT,'Media is outside the verified submission plan') END;
END;
CREATE TRIGGER seller_plan_prevents_partial_publication
BEFORE UPDATE OF status ON products
WHEN NEW.status='approved' AND OLD.status<>'approved'
  AND EXISTS(SELECT 1 FROM seller_submission_items WHERE product_id=NEW.id)
BEGIN
  SELECT CASE WHEN EXISTS(SELECT 1 FROM seller_submission_items s
    WHERE s.product_id=NEW.id AND (s.manifest_json IS NULL OR NOT EXISTS(
      SELECT 1 FROM media_assets m WHERE m.product_id=s.product_id AND m.id=s.media_id
        AND m.original_filename=s.filename AND m.byte_size=s.byte_size AND m.is_cover=s.is_cover)))
    OR EXISTS(SELECT 1 FROM media_multipart_uploads WHERE product_id=NEW.id)
  THEN RAISE(ABORT,'Submission plan is incomplete') END;
END;
