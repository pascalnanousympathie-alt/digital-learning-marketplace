-- Do not publish a video whose duration has not been extracted from media metadata.
CREATE TRIGGER media_video_approval_requires_duration
BEFORE UPDATE OF review_status, media_type, duration_seconds ON media_assets
WHEN NEW.review_status = 'approved'
  AND NEW.media_type = 'video'
  AND COALESCE(NEW.duration_seconds, 0) <= 0
BEGIN
  SELECT RAISE(ABORT, 'approved video requires scanner-verified duration');
END;
