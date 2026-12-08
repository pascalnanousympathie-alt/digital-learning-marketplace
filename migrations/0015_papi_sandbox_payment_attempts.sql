-- Papi Hosted Checkout, sandbox application only.
-- These rows are separate from the legacy mobile-money attempts and BSC crypto attempts.
CREATE TABLE papi_payment_attempts (
  id TEXT PRIMARY KEY,
  purchase_id TEXT NOT NULL UNIQUE REFERENCES purchases(id),
  buyer_user_id TEXT NOT NULL REFERENCES users(id),
  merchant_reference TEXT NOT NULL UNIQUE,
  idempotency_key TEXT NOT NULL,
  provider TEXT CHECK (provider IS NULL OR provider IN ('MVOLA','ORANGE_MONEY','AIRTEL_MONEY','BRED')),
  amount_mga INTEGER NOT NULL CHECK (amount_mga >= 300),
  currency TEXT NOT NULL DEFAULT 'MGA' CHECK (currency = 'MGA'),
  payment_link TEXT,
  notification_token TEXT,
  papi_payment_reference TEXT,
  payment_method TEXT CHECK (payment_method IS NULL OR payment_method IN ('MVOLA','ORANGE_MONEY','AIRTEL_MONEY','BRED')),
  payment_status TEXT CHECK (payment_status IS NULL OR payment_status IN ('PENDING','SUCCESS','FAILED')),
  provider_fee_mga INTEGER NOT NULL DEFAULT 0 CHECK (provider_fee_mga >= 0),
  status TEXT NOT NULL DEFAULT 'initiating'
    CHECK (status IN ('initiating','pending','paid','expired','disabled','blocked','failed')),
  is_test_mode INTEGER NOT NULL DEFAULT 0 CHECK (is_test_mode IN (0,1)),
  expires_at TEXT,
  last_error_code TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE (buyer_user_id, idempotency_key)
);

CREATE INDEX papi_payment_attempts_status_expiry
  ON papi_payment_attempts(status, expires_at);

CREATE UNIQUE INDEX papi_payment_reference_unique
  ON papi_payment_attempts(papi_payment_reference)
  WHERE papi_payment_reference IS NOT NULL;

CREATE INDEX papi_payment_attempts_buyer_created
  ON papi_payment_attempts(buyer_user_id, created_at);

CREATE TRIGGER papi_payment_attempt_requires_pending_purchase
BEFORE INSERT ON papi_payment_attempts
WHEN NOT EXISTS (
  SELECT 1 FROM purchases p
  WHERE p.id = NEW.purchase_id
    AND p.buyer_user_id = NEW.buyer_user_id
    AND p.status = 'pending'
    AND p.net_paid_mga = NEW.amount_mga
)
BEGIN
  SELECT RAISE(ABORT, 'Papi payment attempt requires its matching pending purchase');
END;

CREATE TRIGGER papi_paid_attempt_requires_test_mode
BEFORE UPDATE OF status ON papi_payment_attempts
WHEN NEW.status = 'paid' AND OLD.status != 'paid'
BEGIN
  SELECT CASE WHEN NEW.is_test_mode != 1
    OR NEW.payment_status != 'SUCCESS'
    OR NEW.payment_link IS NULL
    OR NEW.notification_token IS NULL
    THEN RAISE(ABORT, 'Papi paid attempt requires verified sandbox payment evidence')
  END;
END;

CREATE TRIGGER papi_attempt_paid_requires_verified_sandbox
BEFORE UPDATE OF status ON papi_payment_attempts
WHEN NEW.status = 'paid' AND OLD.status != 'paid'
BEGIN
  SELECT CASE WHEN NEW.is_test_mode != 1
    OR NEW.payment_status != 'SUCCESS'
    OR NEW.papi_payment_reference IS NULL
    OR NEW.payment_method IS NULL
    OR NEW.provider_fee_mga < 0
    THEN RAISE(ABORT, 'Papi attempt cannot be paid without verified sandbox success')
  END;
  SELECT CASE WHEN NOT EXISTS (
    SELECT 1 FROM purchases p
    WHERE p.id = NEW.purchase_id
      AND p.buyer_user_id = NEW.buyer_user_id
      AND p.status = 'pending'
      AND p.net_paid_mga = NEW.amount_mga
  ) THEN RAISE(ABORT, 'Papi paid attempt requires its matching pending purchase')
  END;
END;

CREATE TRIGGER purchase_paid_requires_papi_sandbox_attempt
BEFORE UPDATE OF status ON purchases
WHEN NEW.status = 'paid' AND OLD.status = 'pending'
  AND EXISTS (SELECT 1 FROM papi_payment_attempts a WHERE a.purchase_id = OLD.id)
BEGIN
  SELECT CASE WHEN NOT EXISTS (
    SELECT 1 FROM papi_payment_attempts a
    WHERE a.purchase_id = NEW.id
      AND a.buyer_user_id = NEW.buyer_user_id
      AND a.status = 'paid'
      AND a.is_test_mode = 1
      AND a.payment_status = 'SUCCESS'
      AND a.amount_mga = NEW.net_paid_mga
      AND a.provider_fee_mga = NEW.provider_fee_mga
  ) THEN RAISE(ABORT, 'Papi purchase requires a verified sandbox payment')
  END;
END;
