#!/usr/bin/env python3
"""Exercise migration, financial-ledger and complete media-scan invariants."""

from __future__ import annotations

import pathlib
import re
import sqlite3
import sys

ROOT = pathlib.Path(__file__).resolve().parents[1]
MIGRATIONS = ROOT / "migrations"
CLEARING_USER_ID = "00000000-0000-4000-8000-000000000006"
CLEARING_ACCOUNT_ID = "00000000-0000-4000-8000-000000000007"

def verify_universal_media_mime_migration() -> None:
    legacy_db = sqlite3.connect(":memory:")
    legacy_db.row_factory = sqlite3.Row
    legacy_db.execute("PRAGMA foreign_keys = ON")
    for migration in sorted(MIGRATIONS.glob("*.sql")):
        if migration.name == "0018_universal_media_mime_types.sql":
            break
        legacy_db.executescript(migration.read_text(encoding="utf-8"))
    legacy_db.execute(
        "INSERT INTO users (id, auth_subject, display_name) VALUES ('legacy-seller', 'legacy-subject', 'Legacy seller')"
    )
    legacy_db.execute(
        """INSERT INTO products
           (id, owner_user_id, title, description, category, price_mga)
           VALUES ('legacy-product', 'legacy-seller', 'Legacy product',
                   'Legacy product description', 'Numérique', 5000)"""
    )
    legacy_db.execute(
        """INSERT INTO media_multipart_uploads
           (id, product_id, owner_user_id, media_id, object_key, upload_id,
            original_filename, mime_type, total_size, part_size, uploaded_parts_json,
            status, last_activity_at, cleanup_state, cleanup_attempts,
            cleanup_lease_token, cleanup_lease_until, cleanup_last_error,
            completion_state, completion_token, completion_lease_until)
           VALUES ('legacy-upload', 'legacy-product', 'legacy-seller', 'legacy-media',
            'products/legacy-product/legacy-media.pdf', 'legacy-upload-id',
            'legacy.pdf', 'application/pdf', 8, 8388608, '[]', 'uploading',
            '2026-12-09T00:00:00.000Z', 'claimed', 2, 'cleanup-lease',
            '2026-12-09T00:10:00.000Z', 'retryable', 'claimed',
            'completion-lease', '2026-12-09T00:10:00.000Z')"""
    )
    migration = (MIGRATIONS / "0018_universal_media_mime_types.sql").read_text(encoding="utf-8")
    legacy_db.executescript(migration)
    preserved = legacy_db.execute(
        """SELECT mime_type, cleanup_state, cleanup_attempts, cleanup_lease_token,
                  completion_state, completion_token
           FROM media_multipart_uploads WHERE id='legacy-upload'"""
    ).fetchone()
    assert tuple(preserved) == (
        "application/pdf", "claimed", 2, "cleanup-lease", "claimed", "completion-lease"
    ), tuple(preserved)
    legacy_db.execute(
        "UPDATE media_multipart_uploads SET mime_type='application/zip' WHERE id='legacy-upload'"
    )
    try:
        legacy_db.execute(
            "UPDATE media_multipart_uploads SET mime_type='text/html' WHERE id='legacy-upload'"
        )
    except sqlite3.IntegrityError:
        pass
    else:
        raise AssertionError("multipart MIME constraint accepted a non-detected HTML MIME")
    assert legacy_db.execute("PRAGMA foreign_key_check").fetchall() == []
    print("PASS universal media MIME migration preserves existing uploads and lease state")


verify_universal_media_mime_migration()

db = sqlite3.connect(":memory:")
db.row_factory = sqlite3.Row
db.execute("PRAGMA foreign_keys = ON")

for migration in sorted(MIGRATIONS.glob("*.sql")):
    db.executescript(migration.read_text(encoding="utf-8"))
    print(f"PASS applied {migration.name}")

assert db.execute("PRAGMA foreign_key_check").fetchall() == []
print("PASS migration foreign keys")

db.execute(
    """INSERT INTO users (id, auth_subject, display_name, role, kyc_status)
       VALUES ('admin-1', 'admin-subject', 'Admin', 'admin', 'verified')"""
)
db.execute(
    """INSERT INTO users (id, auth_subject, display_name, role, kyc_status)
       VALUES ('buyer-1', 'buyer-subject', 'Buyer', 'member', 'verified')"""
)
db.execute(
    """INSERT INTO users (id, auth_subject, display_name, role, kyc_status)
       VALUES ('seller-1', 'seller-subject', 'Seller', 'member', 'verified')"""
)
db.execute(
    """INSERT INTO products
       (id, owner_user_id, title, description, category, price_mga, currency, status)
       VALUES ('product-1', 'seller-1', 'Product test', 'Description for the product test',
               'Numérique', 5000, 'MGA', 'approved')"""
)
# Complete media-scan attestations are durable database invariants, not only API checks.
db.execute(
    """INSERT INTO media_assets
       (id, product_id, media_type, private_object_key, original_filename,
        mime_type, byte_size, review_status)
       VALUES ('media-1', 'product-1', 'pdf', 'products/product-1/media-1.pdf',
               'test.pdf', 'application/pdf', 8, 'pending')"""
)
db.execute(
    """INSERT INTO media_inspections (id, media_id, status)
       VALUES ('inspection-1', 'media-1', 'pending')"""
)

def expect_media_integrity_error(statement: str, description: str) -> None:
    try:
        db.execute(statement)
    except sqlite3.IntegrityError:
        return
    raise AssertionError(description)

# Papi Hosted Checkout attempts are separate from the legacy BSC checkout.
db.execute(
    """INSERT INTO purchases
       (id, buyer_user_id, product_id, gross_amount_mga, discount_amount_mga,
        provider_fee_mga, net_paid_mga, status)
       VALUES ('papi-purchase-1', 'buyer-1', 'product-1',
               5000, 0, 0, 5000, 'pending')"""
)
db.execute(
    """INSERT INTO papi_payment_attempts
       (id, purchase_id, buyer_user_id, merchant_reference, idempotency_key,
        provider, amount_mga, status, is_test_mode)
       VALUES ('papi-attempt-1', 'papi-purchase-1', 'buyer-1',
               'AN-papi-purchase-1', 'papi-idem-0001',
               'MVOLA', 5000, 'initiating', 0)"""
)
expect_media_integrity_error(
    """UPDATE papi_payment_attempts SET status='paid',
       payment_status='SUCCESS', payment_link='https://payment-form.papi.mg/sandbox',
       notification_token='notice-token', papi_payment_reference='papi-ref-0001',
       payment_method='MVOLA', provider_fee_mga=500
       WHERE id='papi-attempt-1'""",
    "Papi attempt was marked paid without test-mode evidence",
)
expect_media_integrity_error(
    """UPDATE purchases SET status='paid', paid_at='2026-12-08T00:00:00.000Z',
       provider_fee_mga=500 WHERE id='papi-purchase-1'""",
    "purchase was marked paid while its Papi attempt remained initiating",
)
expect_media_integrity_error(
    """INSERT INTO papi_payment_attempts
       (id, purchase_id, buyer_user_id, merchant_reference, idempotency_key,
        provider, amount_mga, status, is_test_mode)
       VALUES ('papi-attempt-duplicate', 'papi-purchase-1', 'buyer-1',
               'AN-papi-duplicate', 'papi-idem-0001',
               'MVOLA', 5000, 'initiating', 0)""",
    "Papi idempotency key was not unique per buyer",
)
# Only a fully verified sandbox success can transition the attempt and purchase.
db.execute(
    """UPDATE papi_payment_attempts SET status='paid', is_test_mode=1,
       payment_status='SUCCESS', payment_link='https://payment-form.papi.mg/sandbox',
       notification_token='notice-token', papi_payment_reference='papi-ref-0001',
       payment_method='MVOLA', provider_fee_mga=500
       WHERE id='papi-attempt-1'"""
)
expect_media_integrity_error(
    """UPDATE purchases SET status='paid', paid_at='2026-12-08T00:00:00.000Z',
       provider_fee_mga=499 WHERE id='papi-purchase-1'""",
    "Papi purchase settled with a provider fee different from the verified attempt",
)
db.execute(
    """UPDATE purchases SET status='paid', paid_at='2026-12-08T00:00:00.000Z',
       provider_fee_mga=500 WHERE id='papi-purchase-1'"""
)
print("PASS Papi sandbox-only payment and purchase settlement invariants")

# Papi reversals store provider evidence separately from the BSC transaction hash.
reversal_columns = {
    row["name"] for row in db.execute("PRAGMA table_info(purchase_reversals)")
}
assert {"payment_provider", "provider_reference"}.issubset(reversal_columns), reversal_columns

# Every paid Papi purchase must have a complete commission allocation before a
# manual refund/chargeback can be recorded.
db.execute(
    """INSERT INTO commission_ledger
       (id, purchase_id, beneficiary_user_id, beneficiary_role, amount_mga, status)
       VALUES ('papi-commission-seller', 'papi-purchase-1', 'seller-1',
               'seller', 2500, 'pending')"""
)
db.execute(
    """INSERT INTO commission_ledger
       (id, purchase_id, beneficiary_user_id, beneficiary_role, amount_mga, status)
       VALUES ('papi-commission-admin', 'papi-purchase-1', 'admin-1',
               'admin', 2500, 'pending')"""
)
expect_media_integrity_error(
    """INSERT INTO purchase_reversals
       (id, purchase_id, kind, external_reference, transaction_hash,
        reason, actor_user_id, payment_provider, provider_reference)
       VALUES ('papi-reversal-missing-evidence', 'papi-purchase-1', 'refund',
        'PAPI-CASE-MISSING-001', 'PAPI:PAPI-REF-MISSING',
        'Missing provider evidence reference', 'admin-1', 'papi', NULL)""",
    "Papi reversal was accepted without a provider evidence reference",
)
# The legacy transaction_hash column is NOT a blockchain hash for Papi.
# It stores a namespaced compatibility marker; provider_reference stores the
# real external evidence identifier.
db.execute(
    """INSERT INTO purchase_reversals
       (id, purchase_id, kind, external_reference, transaction_hash,
        reason, actor_user_id, payment_provider, provider_reference)
       VALUES ('papi-reversal-1', 'papi-purchase-1', 'refund',
        'PAPI-CASE-VALID-001', 'PAPI:PAPI-REFUND-0001',
        'Papi refund confirmed in merchant dashboard', 'admin-1',
        'papi', 'PAPI-REFUND-0001')"""
)
papi_reversal = db.execute(
    """SELECT payment_provider, provider_reference, transaction_hash
       FROM purchase_reversals WHERE id='papi-reversal-1'"""
).fetchone()
assert tuple(papi_reversal) == (
    "papi", "PAPI-REFUND-0001", "PAPI:PAPI-REFUND-0001"
), tuple(papi_reversal)

# A purchase must not be marked refunded until every original commission has
# a matching reversal row. The trigger makes the entire D1 batch abortable.
expect_media_integrity_error(
    "UPDATE purchases SET status='refunded' WHERE id='papi-purchase-1'",
    "Papi purchase was refunded before all commissions were reversed",
)
db.execute(
    """UPDATE commission_ledger SET status='reversed'
       WHERE id IN ('papi-commission-seller', 'papi-commission-admin')"""
)
db.execute(
    """INSERT INTO commission_ledger
       (id, purchase_id, beneficiary_user_id, beneficiary_role, amount_mga, status, reversal_of)
       VALUES ('papi-commission-reversal-seller', 'papi-purchase-1', 'seller-1',
               'seller', 2500, 'reversed', 'papi-commission-seller')"""
)
db.execute(
    """INSERT INTO commission_ledger
       (id, purchase_id, beneficiary_user_id, beneficiary_role, amount_mga, status, reversal_of)
       VALUES ('papi-commission-reversal-admin', 'papi-purchase-1', 'admin-1',
               'admin', 2500, 'reversed', 'papi-commission-admin')"""
)
db.execute("UPDATE purchases SET status='refunded' WHERE id='papi-purchase-1'")
print("PASS Papi reversal requires complete commission reversals")

# A Papi reversal cannot be recorded if the commission allocation is missing.
db.execute(
    """INSERT INTO purchases
       (id, buyer_user_id, product_id, gross_amount_mga, discount_amount_mga,
        provider_fee_mga, net_paid_mga, status)
       VALUES ('papi-purchase-duplicate', 'buyer-1', 'product-1',
               5000, 0, 500, 5000, 'pending')"""
)
db.execute(
    """INSERT INTO papi_payment_attempts
       (id, purchase_id, buyer_user_id, merchant_reference, idempotency_key,
        provider, amount_mga, status, is_test_mode)
       VALUES ('papi-attempt-duplicate', 'papi-purchase-duplicate', 'buyer-1',
               'AN-papi-purchase-duplicate', 'papi-idem-duplicate',
               'MVOLA', 5000, 'initiating', 0)"""
)
db.execute(
    """UPDATE papi_payment_attempts
       SET status='paid', is_test_mode=1, payment_status='SUCCESS',
           payment_link='https://payment-form.papi.mg/sandbox',
           notification_token='notice-token-duplicate',
           papi_payment_reference='papi-payment-duplicate',
           payment_method='MVOLA', provider_fee_mga=500
       WHERE id='papi-attempt-duplicate'"""
)
db.execute(
    """UPDATE purchases
       SET status='paid', paid_at='2026-12-08T00:01:00.000Z', provider_fee_mga=500
       WHERE id='papi-purchase-duplicate'"""
)
expect_media_integrity_error(
    """INSERT INTO purchase_reversals
       (id, purchase_id, kind, external_reference, transaction_hash,
        reason, actor_user_id, payment_provider, provider_reference)
       VALUES ('papi-reversal-no-commission', 'papi-purchase-duplicate',
        'chargeback', 'PAPI-CASE-NO-COMMISSION-001', 'PAPI:PAPI-EMPTY-REF-0001',
        'No commission ledger', 'admin-1', 'papi', 'PAPI-EMPTY-REF-0001')""",
    "Papi reversal was accepted without commission ledger entries",
)
db.execute(
    """INSERT INTO commission_ledger
       (id, purchase_id, beneficiary_user_id, beneficiary_role, amount_mga, status)
       VALUES ('papi-duplicate-seller', 'papi-purchase-duplicate', 'seller-1',
               'seller', 2500, 'pending')"""
)
db.execute(
    """INSERT INTO commission_ledger
       (id, purchase_id, beneficiary_user_id, beneficiary_role, amount_mga, status)
       VALUES ('papi-duplicate-admin', 'papi-purchase-duplicate', 'admin-1',
               'admin', 2500, 'pending')"""
)
expect_media_integrity_error(
    """INSERT INTO purchase_reversals
       (id, purchase_id, kind, external_reference, transaction_hash,
        reason, actor_user_id, payment_provider, provider_reference)
       VALUES ('papi-reversal-duplicate-reference', 'papi-purchase-duplicate',
        'chargeback', 'PAPI-CASE-VALID-002', NULL,
        'Duplicate provider payment evidence', 'admin-1',
        'papi', 'PAPI-REFUND-0001')""",
    "Papi provider evidence reference was reused for another purchase",
)

# The database also rejects an incomplete commission total, even if an admin
# attempts to record a unique provider reference.
db.execute(
    """INSERT INTO purchases
       (id, buyer_user_id, product_id, gross_amount_mga, discount_amount_mga,
        provider_fee_mga, net_paid_mga, status)
       VALUES ('papi-purchase-mismatch', 'buyer-1', 'product-1',
               5000, 0, 500, 5000, 'pending')"""
)
db.execute(
    """INSERT INTO papi_payment_attempts
       (id, purchase_id, buyer_user_id, merchant_reference, idempotency_key,
        provider, amount_mga, status, is_test_mode)
       VALUES ('papi-attempt-mismatch', 'papi-purchase-mismatch', 'buyer-1',
               'AN-papi-purchase-mismatch', 'papi-idem-mismatch',
               'MVOLA', 5000, 'initiating', 0)"""
)
db.execute(
    """UPDATE papi_payment_attempts
       SET status='paid', is_test_mode=1, payment_status='SUCCESS',
           payment_link='https://payment-form.papi.mg/sandbox',
           notification_token='notice-token-mismatch',
           papi_payment_reference='papi-payment-mismatch',
           payment_method='MVOLA', provider_fee_mga=500
       WHERE id='papi-attempt-mismatch'"""
)
db.execute(
    """UPDATE purchases
       SET status='paid', paid_at='2026-12-08T00:02:00.000Z', provider_fee_mga=500
       WHERE id='papi-purchase-mismatch'"""
)
db.execute(
    """INSERT INTO commission_ledger
       (id, purchase_id, beneficiary_user_id, beneficiary_role, amount_mga, status)
       VALUES ('papi-mismatch-commission', 'papi-purchase-mismatch', 'admin-1',
               'admin', 4999, 'pending')"""
)
expect_media_integrity_error(
    """INSERT INTO purchase_reversals
       (id, purchase_id, kind, external_reference, transaction_hash,
        reason, actor_user_id, payment_provider, provider_reference)
       VALUES ('papi-reversal-mismatched-commission', 'papi-purchase-mismatch',
        'refund', 'PAPI-CASE-MISMATCH-001', 'PAPI:PAPI-MISMATCH-REF-0001',
        'Mismatched commission total', 'admin-1',
        'papi', 'PAPI-MISMATCH-REF-0001')""",
    "Papi reversal was accepted with a commission total different from net paid",
)

for statement in (
    "UPDATE purchase_reversals SET reason='tampered' WHERE id='papi-reversal-1'",
    "DELETE FROM purchase_reversals WHERE id='papi-reversal-1'",
):
    expect_media_integrity_error(
        statement,
        "Papi reversal evidence record was mutable",
    )
print("PASS Papi provider-reference uniqueness, commission completeness and immutable evidence")

# Metadata alone must not permit a clean decision when scanner coverage is absent.
expect_media_integrity_error(
    """UPDATE media_inspections SET status='clean',
       scanner_name='ClamAV', scanner_version='1.4.0',
       signature_database_version='test-db', sha256='""" + "a" * 64 + """',
       scanned_at='2026-12-07T00:00:00.000Z'
       WHERE id='inspection-1'""",
    "clean inspection accepted without complete scan coverage",
)
# A scanner that inspected fewer bytes than the stored object must be rejected.
expect_media_integrity_error(
    """UPDATE media_inspections SET status='clean',
       scanner_name='ClamAV', scanner_version='1.4.0',
       signature_database_version='test-db', sha256='""" + "a" * 64 + """',
       scanned_at='2026-12-07T00:00:00.000Z', bytes_scanned=7,
       scan_complete=1, limits_exceeded=0 WHERE id='inspection-1'""",
    "clean inspection accepted with a mismatched scanned byte count",
)
# An incomplete scan or any exceeded scan limit must be rejected.
expect_media_integrity_error(
    """UPDATE media_inspections SET status='clean',
       scanner_name='ClamAV', scanner_version='1.4.0',
       signature_database_version='test-db', sha256='""" + "a" * 64 + """',
       scanned_at='2026-12-07T00:00:00.000Z', bytes_scanned=8,
       scan_complete=0, limits_exceeded=0 WHERE id='inspection-1'""",
    "clean inspection accepted with an incomplete scan",
)
# A scanner that exceeded any configured scan limit must also be rejected.
expect_media_integrity_error(
    """UPDATE media_inspections SET status='clean',
       scanner_name='ClamAV', scanner_version='1.4.0',
       signature_database_version='test-db', sha256='""" + "a" * 64 + """',
       scanned_at='2026-12-07T00:00:00.000Z', bytes_scanned=8,
       scan_complete=1, limits_exceeded=1 WHERE id='inspection-1'""",
    "clean inspection accepted despite an exceeded scan limit",
)
# Exact byte coverage and explicit successful flags permit the clean transition.
db.execute(
    """UPDATE media_inspections SET status='clean',
       scanner_name='ClamAV', scanner_version='1.4.0',
       signature_database_version='test-db', sha256='""" + "a" * 64 + """',
       scanned_at='2026-12-07T00:00:00.000Z', bytes_scanned=8,
       scan_complete=1, limits_exceeded=0 WHERE id='inspection-1'"""
)
# Once clean, later updates cannot erase the complete-scan attestation.
expect_media_integrity_error(
    "UPDATE media_inspections SET scan_complete=0 WHERE id='inspection-1'",
    "clean inspection attestation could be downgraded",
)
# INSERT must enforce the same invariant as UPDATE.
db.execute(
    """INSERT INTO media_assets
       (id, product_id, media_type, private_object_key, original_filename,
        mime_type, byte_size, review_status)
       VALUES ('media-2', 'product-1', 'pdf', 'products/product-1/media-2.pdf',
               'test-2.pdf', 'application/pdf', 8, 'pending')"""
)
expect_media_integrity_error(
    """INSERT INTO media_inspections (id, media_id, status)
       VALUES ('inspection-2', 'media-2', 'clean')""",
    "clean inspection could be inserted without a complete attestation",
)

# Async scan jobs bind a one-time nonce and lease digest to the exact private object.
db.execute(
    """INSERT INTO media_inspections (id, media_id, status)
       VALUES ('inspection-2', 'media-2', 'pending')"""
)
db.execute(
    """INSERT INTO media_scan_consents
       (id, media_id, seller_user_id, notice_version, consent_version,
        notice_text_sha256, consent_text_sha256, accepted_at)
       VALUES ('consent-2', 'media-2', 'seller-1', 'v1', 'v1',
        '""" + "a" * 64 + """', '""" + "b" * 64 + """',
        '2026-12-07T00:00:00.000Z')"""
)
db.execute(
    """INSERT INTO media_scan_jobs
       (id, inspection_id, media_id, object_key, object_size, attempt,
        nonce_sha256, lease_token_sha256, expires_at)
       VALUES ('scan-job-1', 'inspection-2', 'media-2',
        'products/product-1/media-2.pdf', 8, 1, '""" + "b" * 64 + """',
        '""" + "c" * 64 + """', '2026-12-07T01:00:00.000Z')"""
)
expect_media_integrity_error(
    """INSERT INTO media_scan_jobs
       (id, inspection_id, media_id, object_key, object_size, attempt,
        nonce_sha256, lease_token_sha256, expires_at)
       VALUES ('scan-job-wrong-object', 'inspection-2', 'media-2',
        'products/product-1/other.pdf', 8, 2, '""" + "d" * 64 + """',
        '""" + "e" * 64 + """', '2026-12-07T01:00:00.000Z')""",
    "scan job accepted an object key that differs from the private media row",
)
expect_media_integrity_error(
    """INSERT INTO media_scan_jobs
       (id, inspection_id, media_id, object_key, object_size, attempt,
        nonce_sha256, lease_token_sha256, expires_at)
       VALUES ('scan-job-wrong-size', 'inspection-2', 'media-2',
        'products/product-1/media-2.pdf', 7, 2, '""" + "f" * 64 + """',
        '""" + "1" * 64 + """', '2026-12-07T01:00:00.000Z')""",
    "scan job accepted a declared size that differs from the stored object size",
)
db.execute(
    """INSERT INTO media_assets
       (id, product_id, media_type, private_object_key, original_filename,
        mime_type, byte_size, review_status)
       VALUES ('media-3', 'product-1', 'pdf', 'products/product-1/media-3.pdf',
               'test-3.pdf', 'application/pdf', 8, 'rejected')"""
)
db.execute(
    """INSERT INTO media_inspections (id, media_id, status)
       VALUES ('inspection-3', 'media-3', 'pending')"""
)
db.execute(
    """INSERT INTO media_scan_consents
       (id, media_id, seller_user_id, notice_version, consent_version,
        notice_text_sha256, consent_text_sha256, accepted_at)
       VALUES ('consent-3', 'media-3', 'seller-1', 'v1', 'v1',
        '""" + "a" * 64 + """', '""" + "b" * 64 + """',
        '2026-12-07T00:00:00.000Z')"""
)
expect_media_integrity_error(
    """INSERT INTO media_scan_jobs
       (id, inspection_id, media_id, object_key, object_size, attempt,
        nonce_sha256, lease_token_sha256, expires_at)
       VALUES ('scan-job-rejected-media', 'inspection-3', 'media-3',
        'products/product-1/media-3.pdf', 8, 1, '""" + "2" * 64 + """',
        '""" + "3" * 64 + """', '2026-12-07T01:00:00.000Z')""",
    "scan job accepted rejected media",
)
db.execute(
    """INSERT INTO media_assets
       (id, product_id, media_type, private_object_key, original_filename, mime_type, byte_size, review_status)
       VALUES ('media-no-consent', 'product-1', 'pdf', 'products/product-1/media-no-consent.pdf',
               'no-consent.pdf', 'application/pdf', 8, 'pending')"""
)
db.execute(
    """INSERT INTO media_inspections (id, media_id, status)
       VALUES ('inspection-no-consent', 'media-no-consent', 'pending')"""
)
expect_media_integrity_error(
    """INSERT INTO media_scan_jobs
       (id, inspection_id, media_id, object_key, object_size, attempt,
        nonce_sha256, lease_token_sha256, expires_at)
       VALUES ('scan-job-no-consent', 'inspection-no-consent', 'media-no-consent',
        'products/product-1/media-no-consent.pdf', 8, 1, '""" + "4" * 64 + """',
        '""" + "5" * 64 + """', '2026-12-07T01:00:00.000Z')""",
    "scan job accepted media without per-file seller consent",
)
db.execute("UPDATE media_scan_jobs SET status='running' WHERE id='scan-job-1'")
db.execute(
    """UPDATE media_scan_jobs SET status='completed', result_status='clean',
       scanner_name='ClamAV', scanner_version='1.4.0',
       signature_database_version='test-db', sha256='""" + "a" * 64 + """',
       bytes_scanned=8, scan_complete=1, limits_exceeded=0,
       callback_received_at='2026-12-07T00:30:00.000Z'
       WHERE id='scan-job-1'"""
)
inspection_after_callback = db.execute(
    "SELECT status, sha256, bytes_scanned, scan_complete, limits_exceeded "
    "FROM media_inspections WHERE id='inspection-2'"
).fetchone()
assert tuple(inspection_after_callback) == ("clean", "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa", 8, 1, 0), tuple(inspection_after_callback)
audit_after_callback = db.execute(
    "SELECT action, resource_type, resource_id, metadata_json FROM audit_log "
    "WHERE resource_type='media_asset' AND resource_id='media-2' "
    "AND action='media_content_inspected_clean'"
).fetchone()
assert audit_after_callback is not None, "async scan callback did not create an audit event"
assert audit_after_callback["resource_id"] == "media-2"
expect_media_integrity_error(
    "UPDATE media_scan_jobs SET callback_received_at='2026-12-07T00:31:00.000Z' WHERE id='scan-job-1'",
    "a second callback was accepted for an already consumed scan job",
)
expect_media_integrity_error(
    """UPDATE media_scan_jobs SET sha256='""" + "f" * 64 + """' WHERE id='scan-job-1'""",
    "a completed scan job's attestation was mutable",
)
print("PASS nonce-bound async media scan job constraints")

print("PASS complete media-scan attestation constraints")

# Execute the exact approval-gate SELECT embedded in the Pages moderation route.
# This catches drift between the API gate and the SQLite migration invariants.
moderation_source = (ROOT / "functions/api/admin/moderation.js").read_text(encoding="utf-8")
moderation_match = re.search(
    r"uninspectedMedia = await withCoverSchema\(hasSchema=>env\.DB\.prepare\(\s*`(.*?)`\s*\)\.bind\(productId,\s*\.\.\.\(hasSchema\?\[productId\]:\[\]\),\s*productId\)\.first\(\)\);",
    moderation_source,
    re.DOTALL,
)
if not moderation_match:
    raise AssertionError("could not extract the moderation approval query from the route")
moderation_gate_template = moderation_match.group(1)
# The list and POST handlers share this static SQL fragment. Expand only that
# exact placeholder. Never execute JS or accept unknown nested interpolations.
predicates = re.findall(r"^const missingInspection = `([^`]+)`;", moderation_source, re.MULTILINE)
assert len(predicates) == 1 and predicates[0].strip(), "missing or ambiguous inspection predicate"
assert "${" not in predicates[0], "inspection predicate must be static"
assert moderation_gate_template.count("${missingInspection}") == 1, "missing inspection check"
moderation_gate_template = moderation_gate_template.replace("${missingInspection}", predicates[0])


def moderation_sql(has_schema: bool) -> str:
    sql = moderation_gate_template
    for expression, replacement in (
        ('${hasSchema?" AND is_cover=0":""}', " AND is_cover=0"),
        ('${hasSchema?"EXISTS (SELECT 1 FROM media_multipart_uploads WHERE product_id = ? AND is_cover=1) AS unfinished_cover,":""}',
         "EXISTS (SELECT 1 FROM media_multipart_uploads WHERE product_id = ? AND is_cover=1) AS unfinished_cover,"),
    ):
        assert sql.count(expression) == 1, "unexpected moderation SQL interpolation"
        sql = sql.replace(expression, replacement if has_schema else "")
    assert "${" not in sql, "unresolved moderation SQL interpolation"
    return sql

moderation_gate_sql = moderation_sql(True)
legacy_moderation_gate_sql = moderation_sql(False)

def moderation_gate(product_id: str) -> str:
    row = db.execute(moderation_gate_sql, (product_id, product_id, product_id)).fetchone()
    # Historical fixtures contain no cover. Both actual route branches must
    # preserve their original content-count and inspection decisions.
    legacy = db.execute(legacy_moderation_gate_sql, (product_id, product_id)).fetchone()
    assert row["media_count"] == legacy["media_count"]
    assert row["uninspected_media_id"] == legacy["uninspected_media_id"]
    if int(row["media_count"] or 0) < 1:
        return "no_media"
    if row["unfinished_cover"]:
        return "unfinished_cover"
    if row["uninspected_media_id"] is not None:
        return "uninspected"
    return "eligible"

db.execute(
    """INSERT INTO products
       (id, owner_user_id, title, description, category, price_mga, currency, status)
       VALUES ('product-moderation-eligible', 'seller-1', 'Eligible moderation product',
               'A product whose private media has a complete clean scan',
               'Numérique', 5000, 'MGA', 'pending')"""
)
db.execute(
    """INSERT INTO media_assets
       (id, product_id, media_type, private_object_key, original_filename,
        mime_type, byte_size, review_status)
       VALUES ('media-moderation-eligible', 'product-moderation-eligible', 'pdf',
               'products/product-moderation-eligible/media.pdf',
               'moderation.pdf', 'application/pdf', 8, 'pending')"""
)
db.execute(
    """INSERT INTO media_inspections (id, media_id, status)
       VALUES ('inspection-moderation-eligible', 'media-moderation-eligible', 'pending')"""
)
db.execute(
    """UPDATE media_inspections SET status='clean',
       scanner_name='ClamAV', scanner_version='1.4.0',
       signature_database_version='test-db', sha256='""" + "a" * 64 + """',
       scanned_at='2026-12-07T00:00:00.000Z', bytes_scanned=8,
       scan_complete=1, limits_exceeded=0
       WHERE id='inspection-moderation-eligible'"""
)
assert moderation_gate("product-moderation-eligible") == "eligible"
db.execute(
    """INSERT INTO products
       (id, owner_user_id, title, description, category, price_mga, currency, status)
       VALUES ('product-video-duration', 'seller-1', 'Video duration gate',
               'A video product requiring scanner-derived duration metadata',
               'Numérique', 5000, 'MGA', 'pending')"""
)
db.execute(
    """INSERT INTO media_assets
       (id, product_id, media_type, private_object_key, original_filename,
        mime_type, byte_size, review_status)
       VALUES ('media-video-duration', 'product-video-duration', 'video',
               'products/product-video-duration/video.mp4',
               'video.mp4', 'video/mp4', 8, 'pending')"""
)
db.execute(
    """INSERT INTO media_inspections (id, media_id, status)
       VALUES ('inspection-video-duration', 'media-video-duration', 'pending')"""
)
db.execute(
    """UPDATE media_inspections SET status='clean',
       scanner_name='ClamAV', scanner_version='1.4.0',
       signature_database_version='test-db', sha256='""" + "b" * 64 + """',
       scanned_at='2026-12-09T00:00:00.000Z', bytes_scanned=8,
       scan_complete=1, limits_exceeded=0
       WHERE id='inspection-video-duration'"""
)
assert moderation_gate("product-video-duration") == "uninspected"
expect_media_integrity_error(
    "UPDATE media_assets SET review_status='approved' WHERE id='media-video-duration'",
    "video media approved without scanner-verified duration",
)
db.execute("UPDATE media_assets SET duration_seconds=125 WHERE id='media-video-duration'")
assert moderation_gate("product-video-duration") == "eligible"
db.execute("UPDATE media_assets SET review_status='approved' WHERE id='media-video-duration'")
assert db.execute("SELECT review_status FROM media_assets WHERE id='media-video-duration'").fetchone()[0] == "approved"
db.execute(
    """INSERT INTO products
       (id, owner_user_id, title, description, category, price_mga, currency, status)
       VALUES ('product-no-media', 'seller-1', 'No media product',
               'A product deliberately created without uploaded files',
               'Numérique', 5000, 'MGA', 'pending')"""
)
assert moderation_gate("product-no-media") == "no_media"
db.execute(
    """INSERT INTO products
       (id, owner_user_id, title, description, category, price_mga, currency, status)
       VALUES ('product-unscanned', 'seller-1', 'Unscanned product',
               'A product with a pending private media asset',
               'Numérique', 5000, 'MGA', 'pending')"""
)
db.execute(
    """INSERT INTO media_assets
       (id, product_id, media_type, private_object_key, original_filename,
        mime_type, byte_size, review_status)
       VALUES ('media-unscanned', 'product-unscanned', 'pdf',
               'products/product-unscanned/media-unscanned.pdf',
               'unscanned.pdf', 'application/pdf', 8, 'pending')"""
)
db.execute(
    "INSERT INTO media_inspections (id, media_id, status) VALUES ('inspection-unscanned', 'media-unscanned', 'pending')"
)
assert moderation_gate("product-unscanned") == "uninspected"
print("PASS moderation approval gate: media required and every file fully attested")

# Multipart upload completion must have an exclusive, lease-bound D1 claim.
# The application deliberately omits these new columns when creating uploads;
# the migration default must make pre-existing/new uploads start in "open".
db.execute(
    """INSERT INTO media_multipart_uploads
       (id, product_id, owner_user_id, media_id, object_key, upload_id,
        original_filename, mime_type, total_size, part_size,
        uploaded_parts_json, status, last_activity_at, cleanup_state)
       VALUES ('multipart-row-1', 'product-1', 'seller-1', 'media-upload-1',
        'products/product-1/media-upload-1.pdf', 'multipart-upload-1',
        'upload.pdf', 'application/pdf', 8, 8388608,
        '[]', 'uploading', '2026-12-08T00:00:00.000Z', 'active')"""
)
multipart_state = db.execute(
    "SELECT completion_state, completion_token FROM media_multipart_uploads WHERE id='multipart-row-1'"
).fetchone()
assert tuple(multipart_state) == ("open", None), tuple(multipart_state)
claim_sql = """UPDATE media_multipart_uploads
               SET completion_state='claimed', completion_token=?,
                   completion_lease_until=?
               WHERE id=? AND status='uploading'
                 AND cleanup_state='active' AND completion_state='open'"""
first_claim = db.execute(
    claim_sql,
    ("completion-lease-one", "2026-12-08T00:30:00.000Z", "multipart-row-1"),
)
assert first_claim.rowcount == 1, first_claim.rowcount
second_claim = db.execute(
    claim_sql,
    ("completion-lease-two", "2026-12-08T00:30:00.000Z", "multipart-row-1"),
)
assert second_claim.rowcount == 0, second_claim.rowcount
claimed_state = db.execute(
    "SELECT completion_state, completion_token FROM media_multipart_uploads WHERE id='multipart-row-1'"
).fetchone()
assert tuple(claimed_state) == ("claimed", "completion-lease-one"), tuple(claimed_state)
expect_media_integrity_error(
    "UPDATE media_multipart_uploads SET completion_state='unknown' WHERE id='multipart-row-1'",
    "multipart completion accepted an unsupported state",
)
print("PASS multipart completion lease is exclusive and state constrained")
db.execute(
    """INSERT INTO purchases
       (id, buyer_user_id, product_id, gross_amount_mga, discount_amount_mga,
        provider_fee_mga, net_paid_mga, status, paid_at)
       VALUES ('purchase-1', 'buyer-1', 'product-1', 5000, 0, 0, 5000,
               'paid', '2026-12-05T00:00:00.000Z')"""
)
db.execute(
    """INSERT INTO crypto_payment_attempts
       (id, purchase_id, buyer_user_id, chain_id, token_contract, token_symbol,
        token_decimals, expected_amount_units, expected_amount_display,
        exchange_rate_mga_per_usdt, recipient_address, idempotency_key, status,
        transaction_hash, sender_wallet_address, expires_at)
       VALUES ('attempt-1', 'purchase-1', 'buyer-1', 56,
        '0x55d398326f99059fF775485246999027B3197955', 'BSC-USD', 18,
        '1000000000000000000', '1', 5000,
        '0xbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb', 'checkout-1',
        'paid', '0x' || printf('%064d', 1),
        '0xaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa', '2026-12-05T01:00:00.000Z')"""
)
db.execute(
    """INSERT INTO wallet_accounts (id, user_id, currency, status)
       VALUES ('seller-wallet', 'seller-1', 'MGA', 'active')"""
)
db.execute(
    """INSERT INTO commission_ledger
       (id, purchase_id, beneficiary_user_id, beneficiary_role, amount_mga, status)
       VALUES ('commission-1', 'purchase-1', 'seller-1', 'seller', 5000, 'available')"""
)

# Original commission settlement: debit the existing frozen clearing wallet,
# credit the member wallet, then post the transaction.
db.execute(
    """INSERT INTO wallet_transactions
       (id, idempotency_key, currency, transaction_type, status, reference_type, reference_id)
       VALUES ('wallet-tx-1', 'purchase-commission:purchase-1:seller:seller-1',
               'MGA', 'purchase_commission', 'pending', 'purchase', 'purchase-1')"""
)
db.execute(
    """INSERT INTO wallet_ledger_entries
       (id, transaction_id, account_id, direction, amount_minor, currency)
       VALUES ('entry-1', 'wallet-tx-1', ?, 'debit', 5000, 'MGA')""",
    (CLEARING_ACCOUNT_ID,),
)
db.execute(
    """INSERT INTO wallet_ledger_entries
       (id, transaction_id, account_id, direction, amount_minor, currency)
       VALUES ('entry-2', 'wallet-tx-1', 'seller-wallet', 'credit', 5000, 'MGA')"""
)
db.execute(
    "UPDATE wallet_transactions SET status='posted', posted_at=CURRENT_TIMESTAMP WHERE id='wallet-tx-1'"
)
print("PASS original commission double-entry settlement")

# A refund must have a unique immutable audit record before the purchase or
# commission status can transition to reversed.
db.execute(
    """INSERT INTO purchase_reversals
       (id, purchase_id, kind, external_reference, transaction_hash, reason, actor_user_id)
       VALUES ('reversal-1', 'purchase-1', 'refund', 'REFUND-TEST-0001',
               '0x' || printf('%064d', 2), 'Validated full refund', 'admin-1')"""
)
db.execute("UPDATE purchases SET status='refunded' WHERE id='purchase-1'")
db.execute("UPDATE commission_ledger SET status='reversed' WHERE id='commission-1'")
db.execute(
    """INSERT INTO commission_ledger
       (id, purchase_id, beneficiary_user_id, beneficiary_role, amount_mga, status, reversal_of)
       VALUES ('commission-reversal-1', 'purchase-1', 'seller-1', 'seller',
               5000, 'reversed', 'commission-1')"""
)

# Refund posting debits the beneficiary and credits the same frozen clearing
# wallet. The PR #2 no-overdraft trigger must still apply to the active wallet.
db.execute(
    """INSERT INTO wallet_transactions
       (id, idempotency_key, currency, transaction_type, status, reference_type, reference_id)
       VALUES ('wallet-tx-2', 'commission-reversal:commission-1',
               'MGA', 'commission_reversal', 'pending',
               'commission_reversal', 'commission-reversal-1')"""
)
db.execute(
    """INSERT INTO wallet_ledger_entries
       (id, transaction_id, account_id, direction, amount_minor, currency)
       VALUES ('entry-3', 'wallet-tx-2', 'seller-wallet', 'debit', 5000, 'MGA')"""
)
db.execute(
    """INSERT INTO wallet_ledger_entries
       (id, transaction_id, account_id, direction, amount_minor, currency)
       VALUES ('entry-4', 'wallet-tx-2', ?, 'credit', 5000, 'MGA')""",
    (CLEARING_ACCOUNT_ID,),
)
db.execute(
    "UPDATE wallet_transactions SET status='posted', posted_at=CURRENT_TIMESTAMP WHERE id='wallet-tx-2'"
)
print("PASS refund reversal double-entry settlement")

balances = {
    row["user_id"]: int(row["balance"])
    for row in db.execute(
        """SELECT a.user_id,
                  COALESCE(SUM(CASE WHEN e.direction='credit'
                                    THEN e.amount_minor ELSE -e.amount_minor END), 0) AS balance
           FROM wallet_accounts a
           LEFT JOIN wallet_ledger_entries e ON e.account_id=a.id
           LEFT JOIN wallet_transactions t ON t.id=e.transaction_id AND t.status='posted'
           GROUP BY a.user_id"""
    )
}
assert balances["seller-1"] == 0, balances
assert balances[CLEARING_USER_ID] == 0, balances
assert sum(balances.values()) == 0, balances
print("PASS member and clearing wallet balances return to zero")

# A financial reversal row cannot be altered or removed after posting.
for statement in (
    "UPDATE purchase_reversals SET reason='changed' WHERE id='reversal-1'",
    "DELETE FROM purchase_reversals WHERE id='reversal-1'",
):
    try:
        db.execute(statement)
    except sqlite3.IntegrityError:
        pass
    else:
        raise AssertionError("purchase reversal audit record was mutable")
print("PASS purchase reversal audit record is immutable")

# A paid purchase cannot be refunded without a matching purchase_reversals row.
db.execute(
    """INSERT INTO purchases
       (id, buyer_user_id, product_id, gross_amount_mga, discount_amount_mga,
        provider_fee_mga, net_paid_mga, status, paid_at)
       VALUES ('purchase-2', 'buyer-1', 'product-1', 5000, 0, 0, 5000,
               'paid', '2026-12-05T00:00:00.000Z')"""
)
try:
    db.execute("UPDATE purchases SET status='refunded' WHERE id='purchase-2'")
except sqlite3.IntegrityError:
    pass
else:
    raise AssertionError("purchase status changed without an immutable reversal record")
print("PASS purchase status cannot change without reversal audit record")

assert db.execute("PRAGMA foreign_key_check").fetchall() == []
print("PASS final foreign-key check")
print("PASS purchase-reversal schema and financial invariants")
