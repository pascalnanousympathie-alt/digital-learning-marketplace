// Keep upload admission and full-file antivirus scanning on one byte ceiling.
// Files above this bound must not enter private storage because no complete
// scanner attestation can be issued for them.
export const MAX_SCANNABLE_MEDIA_BYTES = 2 * 1024 * 1024 * 1024;
