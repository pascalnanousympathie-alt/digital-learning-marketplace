-- Persist the public wallet address alongside a submitted BNB transaction.
-- This lets an authenticated member resume confirmation after a page reload.
ALTER TABLE crypto_payment_attempts ADD COLUMN sender_wallet_address TEXT;
