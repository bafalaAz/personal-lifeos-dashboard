# Creates Windows Desktop and Start Menu shortcuts for LifeOS with custom icon
$ErrorActionPreference = "Stop"
$ScriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$VbsPath   = Join-Path $ScriptDir "LifeOS-Silent.vbs"
$IconPath  = Join-Path $ScriptDir "lifeos.ico"

$WshShell = New-Object -ComObject WScript.Shell
$Targets = @(
  (Join-Path ([Environment]::GetFolderPath("Desktop")) "LifeOS.lnk"),
  (Join-Path ([Environment]::GetFolderPath("Programs")) "LifeOS.lnk")
)

foreach ($lnkPath in $Targets) {
  $shortcut = $WshShell.CreateShortcut($lnkPath)
  $shortcut.TargetPath = "wscript.exe"
  $shortcut.Arguments = "`"$VbsPath`""
  $shortcut.WorkingDirectory = $ScriptDir
  $shortcut.IconLocation = $IconPath
  $shortcut.Description = "LifeOS Personal Admin & Wealth Dashboard"
  $shortcut.Save()
  Write-Host "Installed shortcut: $lnkPath"
}
Write-Host "Done! You can now launch LifeOS from your Desktop or Windows Start Menu."
