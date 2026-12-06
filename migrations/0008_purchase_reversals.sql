-- Immutable audit and settlement record for administrator-initiated refunds/chargebacks.
-- This migration extends the existing PR #2 clearing account; it does not create a second wallet.
CREATE TABLE purchase_reversals (
  id TEXT PRIMARY KEY,
  purchase_id TEXT NOT NULL UNIQUE REFERENCES purchases(id),
  kind TEXT NOT NULL CHECK (kind IN ('refund', 'chargeback')),
  external_reference TEXT NOT NULL UNIQUE,
  transaction_hash TEXT UNIQUE,
  reason TEXT NOT NULL CHECK (length(trim(reason)) BETWEEN 5 AND 1000),
  actor_user_id TEXT NOT NULL REFERENCES users(id),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CHECK (
    (kind = 'refund' AND transaction_hash IS NOT NULL) OR
    (kind = 'chargeback' AND transaction_hash IS NULL)
  )
);

CREATE INDEX purchase_reversals_created
  ON purchase_reversals(created_at);

-- The reversal record may only be created against a paid BNB payment while
-- its original commission rows remain pending/available (never reserved/reversed).
CREATE TRIGGER purchase_reversal_requires_valid_paid_purchase
BEFORE INSERT ON purchase_reversals
BEGIN
  SELECT CASE WHEN NOT EXISTS (
    SELECT 1
    FROM purchases p
    JOIN crypto_payment_attempts c ON c.purchase_id = p.id
    WHERE p.id = NEW.purchase_id
      AND p.status = 'paid'
      AND c.status = 'paid'
      AND c.transaction_hash IS NOT NULL
      AND NOT EXISTS (
        SELECT 1
        FROM commission_ledger cl
        WHERE cl.purchase_id = p.id
          AND cl.reversal_of IS NULL
          AND cl.status NOT IN ('pending', 'available')
      )
  ) THEN RAISE(ABORT, 'purchase is not eligible for reversal') END;
END;

CREATE TRIGGER purchase_status_requires_reversal_record
BEFORE UPDATE OF status ON purchases
WHEN OLD.status = 'paid' AND NEW.status IN ('refunded', 'chargeback')
BEGIN
  SELECT CASE WHEN NOT EXISTS (
    SELECT 1
    FROM purchase_reversals r
    WHERE r.purchase_id = OLD.id
      AND (
        (NEW.status = 'refunded' AND r.kind = 'refund') OR
        (NEW.status = 'chargeback' AND r.kind = 'chargeback')
      )
  ) THEN RAISE(ABORT, 'purchase reversal record is required') END;
END;

CREATE TRIGGER commission_reversal_requires_purchase_record
BEFORE UPDATE OF status ON commission_ledger
WHEN OLD.status IN ('pending', 'available') AND NEW.status = 'reversed'
BEGIN
  SELECT CASE WHEN NOT EXISTS (
    SELECT 1
    FROM purchase_reversals r
    WHERE r.purchase_id = OLD.purchase_id
  ) THEN RAISE(ABORT, 'purchase reversal record is required') END;
END;

CREATE TRIGGER commission_reversal_row_requires_reversed_original
BEFORE INSERT ON commission_ledger
WHEN NEW.reversal_of IS NOT NULL
BEGIN
  SELECT CASE WHEN NOT EXISTS (
    SELECT 1
    FROM commission_ledger original
    JOIN purchase_reversals r ON r.purchase_id = original.purchase_id
    WHERE original.id = NEW.reversal_of
      AND original.purchase_id = NEW.purchase_id
      AND original.beneficiary_user_id = NEW.beneficiary_user_id
      AND original.beneficiary_role = NEW.beneficiary_role
      AND original.amount_mga = NEW.amount_mga
      AND original.status = 'reversed'
  ) THEN RAISE(ABORT, 'reversal ledger row requires reversed original') END;
END;

-- Only active beneficiary wallets and the existing frozen PR #2 clearing wallet
-- can receive ledger entries. The frozen exception is restricted to the system user.
CREATE TRIGGER wallet_entry_requires_valid_account
BEFORE INSERT ON wallet_ledger_entries
WHEN NOT EXISTS (
  SELECT 1
  FROM wallet_accounts a
  WHERE a.id = NEW.account_id
    AND a.currency = NEW.currency
    AND (
      a.status = 'active'
      OR (
        a.status = 'frozen'
        AND a.user_id = '00000000-0000-4000-8000-000000000006'
      )
    )
)
BEGIN
  SELECT RAISE(ABORT, 'wallet entry requires a valid active or system clearing account');
END;

-- A reversal is a financial audit record, not an editable draft.
CREATE TRIGGER purchase_reversal_immutable_update
BEFORE UPDATE ON purchase_reversals
BEGIN
  SELECT RAISE(ABORT, 'purchase reversal records are immutable');
END;

CREATE TRIGGER purchase_reversal_immutable_delete
BEFORE DELETE ON purchase_reversals
BEGIN
  SELECT RAISE(ABORT, 'purchase reversal records are immutable');
END;
