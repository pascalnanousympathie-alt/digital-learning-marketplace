#!/usr/bin/env python3
"""Verify seller storage invoice schema and balanced MGA wallet settlement."""

from __future__ import annotations

import pathlib
import sqlite3

ROOT = pathlib.Path(__file__).resolve().parents[1]
db = sqlite3.connect(":memory:")
db.row_factory = sqlite3.Row
db.execute("PRAGMA foreign_keys = ON")

for migration in sorted((ROOT / "migrations").glob("*.sql")):
    db.executescript(migration.read_text(encoding="utf-8"))

db.execute(
    """INSERT INTO users (id, auth_subject, display_name, role)
       VALUES ('seller-storage-test', 'seller-storage-test', 'Storage Seller', 'seller')"""
)
db.execute(
    """INSERT INTO wallet_accounts (id, user_id, currency, status)
       VALUES ('seller-storage-wallet', 'seller-storage-test', 'MGA', 'active')"""
)
db.execute(
    """INSERT INTO seller_storage_accounts
       (seller_user_id, activated_at, next_billing_at)
       VALUES ('seller-storage-test', '2026-01-10T00:00:00.000Z',
               '2026-02-10T00:00:00.000Z')"""
)
db.execute(
    """INSERT INTO seller_storage_invoices
       (id, seller_user_id, period_start, period_end, storage_bytes,
        usd_amount_micros, fx_rate_mga_micros, amount_mga, fx_source,
        fx_source_url, fx_published_at, status)
       VALUES ('storage-invoice-1', 'seller-storage-test',
        '2026-02-10T00:00:00.000Z', '2026-03-10T00:00:00.000Z',
        1500000000, 150000, 4570170000, 686,
        'BFM weekly average', 'https://www.douanes.gov.mg/cours-de-change/',
        '2026-02-09T00:00:00.000Z', 'unpaid')"""
)

# Fund the seller wallet with a balanced MGA credit from the clearing account.
db.execute(
    """INSERT INTO wallet_transactions
       (id, idempotency_key, currency, transaction_type, status, reference_type, reference_id)
       VALUES ('storage-fund-tx', 'storage-test-fund', 'MGA', 'test_funding',
               'pending', 'test', 'seller-storage-test')"""
)
db.execute(
    """INSERT INTO wallet_ledger_entries
       (id, transaction_id, account_id, direction, amount_minor, currency)
       VALUES ('storage-fund-debit', 'storage-fund-tx', ?, 'debit', 1000, 'MGA')""",
    ('00000000-0000-4000-8000-000000000007',),
)
db.execute(
    """INSERT INTO wallet_ledger_entries
       (id, transaction_id, account_id, direction, amount_minor, currency)
       VALUES ('storage-fund-credit', 'storage-fund-tx', 'seller-storage-wallet',
               'credit', 1000, 'MGA')"""
)
db.execute("UPDATE wallet_transactions SET status='posted' WHERE id='storage-fund-tx'")

# One invoice can debit the seller only once and credits the frozen clearing wallet.
db.execute(
    """INSERT INTO wallet_transactions
       (id, idempotency_key, currency, transaction_type, status, reference_type, reference_id)
       VALUES ('storage-fee-tx', 'seller-storage-invoice:storage-invoice-1',
               'MGA', 'seller_storage_fee', 'pending',
               'seller_storage_invoice', 'storage-invoice-1')"""
)
db.execute(
    """INSERT INTO wallet_ledger_entries
       (id, transaction_id, account_id, direction, amount_minor, currency)
       VALUES ('storage-fee-debit', 'storage-fee-tx', 'seller-storage-wallet',
               'debit', 686, 'MGA')"""
)
db.execute(
    """INSERT INTO wallet_ledger_entries
       (id, transaction_id, account_id, direction, amount_minor, currency)
       VALUES ('storage-fee-credit', 'storage-fee-tx', ?, 'credit', 686, 'MGA')""",
    ('00000000-0000-4000-8000-000000000007',),
)
db.execute("UPDATE wallet_transactions SET status='posted' WHERE id='storage-fee-tx'")
db.execute(
    """UPDATE seller_storage_invoices SET status='paid', paid_at='2026-02-10T00:01:00.000Z'
       WHERE id='storage-invoice-1' AND status='unpaid'"""
)

balance = db.execute(
    """SELECT SUM(CASE WHEN e.direction='credit' THEN e.amount_minor ELSE -e.amount_minor END)
       FROM wallet_ledger_entries e JOIN wallet_transactions t ON t.id=e.transaction_id
       WHERE e.account_id='seller-storage-wallet' AND t.status='posted'"""
).fetchone()[0]
assert balance == 314, balance
invoice = db.execute(
    "SELECT status, amount_mga, fx_rate_mga_micros FROM seller_storage_invoices WHERE id='storage-invoice-1'"
).fetchone()
assert tuple(invoice) == ('paid', 686, 4570170000)
print("PASS immutable USD/MGA invoice snapshot and one-time wallet debit")

try:
    db.execute("UPDATE seller_storage_invoices SET amount_mga=1 WHERE id='storage-invoice-1'")
except sqlite3.IntegrityError:
    pass
else:
    raise AssertionError("seller storage invoice snapshot was mutable")
print("PASS seller storage invoice snapshot is immutable")

try:
    db.execute(
        """INSERT INTO seller_storage_invoices
           (id, seller_user_id, period_start, period_end, storage_bytes,
            usd_amount_micros, fx_rate_mga_micros, amount_mga, fx_source,
            fx_source_url, fx_published_at, status, paid_at)
           VALUES ('storage-invoice-duplicate', 'seller-storage-test',
            '2026-02-10T00:00:00.000Z', '2026-03-10T00:00:00.000Z',
            1500000000, 150000, 4570170000, 686, 'BFM',
            'https://www.douanes.gov.mg/cours-de-change/',
            '2026-02-09T00:00:00.000Z', 'paid', '2026-02-10T00:01:00.000Z')"""
    )
except sqlite3.IntegrityError:
    pass
else:
    raise AssertionError("duplicate seller billing period was accepted")
print("PASS duplicate seller invoice period rejected")

# The existing wallet overdraw guard remains active for storage-fee debits.
db.execute(
    """INSERT INTO wallet_transactions
       (id, idempotency_key, currency, transaction_type, status, reference_type, reference_id)
       VALUES ('storage-overdraw-tx', 'storage-overdraw-test', 'MGA',
               'seller_storage_fee', 'pending', 'test', 'overdraw')"""
)
db.execute(
    """INSERT INTO wallet_ledger_entries
       (id, transaction_id, account_id, direction, amount_minor, currency)
       VALUES ('storage-overdraw-debit', 'storage-overdraw-tx',
               'seller-storage-wallet', 'debit', 315, 'MGA')"""
)
db.execute(
    """INSERT INTO wallet_ledger_entries
       (id, transaction_id, account_id, direction, amount_minor, currency)
       VALUES ('storage-overdraw-credit', 'storage-overdraw-tx', ?, 'credit', 315, 'MGA')""",
    ('00000000-0000-4000-8000-000000000007',),
)
try:
    db.execute("UPDATE wallet_transactions SET status='posted' WHERE id='storage-overdraw-tx'")
except sqlite3.IntegrityError:
    pass
else:
    raise AssertionError("storage fee debit overdrawn the seller wallet")
print("PASS automatic storage fee debit cannot overdraw MGA wallet")

assert db.execute("PRAGMA foreign_key_check").fetchall() == []
print("PASS seller storage billing schema and wallet invariants")
