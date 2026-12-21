# Running LifeOS Across All 5 Platforms

LifeOS is engineered with a **hybrid architecture**: it runs completely locally with SQLite on your computer AND syncs seamlessly to your phone (iOS & Android) over your home Wi-Fi or via Docker in the cloud.

---

## 1. macOS (Native Compiled App — Ready Now)
A standalone native macOS desktop app (`WKWebView` + embedded Python SQLite server + Apple `.icns` icon) is already compiled here:
- **Open directly:** Double-click `desktop/macos/LifeOS.app` (or drag it into `/Applications`).
- **Rebuild anytime after edits:**
  ```bash
  ./desktop/macos/build-macos-app.sh
  ```

## 2. Windows (Native Desktop App Window)
- **Quick launch (zero console window):** Double-click `desktop/windows/LifeOS-Silent.vbs` (or `LifeOS.bat`). It automatically starts the local Python 3 + SQLite server and opens LifeOS in a standalone Microsoft Edge/Chrome app window.
- **Install Start Menu & Desktop shortcut with custom `.ico` icon:** Right-click `desktop/windows/install-windows-shortcut.ps1` → **Run with PowerShell**.
- **Full `.exe` installer:** Run `npm install && npm run build:win` inside `desktop/electron/`, or trigger `.github/workflows/build-all-platforms.yml`.

## 3. Linux (Native Desktop App + Launcher Entry)
- **Install into GNOME / KDE Applications menu:**
  ```bash
  chmod +x desktop/linux/install-linux.sh
  ./desktop/linux/install-linux.sh
  ```
- **Run directly:** `./desktop/linux/lifeos-launcher.sh`
- **Full `.AppImage` / `.deb`:** Run `npm install && npm run build:linux` inside `desktop/electron/`.

## 4. Android (Instant PWA + Native `.apk` Build)
### Option A — Install Instantly Today (No Play Store Needed)
1. Start LifeOS on LAN mode on your computer (`LIFEOS_HOST=0.0.0.0 python3 server.py`) OR host it with Docker (`docker compose up -d`).
2. Open the URL shown under **Setting → Connect Phone & Other Devices** in **Chrome on Android**.
3. Tap Chrome menu (`⋮`) → **Install app** (gets the custom gold LifeOS icon, full-screen standalone window, and mobile bottom navigation bar!).

### Option B — Build Native Android `.apk` (Capacitor)
On any machine with Node 20 + Android Studio (or automatically via GitHub Actions `.github/workflows/build-all-platforms.yml`):
```bash
cd mobile
npm install
npm run android:add
npx cap open android
```
Inside the native Android app, tap **"Connecting from mobile app / another device?"** on the login screen and enter your LAN or HTTPS server URL once — it will sign in with Bearer tokens and sync live!

## 5. iOS / iPhone & iPad (Instant Home Screen App + Native Xcode Project)
### Option A — Install Instantly Today (iOS Safari PWA)
1. Open your LAN (`http://<your-mac-ip>:8787`) or HTTPS cloud URL in **Safari on iPhone/iPad**.
2. Tap the **Share** button → **Add to Home Screen**.
3. Launch **LifeOS** from your Home Screen — it opens full-screen without Safari toolbars, with safe-area notch padding and the floating dark-glass mobile bottom tab bar.

### Option B — Native iOS App (Capacitor + Xcode)
On a Mac with Xcode.app + Node 20:
```bash
cd mobile
npm install
npm run ios:add
npx cap open ios
```
Select your Apple Team under *Signing & Capabilities* and press **Run** onto your iPhone!

---

## Syncing All 5 Devices Anywhere (Cloud Docker Self-Hosting)
To access the **same live database** from Android, iOS, macOS, Windows, and Linux anywhere in the world (not just home Wi-Fi):

```bash
docker compose up -d --build
```
Deploy that `Dockerfile` to Railway, Render, Fly.io, or any VPS behind HTTPS (e.g., Caddy / Nginx / Cloudflare Tunnel) — cookies automatically switch to `Secure` mode behind HTTPS, and all 5 devices stay synced in real time!
