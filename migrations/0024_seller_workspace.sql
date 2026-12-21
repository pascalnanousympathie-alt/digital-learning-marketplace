-- Text-only, private working draft. Its UUID is the final product ID.
-- A successful submission consumes it in the same transaction.
CREATE TABLE seller_drafts (
  id TEXT PRIMARY KEY,
  owner_user_id TEXT NOT NULL REFERENCES users(id),
  title TEXT NOT NULL CHECK(length(title)<=120),
  description TEXT NOT NULL CHECK(length(description)<=5000),
  category TEXT NOT NULL CHECK(category IN ('Business','Numérique','Design','Développement')),
  price_mga INTEGER CHECK(price_mga IS NULL OR (typeof(price_mga)='integer' AND price_mga BETWEEN 1000 AND 100000000)),
  revision INTEGER NOT NULL DEFAULT 1 CHECK(typeof(revision)='integer' AND revision BETWEEN 1 AND 9007199254740991),
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  submitted_at TEXT
);
CREATE UNIQUE INDEX seller_one_active_draft ON seller_drafts(owner_user_id) WHERE submitted_at IS NULL;
CREATE TRIGGER seller_draft_initial_state
BEFORE INSERT ON seller_drafts
WHEN NEW.revision<>1 OR NEW.submitted_at IS NOT NULL OR EXISTS(SELECT 1 FROM products WHERE id=NEW.id)
BEGIN SELECT RAISE(ABORT,'Invalid initial seller draft'); END;
CREATE TRIGGER seller_draft_revision_guard
BEFORE UPDATE ON seller_drafts
WHEN OLD.submitted_at IS NOT NULL OR NEW.id IS NOT OLD.id OR NEW.owner_user_id IS NOT OLD.owner_user_id
 OR (NEW.submitted_at IS NULL AND NEW.revision<>OLD.revision+1)
 OR (NEW.submitted_at IS NOT NULL AND (
  NEW.revision<>OLD.revision OR NEW.title IS NOT OLD.title OR NEW.description IS NOT OLD.description
  OR NEW.category IS NOT OLD.category OR NEW.price_mga IS NOT OLD.price_mga
  OR NOT EXISTS(SELECT 1 FROM products p WHERE p.id=NEW.id AND p.owner_user_id=NEW.owner_user_id
      AND p.title=NEW.title AND p.description=NEW.description AND p.category=NEW.category
      AND p.price_mga=NEW.price_mga AND p.status='pending')))
BEGIN SELECT RAISE(ABORT,'Invalid seller draft revision'); END;
CREATE TRIGGER seller_draft_submission_guard
BEFORE INSERT ON products
WHEN EXISTS(SELECT 1 FROM seller_drafts d WHERE d.id=NEW.id)
BEGIN
  SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM seller_drafts d WHERE d.id=NEW.id
    AND d.owner_user_id=NEW.owner_user_id AND d.submitted_at IS NULL AND NEW.status='pending'
    AND d.title=NEW.title AND d.description=NEW.description AND d.category=NEW.category
    AND d.price_mga=NEW.price_mga)
  THEN RAISE(ABORT,'Seller draft conflicts with submission') END;
END;
CREATE TRIGGER seller_draft_submission_receipt
AFTER INSERT ON products
WHEN EXISTS(SELECT 1 FROM seller_drafts d WHERE d.id=NEW.id)
BEGIN
  UPDATE seller_drafts SET submitted_at=CURRENT_TIMESTAMP WHERE id=NEW.id;
END;

-- The moderation event is the notification. Do not duplicate private reasons
-- or invent new events; only persist the exact owner's read receipt.
CREATE TABLE seller_notification_reads (
  event_id TEXT PRIMARY KEY REFERENCES moderation_events(id),
  owner_user_id TEXT NOT NULL REFERENCES users(id),
  read_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX seller_moderation_events_by_product ON moderation_events(product_id,created_at DESC,id);
CREATE INDEX seller_notification_reads_by_owner ON seller_notification_reads(owner_user_id,event_id);
CREATE TRIGGER seller_notification_owner_guard
BEFORE INSERT ON seller_notification_reads
WHEN NOT EXISTS(SELECT 1 FROM moderation_events e JOIN products p ON p.id=e.product_id
  WHERE e.id=NEW.event_id AND p.owner_user_id=NEW.owner_user_id)
BEGIN SELECT RAISE(ABORT,'Invalid notification owner'); END;
CREATE TRIGGER seller_notification_read_immutable
BEFORE UPDATE ON seller_notification_reads
BEGIN SELECT RAISE(ABORT,'Notification receipt is immutable'); END;
