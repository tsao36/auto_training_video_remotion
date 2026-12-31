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

echo Starting Remotion Tech Training Studio. Press Ctrl+C to stop.
node scripts\studio-web.mjs --desktop
if errorlevel 1 pause
