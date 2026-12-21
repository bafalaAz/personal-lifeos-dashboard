# Everyday Windows 10/11 Installer for LifeOS
# Adds Desktop + Start Menu shortcuts (with gold lifeos.ico) AND silent background auto-start on login.
$ErrorActionPreference = "Stop"
$ScriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$RootDir   = (Resolve-Path (Join-Path $ScriptDir "..\..")).Path
$VbsPath   = Join-Path $ScriptDir "LifeOS-Silent.vbs"
$IconPath  = Join-Path $ScriptDir "lifeos.ico"
$ServerPy  = Join-Path $RootDir "server.py"

$WshShell = New-Object -ComObject WScript.Shell

# 1. Desktop & Start Menu App Shortcuts
$AppTargets = @(
  (Join-Path ([Environment]::GetFolderPath("Desktop")) "LifeOS.lnk"),
  (Join-Path ([Environment]::GetFolderPath("Programs")) "LifeOS.lnk")
)
foreach ($lnkPath in $AppTargets) {
  $shortcut = $WshShell.CreateShortcut($lnkPath)
  $shortcut.TargetPath = "wscript.exe"
  $shortcut.Arguments = "`"$VbsPath`""
  $shortcut.WorkingDirectory = $ScriptDir
  $shortcut.IconLocation = $IconPath
  $shortcut.Description = "LifeOS Personal Admin & Wealth Dashboard"
  $shortcut.Save()
  Write-Host "Installed shortcut: $lnkPath"
}

# 2. Silent Background Server Auto-Start on Windows Login (LAN + Localhost)
$StartupDir = [Environment]::GetFolderPath("Startup")
$BgVbsPath  = Join-Path $ScriptDir "LifeOS-Server-Background.vbs"
@"
Set WshShell = CreateObject("WScript.Shell")
Set env = WshShell.Environment("PROCESS")
env("LIFEOS_HOST") = "0.0.0.0"
env("LIFEOS_PORT") = "8787"
WshShell.Run "pythonw ""$ServerPy""", 0, False
"@ | Set-Content -Path $BgVbsPath -Encoding ASCII

$StartupLnk = Join-Path $StartupDir "LifeOS-Background-Server.lnk"
$bgSc = $WshShell.CreateShortcut($StartupLnk)
$bgSc.TargetPath = "wscript.exe"
$bgSc.Arguments = "`"$BgVbsPath`""
$bgSc.WorkingDirectory = $RootDir
$bgSc.IconLocation = $IconPath
$bgSc.Description = "LifeOS Everyday Local & Wi-Fi Sync Server"
$bgSc.Save()

Write-Host ""
Write-Host "LifeOS is installed for everyday Windows use!"
Write-Host "  - Double-click the LifeOS icon on your Desktop or Start Menu."
Write-Host "  - Background server auto-starts on Windows sign-in so your iPhone/Android can connect over Wi-Fi."
