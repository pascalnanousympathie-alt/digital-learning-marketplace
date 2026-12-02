CREATE TABLE payment_attempts (
  id TEXT PRIMARY KEY,
  purchase_id TEXT NOT NULL UNIQUE REFERENCES purchases(id),
  buyer_user_id TEXT NOT NULL REFERENCES users(id),
  provider TEXT NOT NULL CHECK (provider IN ('mvola','orange_money','airtel_money')),
  merchant_reference TEXT NOT NULL UNIQUE,
  idempotency_key TEXT NOT NULL,
  expected_amount_mga INTEGER NOT NULL CHECK (expected_amount_mga > 0),
  currency TEXT NOT NULL DEFAULT 'MGA' CHECK (currency = 'MGA'),
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','paid','failed','expired')),
  provider_transaction_id TEXT,
  expires_at TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(buyer_user_id, idempotency_key)
);

CREATE INDEX payment_attempts_provider_status ON payment_attempts(provider, status, expires_at);
CREATE INDEX payment_attempts_buyer_created ON payment_attempts(buyer_user_id, created_at);

CREATE UNIQUE INDEX payment_attempts_provider_tx_unique
  ON payment_attempts(provider, provider_transaction_id)
  WHERE provider_transaction_id IS NOT NULL;
