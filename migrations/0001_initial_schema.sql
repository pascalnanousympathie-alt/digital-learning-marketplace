PRAGMA foreign_keys = ON;

CREATE TABLE users (
  id TEXT PRIMARY KEY,
  auth_subject TEXT NOT NULL UNIQUE,
  display_name TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'member' CHECK (role IN ('member','seller','moderator','admin')),
  kyc_status TEXT NOT NULL DEFAULT 'not_started' CHECK (kyc_status IN ('not_started','pending','verified','rejected')),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE products (
  id TEXT PRIMARY KEY,
  owner_user_id TEXT NOT NULL REFERENCES users(id),
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  category TEXT NOT NULL,
  price_mga INTEGER NOT NULL CHECK (price_mga >= 0),
  currency TEXT NOT NULL DEFAULT 'MGA' CHECK (currency = 'MGA'),
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('draft','pending','approved','rejected','archived')),
  rejection_reason TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  reviewed_at TEXT
);

CREATE TABLE media_assets (
  id TEXT PRIMARY KEY,
  product_id TEXT NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  media_type TEXT NOT NULL CHECK (media_type IN ('video','pdf','document','ebook')),
  private_object_key TEXT NOT NULL UNIQUE,
  original_filename TEXT NOT NULL,
  mime_type TEXT NOT NULL,
  byte_size INTEGER NOT NULL CHECK (byte_size >= 0),
  duration_seconds INTEGER NOT NULL DEFAULT 0 CHECK (duration_seconds >= 0),
  review_status TEXT NOT NULL DEFAULT 'pending' CHECK (review_status IN ('pending','approved','rejected')),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE purchases (
  id TEXT PRIMARY KEY,
  buyer_user_id TEXT NOT NULL REFERENCES users(id),
  product_id TEXT NOT NULL REFERENCES products(id),
  gross_amount_mga INTEGER NOT NULL CHECK (gross_amount_mga >= 0),
  discount_amount_mga INTEGER NOT NULL DEFAULT 0 CHECK (discount_amount_mga >= 0),
  provider_fee_mga INTEGER NOT NULL DEFAULT 0 CHECK (provider_fee_mga >= 0),
  net_paid_mga INTEGER NOT NULL CHECK (net_paid_mga >= 0),
  status TEXT NOT NULL CHECK (status IN ('pending','paid','refunded','chargeback')),
  paid_at TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CHECK (discount_amount_mga <= gross_amount_mga),
  CHECK (net_paid_mga = gross_amount_mga - discount_amount_mga)
);

CREATE TABLE referral_codes (
  user_id TEXT PRIMARY KEY REFERENCES users(id),
  code TEXT NOT NULL UNIQUE,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE commission_ledger (
  id TEXT PRIMARY KEY,
  purchase_id TEXT NOT NULL REFERENCES purchases(id),
  beneficiary_user_id TEXT REFERENCES users(id),
  beneficiary_role TEXT NOT NULL CHECK (beneficiary_role IN ('seller','affiliate','admin')),
  amount_mga INTEGER NOT NULL CHECK (amount_mga >= 0),
  status TEXT NOT NULL CHECK (status IN ('pending','available','reserved','reversed')),
  reversal_of TEXT REFERENCES commission_ledger(id),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE wallet_accounts (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id),
  currency TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active','frozen','closed')),
  UNIQUE(user_id, currency)
);

CREATE TABLE wallet_ledger_entries (
  id TEXT PRIMARY KEY,
  transaction_id TEXT NOT NULL,
  account_id TEXT NOT NULL REFERENCES wallet_accounts(id),
  direction TEXT NOT NULL CHECK (direction IN ('debit','credit')),
  amount_minor INTEGER NOT NULL CHECK (amount_minor > 0),
  currency TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE withdrawal_requests (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id),
  amount_minor INTEGER NOT NULL CHECK (amount_minor > 0),
  currency TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','compliance_hold','approved','rejected','paid','cancelled')),
  risk_reason TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE moderation_events (
  id TEXT PRIMARY KEY,
  product_id TEXT NOT NULL REFERENCES products(id),
  moderator_user_id TEXT NOT NULL REFERENCES users(id),
  action TEXT NOT NULL CHECK (action IN ('approved','rejected','requested_changes')),
  reason TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE audit_log (
  id TEXT PRIMARY KEY,
  actor_user_id TEXT REFERENCES users(id),
  action TEXT NOT NULL,
  resource_type TEXT NOT NULL,
  resource_id TEXT NOT NULL,
  metadata_json TEXT NOT NULL DEFAULT '{}',
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX products_public_catalog ON products(status, category, created_at);
CREATE INDEX media_product_review ON media_assets(product_id, review_status);
CREATE INDEX purchases_buyer_status ON purchases(buyer_user_id, status);
CREATE INDEX commissions_beneficiary_status ON commission_ledger(beneficiary_user_id, status);
CREATE INDEX wallet_entries_transaction ON wallet_ledger_entries(transaction_id);
CREATE INDEX withdrawals_user_status ON withdrawal_requests(user_id, status);
CREATE INDEX audit_resource ON audit_log(resource_type, resource_id, created_at);
