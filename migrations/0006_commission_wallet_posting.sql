-- Dedicated non-login system identity for balanced commission postings.
-- Its frozen wallet account is a clearing liability account, never shown as a member wallet.
INSERT OR IGNORE INTO users (id, auth_subject, display_name, role)
VALUES ('00000000-0000-4000-8000-000000000006', 'system:commission-clearing', 'System commission clearing', 'member');

INSERT OR IGNORE INTO wallet_accounts (id, user_id, currency, status)
VALUES ('00000000-0000-4000-8000-000000000007', '00000000-0000-4000-8000-000000000006', 'MGA', 'frozen');

CREATE UNIQUE INDEX IF NOT EXISTS commission_purchase_beneficiary_role
ON commission_ledger(purchase_id, beneficiary_role, beneficiary_user_id)
WHERE reversal_of IS NULL;

-- Prevent a posted debit from making an active member wallet negative.
-- Frozen system clearing accounts are excluded from this member-balance guard.
CREATE TRIGGER IF NOT EXISTS wallet_active_account_cannot_overdraw
BEFORE UPDATE OF status ON wallet_transactions
WHEN NEW.status = 'posted' AND OLD.status = 'pending'
BEGIN
  SELECT CASE WHEN EXISTS (
    SELECT 1
    FROM wallet_ledger_entries debit_entry
    JOIN wallet_accounts debit_account ON debit_account.id = debit_entry.account_id
    WHERE debit_entry.transaction_id = NEW.id
      AND debit_entry.direction = 'debit'
      AND debit_account.status = 'active'
      AND (
        SELECT COALESCE(SUM(CASE WHEN existing_entry.direction = 'credit'
                                 THEN existing_entry.amount_minor
                                 ELSE -existing_entry.amount_minor END), 0)
        FROM wallet_ledger_entries existing_entry
        JOIN wallet_transactions existing_transaction
          ON existing_transaction.id = existing_entry.transaction_id
        WHERE existing_entry.account_id = debit_entry.account_id
          AND existing_transaction.status = 'posted'
      ) - COALESCE((
        SELECT SUM(amount_minor) FROM withdrawal_requests
        WHERE user_id = debit_account.user_id AND currency = 'MGA'
          AND status IN ('pending','compliance_hold','approved')
      ), 0) < (
        SELECT COALESCE(SUM(new_debit.amount_minor), 0)
        FROM wallet_ledger_entries new_debit
        WHERE new_debit.transaction_id = NEW.id
          AND new_debit.account_id = debit_entry.account_id
          AND new_debit.direction = 'debit'
      )
  ) THEN RAISE(ABORT, 'active wallet account cannot be overdrawn') END;
END;

CREATE UNIQUE INDEX IF NOT EXISTS commission_reversal_once
ON commission_ledger(reversal_of)
WHERE reversal_of IS NOT NULL;
