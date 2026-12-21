#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
ROOT_DIR="$(cd "$SCRIPT_DIR/../.." && pwd)"
APP_SRC="$SCRIPT_DIR/LifeOS.app"
USER_APPS="$HOME/Applications"
LAUNCH_DIR="$HOME/Library/LaunchAgents"
PLIST="$LAUNCH_DIR/com.lifeos.server.plist"

if [ ! -d "$APP_SRC" ]; then
  echo "Building LifeOS.app first..."
  "$SCRIPT_DIR/build-macos-app.sh"
fi

mkdir -p "$USER_APPS" "$LAUNCH_DIR"
rm -rf "$USER_APPS/LifeOS.app"
cp -R "$APP_SRC" "$USER_APPS/LifeOS.app"
echo "Installed app to: $USER_APPS/LifeOS.app"

cat > "$PLIST" <<EOF
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>Label</key>
  <string>com.lifeos.server</string>
  <key>ProgramArguments</key>
  <array>
    <string>/usr/bin/python3</string>
    <string>$ROOT_DIR/server.py</string>
  </array>
  <key>EnvironmentVariables</key>
  <dict>
    <key>LIFEOS_HOST</key>
    <string>0.0.0.0</string>
    <key>LIFEOS_PORT</key>
    <string>8787</string>
    <key>LIFEOS_DATA_DIR</key>
    <string>$ROOT_DIR/data</string>
  </dict>
  <key>RunAtLoad</key>
  <true/>
  <key>KeepAlive</key>
  <true/>
  <key>StandardOutPath</key>
  <string>/tmp/lifeos-server.out.log</string>
  <key>StandardErrorPath</key>
  <string>/tmp/lifeos-server.err.log</string>
</dict>
</plist>
EOF

launchctl unload "$PLIST" >/dev/null 2>&1 || true
launchctl load "$PLIST"

echo ""
echo "LifeOS is now installed for everyday macOS + iPhone/Android Wi-Fi use!"
echo "  • Open via Spotlight: LifeOS (~/Applications/LifeOS.app)"
echo "  • Background auto-start enabled on login (port 8787 on Wi-Fi + localhost)"
echo "  • Open Setting -> Use LifeOS Everyday on All 5 Systems to scan QR on iPhone/Android"
