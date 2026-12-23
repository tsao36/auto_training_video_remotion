@echo off
setlocal
cd /d "%~dp0"
title Remotion Tech Training Studio

where node >nul 2>nul
if errorlevel 1 (
  echo Node.js was not found. Install it from https://nodejs.org and try again.
  pause
  exit /b 1
)

if not exist node_modules (
  echo Installing dependencies...
  call npm install
  if errorlevel 1 (
    echo npm install failed.
    pause
    exit /b 1
  )
)

powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0scripts\ensure-single-vite.ps1"

rem Stop project API, Vite, and TTS child processes before launching a clean dev stack.
echo Restarting existing Remotion Tech Training Studio services, if any...
powershell -NoProfile -ExecutionPolicy Bypass -Command ^
  "$root = [regex]::Escape('%~dp0');" ^
  "Get-CimInstance Win32_Process -Filter \"Name = 'node.exe'\" -ErrorAction SilentlyContinue |" ^
  "Where-Object { $_.CommandLine -match $root -and $_.CommandLine -match 'vite|tsx.*server[\\/]index\.ts|startBlueMagpie\.mjs|concurrently' } |" ^
  "ForEach-Object { Write-Host ('Stopping existing dev process ' + $_.ProcessId); Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }"

if /I "%SKIP_MOSS_TTS%"=="1" (
  echo Skipping MOSS-TTS-Nano by SKIP_MOSS_TTS=1.
) else (
  echo Starting local MOSS-TTS-Nano CPU server...
  start "MOSS-TTS-Nano CPU" cmd.exe /k ""%~dp0start-moss-tts.bat""
)

rem Vite selects a port normally, or uses PORT when provided. open=true lets Vite open the actual address.
set "open=true"

echo Starting Remotion Tech Training Studio (Web + API + BlueMagpie-TTS). Press Ctrl+C to stop.
call npm run dev

pause
