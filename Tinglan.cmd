@echo off
setlocal
cd /d "%~dp0"
where py >nul 2>&1
if errorlevel 1 (
  python build_v2.py
) else (
  py -3 build_v2.py
)
if errorlevel 1 (
  echo Build failed. Please check Python 3.10+ and .NET Framework 4.8.
  pause
  exit /b 1
)
start "" "dist\Tinglan.exe"
