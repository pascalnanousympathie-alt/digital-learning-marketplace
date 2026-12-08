-- Extend the immutable reversal journal to record external Papi evidence.
-- This migration adds metadata only; it never initiates a refund, chargeback or payout.
ALTER TABLE purchase_reversals
  ADD COLUMN payment_provider TEXT NOT NULL DEFAULT 'bsc'
  CHECK (payment_provider IN ('bsc','papi'));

ALTER TABLE purchase_reversals
  ADD COLUMN provider_reference TEXT;

CREATE UNIQUE INDEX purchase_reversals_provider_reference_unique
  ON purchase_reversals(payment_provider, provider_reference)
  WHERE provider_reference IS NOT NULL;

DROP TRIGGER IF EXISTS purchase_reversal_requires_valid_paid_purchase;

CREATE TRIGGER purchase_reversal_requires_valid_paid_purchase
BEFORE INSERT ON purchase_reversals
BEGIN
  SELECT CASE WHEN NOT EXISTS (
    SELECT 1
    FROM purchases p
    WHERE p.id = NEW.purchase_id
      AND p.status = 'paid'
      AND (
        (
          NEW.payment_provider = 'bsc'
          AND EXISTS (
            SELECT 1 FROM crypto_payment_attempts c
            WHERE c.purchase_id = p.id
              AND c.status = 'paid'
              AND c.transaction_hash IS NOT NULL
          )
        )
        OR
        (
          NEW.payment_provider = 'papi'
          AND EXISTS (
            SELECT 1 FROM papi_payment_attempts a
            WHERE a.purchase_id = p.id
              AND a.status = 'paid'
              AND a.is_test_mode = 1
              AND a.payment_status = 'SUCCESS'
              AND a.papi_payment_reference IS NOT NULL
              AND a.notification_token IS NOT NULL
          )
        )
      )
      AND NOT EXISTS (
        SELECT 1
        FROM commission_ledger cl
        WHERE cl.purchase_id = p.id
          AND cl.reversal_of IS NULL
          AND cl.status NOT IN ('pending', 'available')
      )
  ) THEN RAISE(ABORT, 'purchase is not eligible for reversal') END;
END;

CREATE TRIGGER purchase_reversal_provider_reference_required
BEFORE INSERT ON purchase_reversals
WHEN NEW.payment_provider = 'papi'
BEGIN
  SELECT CASE WHEN NEW.provider_reference IS NULL
    OR length(trim(NEW.provider_reference)) < 8
    THEN RAISE(ABORT, 'Papi reversal evidence reference is required')
  END;
END;
