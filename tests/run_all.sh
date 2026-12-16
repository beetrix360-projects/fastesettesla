#!/usr/bin/env bash
# Run EVERYTHING: unit tests -> seed test DB -> production build -> start server -> API/security/SEO/perf tests -> stop server.
#
#   export DATABASE_URI="mongodb://127.0.0.1:27017/ft-test"     # MUST be a throwaway database; "test" must be a separate word in the name
#   bash tests/run_all.sh            # unit + api
#   bash tests/run_all.sh unit       # only unit tests (no database needed)
#   bash tests/run_all.sh api        # only the API tests
#   bash tests/run_all.sh api seo    # only API modules whose file name contains "seo"
#
# Optional env:  PORT=3100  SKIP_BUILD=1 (reuse the last .next build)  SKIP_SEED=1  KEEP_SERVER=1
set -u
cd "$(dirname "$0")/.."

MODE="${1:-all}"
FILTER="${2:-}"
PORT="${PORT:-3100}"
LOG="${TMPDIR:-/tmp}/ft-test-server.log"
STATUS=0

say() { printf '\n\033[1m==> %s\033[0m\n' "$*"; }

# ---------------------------------------------------------------- unit tests
if [[ "$MODE" == "all" || "$MODE" == "unit" ]]; then
  say "Unit tests (vitest)"
  npx vitest run || STATUS=1
fi
[[ "$MODE" == "unit" ]] && exit $STATUS

# ---------------------------------------------------------------- safety guard
if [[ -z "${DATABASE_URI:-}" ]]; then
  echo "DATABASE_URI is not set. Export a THROWAWAY database, e.g.:"
  echo '  export DATABASE_URI="mongodb://127.0.0.1:27017/ft-test"'
  exit 2
fi
GUARD="$(python3 tests/db_guard.py)" || exit 2
eval "$GUARD"
DB_NAME="$MONGO_DB"
export PAYLOAD_SECRET="${PAYLOAD_SECRET:-test-secret}"
export BASE="http://127.0.0.1:${PORT}"
python3 -c "import pymongo" 2>/dev/null || { echo "pymongo missing: run  pip install pymongo"; exit 2; }

# ---------------------------------------------------------------- seed, build, serve
if [[ -z "${SKIP_SEED:-}" ]]; then say "Seeding test database '$DB_NAME'"; npm run seed || exit 1; fi
if [[ -z "${SKIP_BUILD:-}" ]]; then say "Production build"; npx next build || exit 1; fi

say "Starting the app on port $PORT (log: $LOG)"
npx next start -p "$PORT" >"$LOG" 2>&1 &
SERVER_PID=$!
cleanup() { [[ -z "${KEEP_SERVER:-}" ]] && kill "$SERVER_PID" 2>/dev/null; }
trap cleanup EXIT
for i in $(seq 1 60); do
  curl -s -o /dev/null "$BASE/" && break
  sleep 1
  [[ $i == 60 ]] && { echo "server did not start; see $LOG"; exit 1; }
done

# ---------------------------------------------------------------- API tests
say "API / security / SEO / performance tests"
python3 tests/api/run_all.py $FILTER || STATUS=1

say "Done"
[[ $STATUS == 0 ]] && echo "ALL GREEN" || echo "Some checks FAILED - read the FAIL lines above (each says what is wrong and where to look)."
exit $STATUS
