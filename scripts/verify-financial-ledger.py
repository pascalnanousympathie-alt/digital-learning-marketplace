#!/usr/bin/env python3
"""Validate local financial-ledger schema invariants using an isolated SQLite DB."""
from pathlib import Path
import sqlite3

ROOT = Path(__file__).resolve().parents[1]
conn = sqlite3.connect(":memory:")
conn.execute("PRAGMA foreign_keys = ON")

for migration in sorted((ROOT / "migrations").glob("*.sql")):
    conn.executescript(migration.read_text(encoding="utf-8"))
    print(f"PASS migration {migration.name}")

def user(user_id, subject, role="member"):
    conn.execute(
        "INSERT INTO users (id, auth_subject, display_name, role) VALUES (?, ?, ?, ?)",
        (user_id, subject, user_id, role),
    )

user("buyer-1", "test:buyer")
user("seller-1", "test:seller", "seller")
user("affiliate-1", "test:affiliate")
user("admin-1", "test:admin", "admin")
user("buyer-2", "test:buyer-2")

conn.execute(
    """INSERT INTO products (id, owner_user_id, title, category, price_mga, status)
       VALUES ('product-1', 'seller-1', 'Test course', 'Business', 10000, 'approved')"""
)
conn.execute(
    """INSERT INTO purchases
       (id, buyer_user_id, product_id, gross_amount_mga, discount_amount_mga,
        provider_fee_mga, net_paid_mga, status, paid_at)
       VALUES ('purchase-1', 'buyer-1', 'product-1', 10000, 0, 0, 10000, 'paid', CURRENT_TIMESTAMP)"""
)
conn.execute(
    """INSERT INTO crypto_payment_attempts
       (id, purchase_id, buyer_user_id, token_contract, expected_amount_units,
        expected_amount_display, exchange_rate_mga_per_usdt, recipient_address,
        idempotency_key, status, transaction_hash, expires_at)
       VALUES ('attempt-1', 'purchase-1', 'buyer-1',
        '0x55d398326f99059fF775485246999027B3197955', '1000000000000000000',
        '1', 10000, '0xbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb',
        'key-purchase-1', 'paid', '0x' || printf('%064d', 1), '2099-01-01T00:00:00Z')"""
)
conn.execute(
    """INSERT INTO commission_ledger
       (id, purchase_id, beneficiary_user_id, beneficiary_role, amount_mga, status)
       VALUES ('commission-1', 'purchase-1', 'seller-1', 'seller', 2500, 'available')"""
)

conn.execute(
    "INSERT INTO wallet_accounts (id, user_id, currency) VALUES ('wallet-seller-1', 'seller-1', 'MGA')"
)

def post_transaction(tx_id, idem, account_user, amount, user_direction="credit"):
    conn.execute(
        """INSERT INTO wallet_transactions
           (id, idempotency_key, currency, transaction_type, status, reference_type, reference_id)
           VALUES (?, ?, 'MGA', 'test', 'pending', 'test', ?)""",
        (tx_id, idem, tx_id),
    )
    account_id = conn.execute(
        "SELECT id FROM wallet_accounts WHERE user_id = ? AND currency = 'MGA'",
        (account_user,),
    ).fetchone()[0]
    clearing_id = conn.execute(
        "SELECT id FROM wallet_accounts WHERE user_id = '00000000-0000-4000-8000-000000000001' AND currency = 'MGA'"
    ).fetchone()[0]
    conn.execute(
        """INSERT INTO wallet_ledger_entries
           (id, transaction_id, account_id, direction, amount_minor, currency)
           VALUES (?, ?, ?, ?, ?, 'MGA')""",
        (tx_id + "-user", tx_id, account_id, user_direction, amount),
    )
    conn.execute(
        """INSERT INTO wallet_ledger_entries
           (id, transaction_id, account_id, direction, amount_minor, currency)
           VALUES (?, ?, ?, ?, ?, 'MGA')""",
        (tx_id + "-clearing", tx_id, clearing_id,
         "debit" if user_direction == "credit" else "credit", amount),
    )
    conn.execute("UPDATE wallet_transactions SET status = 'posted', posted_at = CURRENT_TIMESTAMP WHERE id = ?", (tx_id,))

# A credit is only posted when the two sides balance.
post_transaction("tx-credit-1", "idem-credit-1", "seller-1", 2500, "credit")
balance = conn.execute(
    """SELECT COALESCE(SUM(CASE WHEN e.direction='credit' THEN e.amount_minor ELSE -e.amount_minor END),0)
       FROM wallet_accounts a JOIN wallet_ledger_entries e ON e.account_id=a.id
       JOIN wallet_transactions t ON t.id=e.transaction_id
       WHERE a.user_id='seller-1' AND t.status='posted'"""
).fetchone()[0]
assert balance == 2500, balance
print("PASS balanced double-entry MGA credit")

try:
    conn.execute(
        """INSERT INTO commission_ledger
           (id, purchase_id, beneficiary_user_id, beneficiary_role, amount_mga, status)
           VALUES ('commission-duplicate', 'purchase-1', 'seller-1', 'seller', 2500, 'available')"""
    )
    raise AssertionError("duplicate original commission was accepted")
except sqlite3.IntegrityError:
    print("PASS duplicate original commission rejected")

# Valid full refund reversal reverses the commission state and the original journal credit.
conn.execute(
    """INSERT INTO purchase_reversals
       (id, purchase_id, kind, external_reference, transaction_hash, reason, actor_user_id)
       VALUES ('reversal-1', 'purchase-1', 'refund', 'REFUND-TEST-0001',
        '0x' || printf('%064d', 2), 'Verified full refund', 'admin-1')"""
)
conn.execute("UPDATE purchases SET status='refunded' WHERE id='purchase-1'")
conn.execute("UPDATE commission_ledger SET status='reversed' WHERE id='commission-1'")
conn.execute(
    """INSERT INTO commission_ledger
       (id, purchase_id, beneficiary_user_id, beneficiary_role, amount_mga, status, reversal_of)
       SELECT 'commission-reversal-1', purchase_id, beneficiary_user_id,
              beneficiary_role, amount_mga, 'reversed', id
       FROM commission_ledger WHERE id='commission-1' AND status='reversed'"""
)
conn.execute(
    """INSERT INTO wallet_transactions
       (id, idempotency_key, currency, transaction_type, status, reference_type, reference_id)
       VALUES ('tx-reversal-1', 'commission-reversal:commission-1', 'MGA',
        'commission_reversal', 'pending', 'commission_reversal', 'commission-reversal-1')"""
)
seller_wallet = conn.execute("SELECT id FROM wallet_accounts WHERE user_id='seller-1'").fetchone()[0]
clearing_wallet = conn.execute(
    "SELECT id FROM wallet_accounts WHERE user_id='00000000-0000-4000-8000-000000000001'"
).fetchone()[0]
conn.execute(
    """INSERT INTO wallet_ledger_entries (id, transaction_id, account_id, direction, amount_minor, currency)
       VALUES ('reverse-debit', 'tx-reversal-1', ?, 'debit', 2500, 'MGA')""",
    (seller_wallet,),
)
conn.execute(
    """INSERT INTO wallet_ledger_entries (id, transaction_id, account_id, direction, amount_minor, currency)
       VALUES ('reverse-credit', 'tx-reversal-1', ?, 'credit', 2500, 'MGA')""",
    (clearing_wallet,),
)
conn.execute("UPDATE wallet_transactions SET status='posted', posted_at=CURRENT_TIMESTAMP WHERE id='tx-reversal-1'")
balance = conn.execute(
    """SELECT COALESCE(SUM(CASE WHEN e.direction='credit' THEN e.amount_minor ELSE -e.amount_minor END),0)
       FROM wallet_accounts a JOIN wallet_ledger_entries e ON e.account_id=a.id
       JOIN wallet_transactions t ON t.id=e.transaction_id
       WHERE a.user_id='seller-1' AND t.status='posted'"""
).fetchone()[0]
assert balance == 0, balance
print("PASS full reversal balances MGA journal and removes beneficiary credit")

try:
    conn.execute(
        """INSERT INTO commission_ledger
           (id, purchase_id, beneficiary_user_id, beneficiary_role, amount_mga, status, reversal_of)
           VALUES ('duplicate-reversal', 'purchase-1', 'seller-1', 'seller', 2500, 'reversed', 'commission-1')"""
    )
    raise AssertionError("duplicate commission reversal was accepted")
except sqlite3.IntegrityError:
    print("PASS duplicate commission reversal rejected")

# Build a second commission that remains available after most of its balance is spent.
conn.execute(
    """INSERT INTO products (id, owner_user_id, title, category, price_mga, status)
       VALUES ('product-2', 'seller-1', 'Test course 2', 'Business', 1000, 'approved')"""
)
conn.execute(
    """INSERT INTO purchases
       (id, buyer_user_id, product_id, gross_amount_mga, net_paid_mga, status, paid_at)
       VALUES ('purchase-2', 'buyer-2', 'product-2', 1000, 1000, 'paid', CURRENT_TIMESTAMP)"""
)
conn.execute(
    """INSERT INTO crypto_payment_attempts
       (id, purchase_id, buyer_user_id, token_contract, expected_amount_units,
        expected_amount_display, exchange_rate_mga_per_usdt, recipient_address,
        idempotency_key, status, transaction_hash, expires_at)
       VALUES ('attempt-2', 'purchase-2', 'buyer-2',
        '0x55d398326f99059fF775485246999027B3197955', '1000000000000000000',
        '1', 1000, '0xbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb',
        'key-purchase-2', 'paid', '0x' || printf('%064d', 3), '2099-01-01T00:00:00Z')"""
)
conn.execute(
    """INSERT INTO commission_ledger
       (id, purchase_id, beneficiary_user_id, beneficiary_role, amount_mga, status)
       VALUES ('commission-2', 'purchase-2', 'seller-1', 'seller', 1000, 'available')"""
)
post_transaction("tx-credit-2", "idem-credit-2", "seller-1", 1000, "credit")
post_transaction("tx-spend-2", "idem-spend-2", "seller-1", 3000, "debit") if False else None
# Current wallet is 1000 after reversal; debit 700 leaves 300.
post_transaction("tx-spend-3", "idem-spend-3", "seller-1", 700, "debit")
before = conn.execute(
    "SELECT COUNT(*) FROM purchase_reversals WHERE purchase_id='purchase-2'"
).fetchone()[0]
assert before == 0

# Simulate an atomic reversal batch. The wallet guard must abort all statements
# because the beneficiary has only 300 MGA but the commission reversal needs 1000.
conn.commit()
conn.execute("BEGIN")
try:
    conn.execute(
        """INSERT INTO purchase_reversals
           (id, purchase_id, kind, external_reference, transaction_hash, reason, actor_user_id)
           VALUES ('reversal-2', 'purchase-2', 'refund', 'REFUND-TEST-0002',
            '0x' || printf('%064d', 4), 'Verified full refund', 'admin-1')"""
    )
    conn.execute("UPDATE purchases SET status='refunded' WHERE id='purchase-2'")
    conn.execute("UPDATE commission_ledger SET status='reversed' WHERE id='commission-2'")
    conn.execute(
        """INSERT INTO commission_ledger
           (id, purchase_id, beneficiary_user_id, beneficiary_role, amount_mga, status, reversal_of)
           VALUES ('commission-reversal-2', 'purchase-2', 'seller-1', 'seller', 1000, 'reversed', 'commission-2')"""
    )
    conn.execute(
        """INSERT INTO wallet_transactions
           (id, idempotency_key, currency, transaction_type, status, reference_type, reference_id)
           VALUES ('tx-reversal-2', 'commission-reversal:commission-2', 'MGA',
            'commission_reversal', 'pending', 'commission_reversal', 'commission-reversal-2')"""
    )
    conn.execute(
        """INSERT INTO wallet_ledger_entries (id, transaction_id, account_id, direction, amount_minor, currency)
           VALUES ('reverse-debit-2', 'tx-reversal-2', ?, 'debit', 1000, 'MGA')""",
        (seller_wallet,),
    )
    conn.execute(
        """INSERT INTO wallet_ledger_entries (id, transaction_id, account_id, direction, amount_minor, currency)
           VALUES ('reverse-credit-2', 'tx-reversal-2', ?, 'credit', 1000, 'MGA')""",
        (clearing_wallet,),
    )
    conn.execute("UPDATE wallet_transactions SET status='posted' WHERE id='tx-reversal-2'")
    conn.commit()
    raise AssertionError("overdrawn reversal was posted")
except sqlite3.IntegrityError as error:
    conn.rollback()
    assert "cannot be overdrawn" in str(error)
    state = conn.execute(
        """SELECT p.status, c.status,
           (SELECT COUNT(*) FROM purchase_reversals r WHERE r.purchase_id=p.id),
           (SELECT COUNT(*) FROM wallet_transactions wt WHERE wt.id='tx-reversal-2')
           FROM purchases p JOIN commission_ledger c ON c.purchase_id=p.id
           WHERE p.id='purchase-2' AND c.id='commission-2'"""
    ).fetchone()
    assert state == ("paid", "available", 0, 0), state
    print("PASS insufficient balance aborts entire reversal batch without partial writes")

print("PASS financial schema invariants (isolated SQLite)")
