# Creates a "PhotoMap" shortcut on the desktop that runs start-photomap.cmd.
# Usage: powershell -ExecutionPolicy Bypass -File scripts\create-shortcut.ps1
$root = Split-Path -Parent $PSScriptRoot
$desktop = [Environment]::GetFolderPath('Desktop')
$shell = New-Object -ComObject WScript.Shell
$shortcut = $shell.CreateShortcut((Join-Path $desktop 'PhotoMap.lnk'))
$shortcut.TargetPath = Join-Path $root 'start-photomap.cmd'
$shortcut.WorkingDirectory = $root
$shortcut.IconLocation = (Join-Path $root 'assets\photomap.ico') + ',0'
$shortcut.WindowStyle = 7  # start minimized; the window is the running server
$shortcut.Description = 'Start PhotoMap'
$shortcut.Save()
Write-Output "Created $(Join-Path $desktop 'PhotoMap.lnk')"
