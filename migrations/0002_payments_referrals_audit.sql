CREATE TABLE referral_attributions (
  id TEXT PRIMARY KEY,
  purchase_id TEXT NOT NULL UNIQUE REFERENCES purchases(id),
  buyer_user_id TEXT NOT NULL REFERENCES users(id),
  referrer_user_id TEXT NOT NULL REFERENCES users(id),
  referral_code TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CHECK (buyer_user_id <> referrer_user_id)
);

CREATE TABLE payment_events (
  id TEXT PRIMARY KEY,
  provider TEXT NOT NULL,
  provider_event_id TEXT NOT NULL,
  purchase_id TEXT REFERENCES purchases(id),
  event_type TEXT NOT NULL,
  payload_sha256 TEXT NOT NULL,
  processing_status TEXT NOT NULL DEFAULT 'pending' CHECK (processing_status IN ('pending','processed','failed','ignored')),
  processed_at TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(provider, provider_event_id)
);

CREATE TABLE wallet_transactions (
  id TEXT PRIMARY KEY,
  idempotency_key TEXT NOT NULL UNIQUE,
  currency TEXT NOT NULL,
  transaction_type TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','posted','reversed','failed')),
  reference_type TEXT,
  reference_id TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  posted_at TEXT
);

CREATE INDEX referral_attribution_referrer ON referral_attributions(referrer_user_id, created_at);
CREATE INDEX payment_events_purchase ON payment_events(purchase_id, processing_status);
CREATE INDEX wallet_transactions_reference ON wallet_transactions(reference_type, reference_id);

CREATE TRIGGER wallet_entries_immutable_update
BEFORE UPDATE ON wallet_ledger_entries
BEGIN
  SELECT RAISE(ABORT, 'wallet ledger entries are immutable');
END;

CREATE TRIGGER wallet_entries_immutable_delete
BEFORE DELETE ON wallet_ledger_entries
BEGIN
  SELECT RAISE(ABORT, 'wallet ledger entries are immutable');
END;


CREATE TRIGGER wallet_entry_requires_pending_transaction
BEFORE INSERT ON wallet_ledger_entries
WHEN NOT EXISTS (
  SELECT 1 FROM wallet_transactions
  WHERE id = NEW.transaction_id
    AND currency = NEW.currency
    AND status = 'pending'
)
BEGIN
  SELECT RAISE(ABORT, 'wallet entry requires a pending transaction in the same currency');
END;

CREATE TRIGGER wallet_transaction_balanced_before_post
BEFORE UPDATE OF status ON wallet_transactions
WHEN NEW.status = 'posted' AND OLD.status = 'pending'
BEGIN
  SELECT CASE WHEN
    (SELECT COUNT(*) FROM wallet_ledger_entries WHERE transaction_id = NEW.id) < 2
    OR
    (SELECT COALESCE(SUM(CASE WHEN direction = 'debit' THEN amount_minor ELSE -amount_minor END), 0)
     FROM wallet_ledger_entries WHERE transaction_id = NEW.id) <> 0
  THEN RAISE(ABORT, 'wallet transaction must have balanced debit and credit entries')
  END;
END;
