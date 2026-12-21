@echo off
setlocal enabledelayedexpansion
set "SCRIPT_DIR=%~dp0"
for %%I in ("%SCRIPT_DIR%..\..") do set "ROOT_DIR=%%~fI"

set "PY_CMD="
where py >nul 2>&1 && set "PY_CMD=py -3"
if not defined PY_CMD (
  where python >nul 2>&1 && set "PY_CMD=python"
)
if not defined PY_CMD (
  echo Python 3 is required to run the local LifeOS database server.
  echo Download Python 3 from https://www.python.org/downloads/windows/
  pause
  exit /b 1
)

rem Start local server on 0.0.0.0:8787 (localhost + Wi-Fi for iPhone/Android) if not already listening
powershell -NoProfile -Command "try { (Invoke-WebRequest -UseBasicParsing -TimeoutSec 1 http://127.0.0.1:8787/health).StatusCode -eq 200 } catch { exit 1 }" >nul 2>&1
if errorlevel 1 (
  set "LIFEOS_HOST=0.0.0.0"
  set "LIFEOS_PORT=8787"
  start "LifeOS Server" /MIN %PY_CMD% "%ROOT_DIR%\server.py"
  timeout /t 2 /nobreak >nul
)

rem Open in standalone native-style app window (Edge or Chrome), fallback to default browser
set "EDGE=%ProgramFiles(x86)%\Microsoft\Edge\Application\msedge.exe"
if not exist "%EDGE%" set "EDGE=%ProgramFiles%\Microsoft\Edge\Application\msedge.exe"
set "CHROME=%ProgramFiles%\Google\Chrome\Application\chrome.exe"

if exist "%EDGE%" (
  start "" "%EDGE%" --app=http://127.0.0.1:8787 --window-size=1420,920
) else if exist "%CHROME%" (
  start "" "%CHROME%" --app=http://127.0.0.1:8787 --window-size=1420,920
) else (
  start "" "http://127.0.0.1:8787"
)
endlocal
