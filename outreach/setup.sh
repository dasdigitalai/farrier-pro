#!/usr/bin/env bash
# Sets up Sellbird once and gives FarriTech and DoorStax a workspace each.
# Safe to re-run. Needs Python 3.11+ and git.
#
#   ./setup.sh                       install / update
#   SELLBIRD_REF=v0.5.0 ./setup.sh   pin upstream to a tag or commit
#
# Day-to-day use goes through ./sb:   ./sb farritech status
set -euo pipefail
cd "$(dirname "$0")"

REPO="${SELLBIRD_REPO:-https://github.com/ethanplusai/sellbird.git}"
REF="${SELLBIRD_REF:-main}"
PY="${PYTHON:-}"
if [ -z "$PY" ]; then
  for c in python3.13 python3.12 python3.11 python3; do
    if command -v "$c" >/dev/null 2>&1 && "$c" -c 'import sys; sys.exit(sys.version_info < (3, 11))'; then PY="$c"; break; fi
  done
fi
[ -n "$PY" ] || { echo "Need Python 3.11 or newer (macOS ships 3.9: brew install python@3.13)." >&2; exit 1; }

if [ -d .upstream/.git ]; then
  git -C .upstream fetch --tags --quiet origin
else
  git clone --quiet "$REPO" .upstream
fi
git -C .upstream checkout --quiet "$REF"
[ "$REF" = main ] && git -C .upstream pull --ff-only --quiet || true

[ -d .venv ] || "$PY" -m venv .venv
.venv/bin/pip install --quiet --upgrade pip
.venv/bin/pip install --quiet -e .upstream

for ws in farritech doorstax; do
  mkdir -p "$ws/data" "$ws/skills" "$ws/prompts"
  # Stock prompts and skills from upstream. Never overwrite our own files.
  for f in .upstream/prompts/* .upstream/skills/*.md; do
    d="$ws/prompts"; case "$f" in */skills/*) d="$ws/skills";; esac
    [ -e "$d/$(basename "$f")" ] || cp "$f" "$d/"
  done
  [ -f "$ws/.env" ] || cp "$ws/.env.example" "$ws/.env"
  chmod 600 "$ws/.env"
done

chmod +x sb
echo
echo "Sellbird $(git -C .upstream describe --tags --always) installed. Next: see README.md, step 2."
