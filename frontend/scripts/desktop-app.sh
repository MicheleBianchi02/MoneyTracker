#!/usr/bin/env bash
# Runs the desktop app as the user gets it, on port 4174 and on its own throwaway
# database in frontend/.dev/desktop. Build the UI first: npm run build -w desktop
set -euo pipefail
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
DEV="$ROOT/frontend/.dev/desktop"
export XDG_DATA_HOME="$DEV/data" XDG_CONFIG_HOME="$DEV/config" XDG_STATE_HOME="$DEV/state"
export PYTHONPATH="$ROOT/src"
cd "$ROOT"
exec .venv/bin/python -m moneytracker.desktop --no-browser --port 4174
