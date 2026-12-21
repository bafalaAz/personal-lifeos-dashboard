#!/usr/bin/env bash
set -euo pipefail
SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
ROOT_DIR="$(cd "$SCRIPT_DIR/../.." && pwd)"
APP_DIR="$SCRIPT_DIR/LifeOS.app"

rm -rf "$APP_DIR"
mkdir -p "$APP_DIR/Contents/MacOS" "$APP_DIR/Contents/Resources/app"

# Copy standalone backend + web assets into bundle so LifeOS.app works even when dragged to /Applications
cp "$ROOT_DIR/server.py" "$ROOT_DIR/db.py" "$ROOT_DIR/auth.py" "$APP_DIR/Contents/Resources/app/"
cp -R "$ROOT_DIR/public" "$APP_DIR/Contents/Resources/app/public"
cp "$SCRIPT_DIR/LifeOS.icns" "$APP_DIR/Contents/Resources/LifeOS.icns"

cat > "$APP_DIR/Contents/Info.plist" <<'PLIST'
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>CFBundleDevelopmentRegion</key>
  <string>en</string>
  <key>CFBundleDisplayName</key>
  <string>LifeOS</string>
  <key>CFBundleExecutable</key>
  <string>LifeOS</string>
  <key>CFBundleIconFile</key>
  <string>LifeOS</string>
  <key>CFBundleIdentifier</key>
  <string>com.lifeos.personal</string>
  <key>CFBundleInfoDictionaryVersion</key>
  <string>6.0</string>
  <key>CFBundleName</key>
  <string>LifeOS</string>
  <key>CFBundlePackageType</key>
  <string>APPL</string>
  <key>CFBundleShortVersionString</key>
  <string>1.0.0</string>
  <key>CFBundleVersion</key>
  <string>1</string>
  <key>LSMinimumSystemVersion</key>
  <string>12.0</string>
  <key>NSHighResolutionCapable</key>
  <true/>
  <key>NSAppTransportSecurity</key>
  <dict>
    <key>NSAllowsLocalNetworking</key>
    <true/>
  </dict>
</dict>
</plist>
PLIST

swiftc -O "$SCRIPT_DIR/LifeOSApp.swift" \
  -o "$APP_DIR/Contents/MacOS/LifeOS" \
  -framework Cocoa \
  -framework WebKit

echo "Built standalone macOS app bundle: $APP_DIR"
