-- Dedicated non-login system identity for balanced commission postings.
-- Its frozen wallet account is a clearing liability account, never shown as a member wallet.
INSERT OR IGNORE INTO users (id, auth_subject, display_name, role)
VALUES ('00000000-0000-4000-8000-000000000006', 'system:commission-clearing', 'Commission clearing account', 'admin');

INSERT OR IGNORE INTO wallet_accounts (id, user_id, currency, status)
VALUES ('00000000-0000-4000-8000-000000000007', '00000000-0000-4000-8000-000000000006', 'MGA', 'frozen');

CREATE UNIQUE INDEX IF NOT EXISTS commission_purchase_beneficiary_role
ON commission_ledger(purchase_id, beneficiary_role, beneficiary_user_id)
WHERE reversal_of IS NULL;
