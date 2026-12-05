#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
WRANGLER_BIN="${WRANGLER_BIN:-wrangler}"
PORT="${PORT:-8788}"
BASE_URL="http://127.0.0.1:${PORT}"

if [[ "$(uname -s)" != "Linux" ]] || [[ "$(node -p 'process.platform')" == "android" ]]; then
  echo "BLOCKED: Cloudflare Workerd Pages preview requires supported Linux, not Android/Termux." >&2
  exit 2
fi
command -v "$WRANGLER_BIN" >/dev/null 2>&1 || {
  echo "BLOCKED: Wrangler not found. Install Wrangler 4.170.0 or set WRANGLER_BIN." >&2
  exit 2
}
command -v curl >/dev/null 2>&1 || { echo "BLOCKED: curl is required." >&2; exit 2; }

grep -Eq '^[[:space:]]*BSC_CHECKOUT_ENABLED[[:space:]]*=[[:space:]]*"false"[[:space:]]*$' "$ROOT/wrangler.local.toml" || {
  echo "BLOCKED: local BSC checkout flag must remain false." >&2
  exit 2
}

npm --prefix "$ROOT" run build
mkdir -p "$ROOT/.wrangler/local-preview"
STATE="$ROOT/.wrangler/local-preview"
WRAPPER="$(mktemp -d "${TMPDIR:-/tmp}/learning-marketplace-pages.XXXXXX")"
LOG="$(mktemp "${TMPDIR:-/tmp}/learning-marketplace-pages.XXXXXX.log")"
RESPONSE="$(mktemp "${TMPDIR:-/tmp}/learning-marketplace-pages.XXXXXX.response")"
SERVER_PID=""

cleanup() {
  if [[ -n "$SERVER_PID" ]] && kill -0 "$SERVER_PID" 2>/dev/null; then
    kill "$SERVER_PID" 2>/dev/null || true
    wait "$SERVER_PID" 2>/dev/null || true
  fi
  rm -rf "$WRAPPER"
  rm -f "$LOG" "$RESPONSE"
}
trap cleanup EXIT INT TERM

ln -s "$ROOT/dist" "$WRAPPER/dist"
cp -a "$ROOT/functions" "$WRAPPER/functions"
ln -s "$ROOT/migrations" "$WRAPPER/migrations"
cp "$ROOT/wrangler.local.toml" "$WRAPPER/wrangler.toml"

# This route exists only in the temporary wrapper, never in the source tree.
cat > "$WRAPPER/functions/api/runtime-smoke.js" <<'EOF'
export async function onRequest({ env }) {
  const row = await env.DB.prepare("SELECT COUNT(*) AS n FROM products").first();
  const key = "__local_runtime_smoke_" + crypto.randomUUID() + ".txt";
  await env.MEDIA_BUCKET.put(key, "r2-ok");
  const object = await env.MEDIA_BUCKET.get(key);
  const value = object ? await object.text() : null;
  await env.MEDIA_BUCKET.delete(key);
  return Response.json({
    ok: Number.isInteger(row?.n) && value === "r2-ok",
    d1: Number.isInteger(row?.n),
    r2: value === "r2-ok"
  });
}
EOF

cd "$WRAPPER"
"$WRANGLER_BIN" d1 migrations apply DB --local --persist-to "$STATE" --force
"$WRANGLER_BIN" pages dev dist --local --persist-to "$STATE" --ip 127.0.0.1 --port "$PORT" \
  --binding "GOOGLE_CLIENT_ID=test-only.invalid.apps.googleusercontent.com" >"$LOG" 2>&1 &
SERVER_PID=$!

READY=0
for _ in $(seq 1 45); do
  if curl --max-time 2 -fsS "$BASE_URL/api/health" >/dev/null 2>&1; then
    READY=1
    break
  fi
  if ! kill -0 "$SERVER_PID" 2>/dev/null; then
    cat "$LOG" >&2
    echo "FAIL: Wrangler Pages Dev exited during startup." >&2
    exit 1
  fi
  sleep 1
done
if [[ "$READY" != "1" ]]; then
  cat "$LOG" >&2
  echo "FAIL: Pages Functions did not become ready." >&2
  exit 1
fi

expect_status() {
  local method="$1" path="$2" expected="$3" body="${4:-}"
  local actual
  if [[ "$method" == "GET" ]]; then
    actual="$(curl --max-time 15 -sS -o "$RESPONSE" -w '%{http_code}' "$BASE_URL$path")"
  else
    actual="$(curl --max-time 15 -sS -o "$RESPONSE" -w '%{http_code}' -X "$method" \
      -H 'content-type: application/json' --data "$body" "$BASE_URL$path")"
  fi
  if [[ "$actual" != "$expected" ]]; then
    echo "FAIL: $method $path expected HTTP $expected, got $actual" >&2
    cat "$RESPONSE" >&2
    exit 1
  fi
  echo "PASS: $method $path HTTP $actual"
}

expect_status GET / 200
expect_status GET /api/health 200
expect_status GET /api/products 200
expect_status GET /api/runtime-smoke 200
node - "$RESPONSE" <<'NODE'
const fs = require("node:fs");
const value = JSON.parse(fs.readFileSync(process.argv[2], "utf8"));
if (value.ok !== true || value.d1 !== true || value.r2 !== true) process.exit(1);
console.log("PASS: D1 query and R2 put/get/delete round trip");
NODE

expect_status GET /api/me 401
expect_status GET /api/me/purchases 401
expect_status GET /api/me/wallet 401
expect_status GET /api/admin/moderation 401
expect_status GET /api/products/00000000-0000-0000-0000-000000000000/media 401
expect_status GET /api/purchases/00000000-0000-0000-0000-000000000000/media/00000000-0000-0000-0000-000000000000 401
expect_status POST /api/products 401 '{}'
expect_status POST /api/checkout 401 '{}'
expect_status POST /api/crypto/confirm 401 '{}'
expect_status POST /api/admin/purchases/00000000-0000-0000-0000-000000000000/reverse 401 '{}'

echo "PASS: local Pages Functions, D1/R2 bindings, and unauthenticated-access checks."
