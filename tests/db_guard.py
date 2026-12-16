"""Safety guard used by tests/run_all.sh (kept in Python so it works with macOS's old bash 3.2).

Reads DATABASE_URI. Refuses (exit 2) unless the database name has "test" as a separate word
(ft-test, ft_test, test) AND differs from the database named in ./.env.
On success prints shell `export` lines for MONGO_URI / MONGO_DB.
"""
import os
import re
import sys

uri = os.environ.get("DATABASE_URI", "")
m = re.match(r"^(mongodb(?:\+srv)?://[^/]+)/([^/?]*)(\?.*)?$", uri)
if not m:
    sys.stderr.write("DATABASE_URI must look like mongodb://host:27017/ft-test (a database name is required).\n")
    sys.exit(2)
host, name, query = m.group(1), m.group(2), m.group(3) or ""

# "test" must be a whole word: the plain letters t-e-s-t also appear inside "fastest-tesla".
if not re.search(r"(^|[-_.])test($|[-_.])", name):
    sys.stderr.write(
        f"REFUSING TO RUN: the database name in DATABASE_URI is '{name}'.\n"
        "It must contain 'test' as a separate word, for example ft-test or ft_test,\n"
        "because these tests create users/posts and lock accounts. Never point them at real data.\n")
    sys.exit(2)

try:
    env_text = open(".env", encoding="utf-8").read()
    e = re.search(r"^\s*DATABASE_URI\s*=\s*[\"']?mongodb(?:\+srv)?://[^/\s]+/([^/?\"'\s]*)", env_text, re.M)
    if e and e.group(1) == name:
        sys.stderr.write(f"REFUSING TO RUN: '{name}' is the same database your .env uses. Choose a different, throwaway name.\n")
        sys.exit(2)
except OSError:
    pass

print(f'export MONGO_URI="{host}/{query}"')
print(f'export MONGO_DB="{name}"')
print(f'echo "Using throwaway database: {name}"')
