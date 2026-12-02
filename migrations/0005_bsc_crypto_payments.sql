CREATE TABLE crypto_payment_attempts (
  id TEXT PRIMARY KEY,
  purchase_id TEXT NOT NULL UNIQUE REFERENCES purchases(id),
  buyer_user_id TEXT NOT NULL REFERENCES users(id),
  chain_id INTEGER NOT NULL DEFAULT 56 CHECK (chain_id = 56),
  token_contract TEXT NOT NULL,
  token_symbol TEXT NOT NULL DEFAULT 'BSC-USD' CHECK (token_symbol = 'BSC-USD'),
  token_decimals INTEGER NOT NULL DEFAULT 18 CHECK (token_decimals = 18),
  expected_amount_units TEXT NOT NULL,
  expected_amount_display TEXT NOT NULL,
  exchange_rate_mga_per_usdt INTEGER NOT NULL CHECK (exchange_rate_mga_per_usdt > 0),
  recipient_address TEXT NOT NULL,
  idempotency_key TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','paid','failed','expired')),
  transaction_hash TEXT,
  expires_at TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(buyer_user_id, idempotency_key),
  UNIQUE(transaction_hash)
);
CREATE INDEX crypto_payment_attempts_buyer_created ON crypto_payment_attempts(buyer_user_id, created_at);
CREATE INDEX crypto_payment_attempts_status_expiry ON crypto_payment_attempts(status, expires_at);
