#!/usr/bin/env bash
# Seed + import scripts: are they safe to run twice? Do they create duplicates, wipe data, or crash on re-run?
# Throwaway DB only (name must contain "test"). Uses pymongo.
set -u
cd "$(dirname "$0")/../.."
: "${DATABASE_URI:?export a THROWAWAY DATABASE_URI (name contains test)}"
eval "$(python3 tests/db_guard.py)" || exit 2
SEED_CMD="${SEED_CMD:-npm run seed}"
IMPORT_CMD="${IMPORT_CMD:-}"   # e.g. IMPORT_CMD="npm run import"  (set it if you have an import script)
snap() { python3 - <<PY
import os, json
from pymongo import MongoClient
db = MongoClient(os.environ["MONGO_URI"])[os.environ["MONGO_DB"]]
out = {c: db[c].count_documents({}) for c in sorted(db.list_collection_names()) if not c.startswith("system.")}
dups = {}
for coll, field in (("posts","slug"),("categories","slug"),("users","email")):
    if coll in out:
        d = list(db[coll].aggregate([{"\$group":{"_id":"\$"+field,"n":{"\$sum":1}}},{"\$match":{"n":{"\$gt":1}}}]))
        if d: dups[coll+"."+field] = len(d)
print(json.dumps({"counts": out, "duplicates": dups}, sort_keys=True))
PY
}
run() { echo "--> $1"; bash -c "$1" >/tmp/ft-ops.log 2>&1; rc=$?; tail -n 3 /tmp/ft-ops.log; return $rc; }
fail=0
echo "== run 1";  run "$SEED_CMD" || { echo "FAIL seed exit code"; fail=1; }; A=$(snap); echo "$A"
[[ -n "$IMPORT_CMD" ]] && { run "$IMPORT_CMD" || { echo "FAIL import exit code"; fail=1; }; A=$(snap); echo "$A"; }
echo "== add a marker post + change the admin password, then re-run (does re-seeding destroy real data?)"
python3 - <<'PY'
import os, datetime
from pymongo import MongoClient
db = MongoClient(os.environ["MONGO_URI"])[os.environ["MONGO_DB"]]
db.posts.insert_one({"title":"MARKER-KEEP-ME","slug":"marker-keep-me","_status":"published","createdAt":datetime.datetime.utcnow(),"updatedAt":datetime.datetime.utcnow()})
PY
run "$SEED_CMD" || { echo "FAIL seed 2nd run exit code"; fail=1; }
[[ -n "$IMPORT_CMD" ]] && { run "$IMPORT_CMD" || { echo "FAIL import 2nd run"; fail=1; }; }
B=$(snap); echo "$B"
python3 - "$A" "$B" <<'PY' || fail=1
import sys, json, os
from pymongo import MongoClient
a, b = json.loads(sys.argv[1]), json.loads(sys.argv[2])
ok = True
if b["duplicates"]: print("FAIL duplicates after re-run:", b["duplicates"]); ok = False
for c, n in a["counts"].items():
    m = b["counts"].get(c, 0) - n
    if c == "posts": m -= 1  # marker
    if m > 0 and c not in ("payload-preferences","payload-migrations","payload-locked-documents","_versions"):
        print(f"WARN {c}: +{m} documents on 2nd run (not idempotent?)")
db = MongoClient(os.environ["MONGO_URI"])[os.environ["MONGO_DB"]]
if not db.posts.find_one({"slug": "marker-keep-me"}): print("FAIL re-seed deleted existing posts"); ok = False
print("seed idempotency:", "OK" if ok else "PROBLEMS")
sys.exit(0 if ok else 1)
PY
echo "== seeded login still the documented default? (should be CHANGED before production)"
python3 - <<'PY'
import os
from pymongo import MongoClient
db = MongoClient(os.environ["MONGO_URI"])[os.environ["MONGO_DB"]]
print("users:", [(u.get("email"), u.get("role") or u.get("roles")) for u in db.users.find({}, {"email":1,"role":1,"roles":1}).limit(5)])
PY
echo "== cleanup marker"; python3 -c "
import os; from pymongo import MongoClient
MongoClient(os.environ['MONGO_URI'])[os.environ['MONGO_DB']].posts.delete_many({'slug':'marker-keep-me'})"
exit $fail
