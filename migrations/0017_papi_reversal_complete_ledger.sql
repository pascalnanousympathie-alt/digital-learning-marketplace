-- Require a complete commission allocation before a Papi refund/chargeback
-- can be recorded, and require all commission reversals before the purchase
-- itself can leave the paid state. These guards make D1 batch rollback atomic
-- even when a conditional UPDATE/INSERT would otherwise affect zero rows.

CREATE TRIGGER IF NOT EXISTS papi_reversal_requires_complete_commission_allocation
BEFORE INSERT ON purchase_reversals
WHEN NEW.payment_provider = 'papi'
BEGIN
  SELECT CASE
    WHEN NOT EXISTS (
      SELECT 1 FROM commission_ledger c
      WHERE c.purchase_id = NEW.purchase_id AND c.reversal_of IS NULL
    )
    THEN RAISE(ABORT, 'Papi reversal requires commission ledger entries')
  END;

  SELECT CASE
    WHEN (
      SELECT COALESCE(SUM(c.amount_mga), 0)
      FROM commission_ledger c
      WHERE c.purchase_id = NEW.purchase_id AND c.reversal_of IS NULL
    ) <> (
      SELECT p.net_paid_mga FROM purchases p WHERE p.id = NEW.purchase_id
    )
    THEN RAISE(ABORT, 'Papi commission ledger does not reconcile to net paid')
  END;
END;

CREATE TRIGGER IF NOT EXISTS papi_reversal_requires_complete_commission_reversal
BEFORE UPDATE OF status ON purchases
WHEN OLD.status = 'paid'
  AND NEW.status IN ('refunded', 'chargeback')
  AND EXISTS (
    SELECT 1 FROM purchase_reversals pr
    WHERE pr.purchase_id = OLD.id AND pr.payment_provider = 'papi'
  )
BEGIN
  SELECT CASE
    WHEN NOT EXISTS (
      SELECT 1 FROM purchase_reversals pr
      WHERE pr.purchase_id = OLD.id
        AND pr.payment_provider = 'papi'
        AND pr.kind = CASE NEW.status
          WHEN 'refunded' THEN 'refund'
          ELSE 'chargeback'
        END
    )
    THEN RAISE(ABORT, 'Papi reversal kind does not match purchase status')
  END;

  SELECT CASE
    WHEN NOT EXISTS (
      SELECT 1 FROM commission_ledger c
      WHERE c.purchase_id = OLD.id AND c.reversal_of IS NULL
    )
    THEN RAISE(ABORT, 'Papi reversal requires commission ledger entries')
  END;

  SELECT CASE
    WHEN EXISTS (
      SELECT 1
      FROM commission_ledger c
      WHERE c.purchase_id = OLD.id
        AND c.reversal_of IS NULL
        AND (
          c.status <> 'reversed'
          OR NOT EXISTS (
            SELECT 1
            FROM commission_ledger r
            WHERE r.purchase_id = OLD.id
              AND r.reversal_of = c.id
              AND r.status = 'reversed'
              AND r.amount_mga = c.amount_mga
              AND r.beneficiary_user_id = c.beneficiary_user_id
              AND r.beneficiary_role = c.beneficiary_role
          )
        )
    )
    THEN RAISE(ABORT, 'Papi commission reversal ledger is incomplete')
  END;
END;
