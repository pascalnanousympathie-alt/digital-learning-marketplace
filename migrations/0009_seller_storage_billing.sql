-- Seller storage billing: one free calendar month after first approved listing.
-- Monetary snapshots are immutable; only invoice settlement state may change.
-- Existing sellers receive their free month from policy activation, not retroactively
-- from an approval date that predates the storage-fee policy.
CREATE TABLE seller_storage_policy_settings (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  effective_at TEXT NOT NULL
);
INSERT OR IGNORE INTO seller_storage_policy_settings (id, effective_at)
VALUES (1, strftime('%Y-%m-%dT%H:%M:%fZ', 'now'));

CREATE TABLE seller_storage_accounts (
  seller_user_id TEXT PRIMARY KEY REFERENCES users(id),
  activated_at TEXT NOT NULL,
  next_billing_at TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE seller_storage_invoices (
  id TEXT PRIMARY KEY,
  seller_user_id TEXT NOT NULL REFERENCES users(id),
  period_start TEXT NOT NULL,
  period_end TEXT NOT NULL,
  storage_bytes INTEGER NOT NULL CHECK (storage_bytes >= 0),
  usd_amount_micros INTEGER NOT NULL CHECK (usd_amount_micros >= 0),
  fx_rate_mga_micros INTEGER NOT NULL CHECK (fx_rate_mga_micros > 0),
  amount_mga INTEGER NOT NULL CHECK (amount_mga >= 0),
  fx_source TEXT NOT NULL,
  fx_source_url TEXT NOT NULL,
  fx_published_at TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('unpaid','paid')),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  paid_at TEXT,
  UNIQUE(seller_user_id, period_start),
  CHECK (period_end > period_start),
  CHECK ((status = 'paid' AND paid_at IS NOT NULL) OR (status = 'unpaid' AND paid_at IS NULL))
);

CREATE INDEX seller_storage_invoice_due
  ON seller_storage_invoices(status, seller_user_id, period_start);
CREATE INDEX seller_storage_accounts_due
  ON seller_storage_accounts(next_billing_at);

CREATE TRIGGER seller_storage_invoice_snapshot_immutable
BEFORE UPDATE OF seller_user_id, period_start, period_end, storage_bytes,
  usd_amount_micros, fx_rate_mga_micros, amount_mga, fx_source,
  fx_source_url, fx_published_at, created_at
ON seller_storage_invoices
BEGIN
  SELECT RAISE(ABORT, 'seller storage invoice snapshot is immutable');
END;

CREATE TRIGGER seller_storage_invoice_no_delete
BEFORE DELETE ON seller_storage_invoices
BEGIN
  SELECT RAISE(ABORT, 'seller storage invoices are immutable');
END;
