$WshShell = New-Object -ComObject WScript.Shell
$DesktopPath = [System.IO.Path]::Combine([System.Environment]::GetFolderPath('Desktop'), "Antigravity Dashboard.lnk")
$Shortcut = $WshShell.CreateShortcut($DesktopPath)

$ProjectDir = (Get-Location).Path
$BatPath = Join-Path $ProjectDir "run_dashboard.bat"

$Shortcut.TargetPath = "cmd.exe"
$Shortcut.Arguments = "/c `"$BatPath`""
$Shortcut.WorkingDirectory = $ProjectDir
$Shortcut.Description = "Start Antigravity Finance Dashboard"

# Try to find an icon
$IconPath = Join-Path $ProjectDir "public\vite.svg" # Defaulting to vite svg if no ico found, though windows link icon prefers .ico
# If we had a specific .ico we would set it here:
# $Shortcut.IconLocation = "path\to\icon.ico"

$Shortcut.Save()

echo "✅ Shortcut created on Desktop: $DesktopPath"
