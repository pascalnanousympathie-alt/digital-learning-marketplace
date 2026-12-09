#!/usr/bin/env bash
set -Eeuo pipefail
command -v clamscan >/dev/null || { echo "BLOCKED: clamscan is not installed" >&2; exit 2; }
command -v freshclam >/dev/null || { echo "BLOCKED: freshclam is not installed" >&2; exit 2; }
if [[ "$EUID" -eq 0 ]]; then
  freshclam --stdout
else
  sudo freshclam --stdout
fi
workdir="$(mktemp -d)"
trap 'rm -rf "$workdir"' EXIT
python3 scripts/clamav-fixtures.py "$workdir"
scan_args=(--no-summary --infected --alert-exceeds-max --max-filesize=2G --max-scansize=2G --max-files=10000 --max-recursion=17)
clean_output="$workdir/clean-scan.log"
set +e
clamscan "${scan_args[@]}" "$workdir/sample.pdf" "$workdir/sample.mp4" "$workdir/sample.webm" \
  "$workdir/sample.zip" "$workdir/sample.rar" "$workdir/sample.apk" "$workdir/sample.exe" \
  "$workdir/sample.docx" "$workdir/sample.odt" "$workdir/sample.wav" "$workdir/sample.mp3" \
  "$workdir/sample.png" "$workdir/sample.jpg" "$workdir/unknown.bin" >"$clean_output" 2>&1
clean_rc=$?
set -e
cat "$clean_output"
if [[ "$clean_rc" -ne 0 ]]; then
  echo "FAIL: ClamAV did not return clean for harmless synthetic fixtures (exit $clean_rc)." >&2
  exit 1
fi
eicar_output="$workdir/eicar-scan.log"
set +e
clamscan "${scan_args[@]}" "$workdir/eicar.com" >"$eicar_output" 2>&1
eicar_rc=$?
set -e
cat "$eicar_output"
if [[ "$eicar_rc" -ne 1 ]] || ! grep -Eqi 'Eicar-(Test-)?Signature' "$eicar_output"; then
  echo "FAIL: ClamAV did not detect the EICAR test signature (exit $eicar_rc)." >&2
  exit 1
fi
echo "PASS: harmless multi-format fixtures clean; EICAR test signature detected."
