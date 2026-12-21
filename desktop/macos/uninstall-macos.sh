#!/usr/bin/env bash
set -euo pipefail
PLIST="$HOME/Library/LaunchAgents/com.lifeos.server.plist"
if [ -f "$PLIST" ]; then
  launchctl unload "$PLIST" >/dev/null 2>&1 || true
  rm -f "$PLIST"
  echo "Removed LifeOS auto-start LaunchAgent."
fi
if [ -d "$HOME/Applications/LifeOS.app" ]; then
  rm -rf "$HOME/Applications/LifeOS.app"
  echo "Removed ~/Applications/LifeOS.app."
fi
echo "Your SQLite data in data/lifeos.db was NOT deleted."
