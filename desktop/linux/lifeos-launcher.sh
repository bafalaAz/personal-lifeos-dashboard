#!/usr/bin/env bash
set -euo pipefail
SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
ROOT_DIR="$(cd "$SCRIPT_DIR/../.." && pwd)"
URL="http://127.0.0.1:8787"

# Start local Python + SQLite backend on 0.0.0.0 (localhost + Wi-Fi phone access) if not running
if ! curl -fsS "$URL/health" >/dev/null 2>&1; then
  LIFEOS_HOST=0.0.0.0 LIFEOS_PORT=8787 nohup python3 "$ROOT_DIR/server.py" >/tmp/lifeos-server.log 2>&1 &
  for _ in $(seq 1 25); do
    if curl -fsS "$URL/health" >/dev/null 2>&1; then
      break
    fi
    sleep 0.2
  done
fi

for bin in google-chrome chromium chromium-browser microsoft-edge brave-browser; do
  if command -v "$bin" >/dev/null 2>&1; then
    exec "$bin" --app="$URL" --window-size=1420,920
  fi
done

exec xdg-open "$URL"
