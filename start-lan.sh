#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
export LIFEOS_HOST=0.0.0.0
export LIFEOS_PORT="${LIFEOS_PORT:-8787}"
echo "Starting LifeOS on LAN mode (0.0.0.0:$LIFEOS_PORT) so iPhone, Android, Windows & Linux devices on your Wi-Fi can connect..."
exec python3 server.py
