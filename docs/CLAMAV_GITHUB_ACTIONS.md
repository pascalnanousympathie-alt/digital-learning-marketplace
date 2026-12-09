# ClamAV on GitHub Actions — implementation notes

## Current scope

The Linux CI job includes a dedicated ClamAV fixture job. It installs ClamAV on an ephemeral GitHub-hosted Ubuntu runner, refreshes signatures, creates harmless synthetic fixtures (PDF, MP4, WebM, ZIP, RAR header, APK, EXE header, DOCX, ODT, WAV, MP3, PNG, JPEG and unknown binary), and checks the EICAR test signature.

The fixture job never reads B2, never receives seller uploads, and does not publish fixture files as artifacts. Temporary files are removed by a shell trap.

## Security behavior required for the production scanner

- A ClamAV exit code of 0 is necessary but not sufficient for publication: complete byte count, SHA-256, current signature database, job identity, nonce/lease and HMAC callback must also validate.
- An infected result, scanner error, timeout, unsupported/encrypted archive, or exceeded scan limit must remain private and quarantined.
- Never upload private files to GitHub Actions artifacts, logs, caches, or repository contents.
- The production scanner requires a dedicated Backblaze B2 key restricted to listing/reading only the private marketplace bucket. Do not reuse the application's B2 key.
- The current 2 GiB application scan ceiling is a hard bound, not a promise that every archive can be safely unpacked. ClamAV archive recursion, file-count, scan-size and file-size limits must remain bounded.
- The existing Cloudflare MEDIA_SCAN_DISPATCH service binding is not configured. GitHub Actions fixture validation does not itself connect the private scan-job API to a GitHub-hosted runner.
- Do not claim production scanning is active until the authenticated dispatch/claim path, B2 read-only credentials, callback HMAC, cleanup and end-to-end tests have all been verified.

## Manual test

Run bash scripts/run-clamav-fixtures.sh on an Ubuntu host with clamav, clamav-freshclam, python3, and a working signature-database update connection.
