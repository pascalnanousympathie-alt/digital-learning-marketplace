-- Accounting safeguards for BNB commission settlement and reversals.
-- This migration is additive. It does not touch any remote D1 database.

ALTER TABLE crypto_payment_attempts ADD COLUMN sender_wallet_address TEXT;

-- A non-authenticatable internal member owns the platform clearing account.
-- It is never exposed by member or admin wallet APIs.
INSERT INTO users (id, auth_subject, display_name, role, kyc_status)
VALUES (
  '00000000-0000-4000-8000-000000000001',
  'system:wallet-clearing',
  'Internal wallet clearing',
  'member',
  'verified'
)
ON CONFLICT(id) DO NOTHING;

INSERT INTO wallet_accounts (id, user_id, currency, status)
VALUES (
  '00000000-0000-4000-8000-000000000002',
  '00000000-0000-4000-8000-000000000001',
  'MGA',
  'active'
)
ON CONFLICT(user_id, currency) DO NOTHING;

-- One original commission per purchase, beneficiary and role.
CREATE UNIQUE INDEX commission_original_once
  ON commission_ledger(purchase_id, beneficiary_user_id, beneficiary_role)
  WHERE reversal_of IS NULL;

-- One immutable reversal row per original commission row.
CREATE UNIQUE INDEX commission_reversal_once
  ON commission_ledger(reversal_of)
  WHERE reversal_of IS NOT NULL;

CREATE TABLE purchase_reversals (
  id TEXT PRIMARY KEY,
  purchase_id TEXT NOT NULL UNIQUE REFERENCES purchases(id),
  kind TEXT NOT NULL CHECK (kind IN ('refund', 'chargeback')),
  external_reference TEXT NOT NULL UNIQUE,
  transaction_hash TEXT UNIQUE,
  reason TEXT NOT NULL CHECK (length(trim(reason)) BETWEEN 5 AND 1000),
  actor_user_id TEXT REFERENCES users(id),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CHECK (
    (kind = 'refund' AND transaction_hash IS NOT NULL) OR
    (kind = 'chargeback' AND transaction_hash IS NULL)
  )
);

CREATE INDEX purchase_reversals_created ON purchase_reversals(created_at);

-- Prevent user wallets from being overdrawn by a posted double-entry transaction.
-- The internal clearing account is the only account allowed to carry the balancing
-- debit position created by commission credits.
CREATE TRIGGER wallet_transaction_prevent_negative_balance
BEFORE UPDATE OF status ON wallet_transactions
WHEN NEW.status = 'posted' AND OLD.status = 'pending'
BEGIN
  SELECT CASE WHEN EXISTS (
    SELECT a.id
    FROM wallet_accounts a
    JOIN wallet_ledger_entries e
      ON e.account_id = a.id AND e.transaction_id = NEW.id
    WHERE a.user_id <> '00000000-0000-4000-8000-000000000001'
    GROUP BY a.id
    HAVING
      COALESCE((
        SELECT SUM(
          CASE WHEN e2.direction = 'credit' THEN e2.amount_minor
               ELSE -e2.amount_minor END
        )
        FROM wallet_ledger_entries e2
        JOIN wallet_transactions t2 ON t2.id = e2.transaction_id
        WHERE e2.account_id = a.id
          AND t2.status = 'posted'
      ), 0)
      + SUM(CASE WHEN e.direction = 'credit' THEN e.amount_minor
                 ELSE -e.amount_minor END) < 0
  ) THEN RAISE(ABORT, 'wallet account cannot be overdrawn') END;
END;

-- A reversal must start from a paid BNB purchase whose commission rows are all
-- still reversible. This guard is evaluated inside the same D1 batch as the reversal.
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
        SELECT 1 FROM commission_ledger cl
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
    SELECT 1 FROM purchase_reversals r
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
    SELECT 1 FROM purchase_reversals r
    WHERE r.purchase_id = OLD.purchase_id
  ) THEN RAISE(ABORT, 'purchase reversal record is required') END;
END;

CREATE TRIGGER commission_reversal_row_requires_reversed_original
BEFORE INSERT ON commission_ledger
WHEN NEW.reversal_of IS NOT NULL
BEGIN
  SELECT CASE WHEN NOT EXISTS (
    SELECT 1 FROM commission_ledger original
    JOIN purchase_reversals r ON r.purchase_id = original.purchase_id
    WHERE original.id = NEW.reversal_of
      AND original.purchase_id = NEW.purchase_id
      AND original.beneficiary_user_id = NEW.beneficiary_user_id
      AND original.beneficiary_role = NEW.beneficiary_role
      AND original.amount_mga = NEW.amount_mga
      AND original.status = 'reversed'
  ) THEN RAISE(ABORT, 'reversal ledger row requires reversed original') END;
END;

-- Wallet entries must belong to an active account in the same currency.
CREATE TRIGGER wallet_entry_requires_active_matching_account
BEFORE INSERT ON wallet_ledger_entries
WHEN NOT EXISTS (
  SELECT 1 FROM wallet_accounts a
  WHERE a.id = NEW.account_id
    AND a.currency = NEW.currency
    AND a.status = 'active'
)
BEGIN
  SELECT RAISE(ABORT, 'wallet entry requires an active account in the same currency');
END;
