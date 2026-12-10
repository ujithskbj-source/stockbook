@echo off
rem Creates or updates the "Stockbook" shortcut on your desktop, with the Stockbook icon.
rem Safe to run again: it only touches the Stockbook shortcut. Your data is not affected.
set "SB=%~dp0"
powershell -NoProfile -ExecutionPolicy Bypass -Command ^
  "$d = $env:SB.TrimEnd('\');" ^
  "if (-not (Test-Path (Join-Path $d 'index.html'))) { Write-Host 'index.html not found next to this file.'; exit 1 }" ^
  "$lnk = Join-Path ([Environment]::GetFolderPath('Desktop')) 'Stockbook.lnk';" ^
  "$ws = New-Object -ComObject WScript.Shell; $s = $ws.CreateShortcut($lnk);" ^
  "$s.TargetPath = Join-Path $d 'index.html'; $s.WorkingDirectory = $d;" ^
  "if (Test-Path (Join-Path $d 'stockbook.ico')) { $s.IconLocation = (Join-Path $d 'stockbook.ico') + ',0' };" ^
  "$s.Description = 'Stockbook - CSE portfolio tracker'; $s.Save();" ^
  "try { & ie4uinit.exe -show } catch {};" ^
  "Write-Host 'Done: the Stockbook shortcut on your desktop now has the Stockbook icon.'"
echo.
pause
