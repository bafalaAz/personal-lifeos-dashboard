#!/usr/bin/env bash
set -euo pipefail
SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
ROOT_DIR="$(cd "$SCRIPT_DIR/../.." && pwd)"
chmod +x "$SCRIPT_DIR/lifeos-launcher.sh"

APP_DIR="$HOME/.local/share/applications"
ICON_DIR="$HOME/.local/share/icons/hicolor/512x512/apps"
SYSTEMD_DIR="$HOME/.config/systemd/user"
mkdir -p "$APP_DIR" "$ICON_DIR" "$SYSTEMD_DIR"

cp "$SCRIPT_DIR/lifeos.png" "$ICON_DIR/lifeos.png"

cat > "$APP_DIR/lifeos.desktop" <<DESKTOP
[Desktop Entry]
Version=1.0
Type=Application
Name=LifeOS
Comment=Personal Admin & Wealth Dashboard
Exec=$SCRIPT_DIR/lifeos-launcher.sh
Icon=lifeos
Terminal=false
Categories=Office;Finance;Utility;
StartupWMClass=LifeOS
DESKTOP

chmod +x "$APP_DIR/lifeos.desktop"
command -v update-desktop-database >/dev/null 2>&1 && update-desktop-database "$APP_DIR" || true

# Install systemd user service for automatic everyday startup on login
cat > "$SYSTEMD_DIR/lifeos.service" <<SERVICE
[Unit]
Description=LifeOS Personal Dashboard Server
After=network.target

[Service]
Type=simple
WorkingDirectory=$ROOT_DIR
Environment=LIFEOS_HOST=0.0.0.0
Environment=LIFEOS_PORT=8787
ExecStart=/usr/bin/python3 $ROOT_DIR/server.py
Restart=on-failure
RestartSec=3

[Install]
WantedBy=default.target
SERVICE

if command -v systemctl >/dev/null 2>&1; then
  systemctl --user daemon-reload >/dev/null 2>&1 || true
  systemctl --user enable --now lifeos.service >/dev/null 2>&1 || true
fi

echo "LifeOS installed for everyday Linux use!"
echo "  • Launch from your Applications menu: LifeOS"
echo "  • Background auto-start service configured (~/.config/systemd/user/lifeos.service)"
