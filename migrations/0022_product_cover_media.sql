-- An optional public illustration is distinct from purchased content.
-- Additive migration: all existing files keep their original content role.
ALTER TABLE media_assets ADD COLUMN is_cover INTEGER NOT NULL DEFAULT 0 CHECK (is_cover IN (0,1));
ALTER TABLE media_multipart_uploads ADD COLUMN is_cover INTEGER NOT NULL DEFAULT 0 CHECK (is_cover IN (0,1));

CREATE UNIQUE INDEX product_one_cover ON media_assets(product_id) WHERE is_cover=1;
CREATE UNIQUE INDEX product_one_cover_transfer ON media_multipart_uploads(product_id) WHERE is_cover=1;

CREATE TRIGGER cover_transfer_requires_verified_identity
BEFORE INSERT ON media_multipart_uploads WHEN NEW.is_cover=1
BEGIN
  SELECT CASE WHEN NEW.resume_manifest_json IS NULL OR NEW.total_size > 5242880
    OR EXISTS (SELECT 1 FROM media_assets WHERE product_id=NEW.product_id AND is_cover=1)
    THEN RAISE(ABORT,'Invalid or duplicate cover transfer') END;
END;
CREATE TRIGGER cover_transfer_role_immutable
BEFORE UPDATE OF is_cover ON media_multipart_uploads
WHEN NEW.is_cover IS NOT OLD.is_cover
BEGIN SELECT RAISE(ABORT,'Multipart cover role is immutable'); END;

CREATE TRIGGER cover_media_requires_transfer
BEFORE INSERT ON media_assets
WHEN NEW.is_cover=1 OR EXISTS (SELECT 1 FROM media_multipart_uploads WHERE media_id=NEW.id AND is_cover=1)
BEGIN
  SELECT CASE WHEN NEW.is_cover<>1 OR NEW.media_type<>'document'
    OR NEW.mime_type NOT IN ('image/jpeg','image/png','image/webp')
    OR NEW.byte_size>5242880 OR NEW.review_status<>'pending'
    OR NOT EXISTS (SELECT 1 FROM media_multipart_uploads u
      WHERE u.media_id=NEW.id AND u.product_id=NEW.product_id AND u.object_key=NEW.private_object_key
        AND u.is_cover=1 AND u.total_size=NEW.byte_size AND u.mime_type=NEW.mime_type
        AND u.completion_state='claimed')
    THEN RAISE(ABORT,'Cover requires a verified private image transfer') END;
END;
CREATE TRIGGER cover_media_role_immutable
BEFORE UPDATE OF is_cover ON media_assets
WHEN NEW.is_cover IS NOT OLD.is_cover
BEGIN SELECT RAISE(ABORT,'Media cover role is immutable'); END;
CREATE TRIGGER cover_media_stays_raster
BEFORE UPDATE OF mime_type, media_type, byte_size ON media_assets
WHEN OLD.is_cover=1 AND (NEW.mime_type NOT IN ('image/jpeg','image/png','image/webp')
  OR NEW.media_type<>'document' OR NEW.byte_size<>OLD.byte_size)
BEGIN SELECT RAISE(ABORT,'Cover must remain the original raster image'); END;
CREATE TRIGGER cover_cannot_replace_paid_content
BEFORE UPDATE OF status ON products WHEN NEW.status='approved' AND OLD.status<>'approved'
BEGIN
  SELECT CASE WHEN (EXISTS(SELECT 1 FROM media_assets WHERE product_id=NEW.id AND is_cover=1)
      AND NOT EXISTS(SELECT 1 FROM media_assets WHERE product_id=NEW.id AND is_cover=0))
    OR EXISTS(SELECT 1 FROM media_multipart_uploads WHERE product_id=NEW.id AND is_cover=1)
    THEN RAISE(ABORT,'A product needs content and no unfinished cover') END;
END;
