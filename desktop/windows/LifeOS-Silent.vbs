' Silent Windows Launcher for LifeOS (no black console window)
Set WshShell = CreateObject("WScript.Shell")
Set fso = CreateObject("Scripting.FileSystemObject")
scriptDir = fso.GetParentFolderName(WScript.ScriptFullName)
batPath = fso.BuildPath(scriptDir, "LifeOS.bat")
WshShell.Run Chr(34) & batPath & Chr(34), 0, False
