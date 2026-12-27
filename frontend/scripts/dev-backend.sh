#!/usr/bin/env bash
# Runs the backend on a throwaway database in frontend/.dev, port 8000.
# To start from scratch, stop it and delete frontend/.dev.
set -euo pipefail
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
DEV="$ROOT/frontend/.dev"
CONFIG="$DEV/config/MoneyTracker/server_settings.json"

mkdir -p "$DEV/data" "$DEV/state" "$(dirname "$CONFIG")"
if [ ! -f "$CONFIG" ]; then
  echo "{\"host\": \"127.0.0.1\", \"port\": \"${MT_PORT:-8000}\", \"log_level\": \"INFO\", \"tui_mode\": null, \"secret_key\": null}" > "$CONFIG"
fi

export XDG_DATA_HOME="$DEV/data" XDG_CONFIG_HOME="$DEV/config" XDG_STATE_HOME="$DEV/state"
export PYTHONPATH="$ROOT/src"
cd "$ROOT"
exec .venv/bin/python -m moneytracker.api.main
