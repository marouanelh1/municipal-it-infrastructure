@echo off
setlocal
cd /d "%~dp0" || exit /b 1
set "PLAN=config\lab.json"
if exist "config\lab.local.json" set "PLAN=config\lab.local.json"
echo Generating the offline municipal lab from %PLAN% ...
powershell.exe -NoProfile -File "%~dp0Invoke-Lab.ps1" -Task Plan -ConfigPath "%PLAN%" -OutputPath "build"
if errorlevel 1 (
  echo The plan could not be generated. Check the message above.
  echo You can still open index.html for the default access plan.
  if /i not "%~1"=="--check" pause
  exit /b 1
)
if /i "%~1"=="--check" exit /b 0
start "" "%~dp0build\index.html"
