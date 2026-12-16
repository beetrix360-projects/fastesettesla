#!/usr/bin/env bash
# MANUAL_TESTS E: "Stop MongoDB: site still renders, dashboard shows an error rather than a blank page."
# Local throwaway only. Assumes the app is already running (bash tests/run_all.sh with KEEP_SERVER=1) and Mongo is a Docker container.
#   MONGO_CONTAINER=ft-mongo BASE=http://127.0.0.1:3100 bash tests/ops/db-down.sh
set -u
BASE="${BASE:-http://127.0.0.1:3100}"; C="${MONGO_CONTAINER:-ft-mongo}"
case "$BASE" in http://127.0.0.1*|http://localhost*) ;; *) echo "local only"; exit 2;; esac
code() { curl -s -o /tmp/dbdown.body -w '%{http_code}' -m 20 "$BASE$1"; }
row() { printf '%-34s %-6s %s\n' "$1" "$2" "$3"; }
fail=0
check() { # path, acceptable-regex, description
  local c; c=$(code "$1"); local size; size=$(wc -c </tmp/dbdown.body)
  if [[ "$c" =~ $2 && "$size" -gt 200 ]]; then row "$1" "$c" "OK  ($size bytes)"; else row "$1" "$c" "FAIL ($3; $size bytes)"; fail=1; fi
}
echo "== baseline"; check / '^200$' "home should render"
echo "== stopping $C"; docker stop "$C" >/dev/null || { echo "could not stop $C"; exit 2; }
trap 'docker start "$C" >/dev/null; echo restarted $C' EXIT
sleep 3
echo "== MongoDB DOWN"
check /                         '^200$'      "public home must still render (demo content)"
check /category/model-y         '^(200|404)$' "category must not 500"
check /dashboard                '^(200|30[0-9]|401|403)$' "dashboard must show an error/login, not 500 blank"
check /admin                    '^(200|30[0-9]|401|403|503)$' "admin"
c=$(code /api/posts); row /api/posts "$c" "$([[ $c =~ ^(5|4) ]] && echo 'error status (fine)' || echo 'unexpected success')"
grep -qiE 'stack|at .*\.js|mongo(ose)?Error|ECONNREFUSED|mongodb://' /tmp/dbdown.body && { echo "FAIL: error body leaks internals"; fail=1; }
echo "== slow DB timeout: how long does a failing request hang?"
s=$(date +%s); code / >/dev/null; echo "home took $(( $(date +%s)-s ))s while DB is down (Vercel kills functions at 10-60s)"
echo "== restart and confirm recovery"
docker start "$C" >/dev/null; trap - EXIT; sleep 6
c=$(code /api/posts); [[ "$c" == 200 ]] && row /api/posts 200 "OK recovered without restarting the app" || { row /api/posts "$c" "FAIL app did not reconnect"; fail=1; }
exit $fail
