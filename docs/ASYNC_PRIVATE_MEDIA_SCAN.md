# Asynchronous private-media scanning

## Current state

The application now has a fail-closed asynchronous scan-job API and an HMAC-authenticated callback contract. This is scaffolding only: the `MEDIA_SCAN_DISPATCH` service binding and `MEDIA_SCAN_CALLBACK_SECRET` are not configured, migration `0013_async_media_scan_jobs.sql` has not been applied to the remote Preview D1 database, and no real B2 object has been scanned through this workflow.

When the dispatch binding is absent, the admin scan-job endpoint returns HTTP 503 before reading or transmitting the private object. Pending/rejected files remain private and cannot be published without a complete clean attestation and separate admin approval.

## Required trusted scanner service

A future private scanner service must:

1. Accept only the internal service-binding request; validate the job, object key, size, MIME type, nonce, lease and expiry.
2. Fetch only the exact expected object from the private B2 bucket using a dedicated read-only credential scoped to that bucket. Do not reuse an account/master key.
3. Stream the exact object through ClamAV and calculate SHA-256 and byte count from the same byte stream. Do not trust a browser-supplied digest or metadata-only result.
4. Enforce the supported 2 GiB maximum and explicit time/memory limits. A timeout, incomplete stream, stale signatures, scanner error or exceeded limit must never produce `clean`.
5. Return the result only through `POST /api/internal/media-scan-callback`, signed with HMAC-SHA256 using a secret shared with the Pages Preview environment. The callback validates the one-time nonce, lease digest, exact object identity, exact byte count, expiry and full-scan flags.
6. Retain no user file after scanning; publish no artifact or copy. The admin's approval remains a separate decision after the attestation is recorded.

## Preview-only configuration still required

- `MEDIA_SCAN_DISPATCH`: internal Cloudflare Service Binding to the trusted scanner service.
- `MEDIA_SCAN_CALLBACK_SECRET`: encrypted Preview secret, minimum 32 characters, shared with the scanner callback signer.
- `B2_KEY_ID` and `B2_APPLICATION_KEY`: a dedicated least-privilege read-only B2 key, scoped to the private bucket and scanner service only.
- Apply migration `0013_async_media_scan_jobs.sql` to Preview D1 only after the scanner service contract and configuration are ready.

Do not configure any of these in Production during development. Do not send private media to GitHub-hosted runners, public malware scanners or third-party services. The GitHub EICAR self-test, if used separately, tests only the runner's ClamAV installation and is not evidence that a B2 object was scanned.
