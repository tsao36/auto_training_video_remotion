@echo off
setlocal EnableDelayedExpansion
cd /d "%~dp0"
title MOSS-TTS-Nano CPU Server and Studio Adapter

set "MOSS_HOME=%~dp0.moss-tts-nano"
set "MOSS_REPO=%MOSS_HOME%\source"
set "MOSS_CONDA=%LOCALAPPDATA%\miniforge3\Scripts\conda.exe"
set "MOSS_PYTHON=%MOSS_HOME%\conda\python.exe"
if not exist "!MOSS_PYTHON!" set "MOSS_PYTHON=%MOSS_HOME%\venv\Scripts\python.exe"

if exist "%MOSS_CONDA%" if not exist "%MOSS_HOME%\conda\python.exe" (
  echo MOSS-TTS-Nano Conda environment is not installed yet. Starting setup now...
  call "%~dp0install-moss-tts-nano.bat"
  if errorlevel 1 exit /b 1
)

if not exist "!MOSS_PYTHON!" (
  echo MOSS-TTS-Nano is not installed yet. Starting the setup now...
  call "%~dp0install-moss-tts-nano.bat"
  if errorlevel 1 exit /b 1
)

if not exist "%MOSS_REPO%\app_onnx.py" (
  echo [ERROR] MOSS-TTS-Nano source was not found at "%MOSS_REPO%".
  pause
  exit /b 1
)

set "MOSS_NANO_REPO=%MOSS_REPO%"
set "MOSS_NANO_URL=http://127.0.0.1:18083"
set "MOSS_PROXY_HOST=127.0.0.1"
set "MOSS_PROXY_PORT=8003"

echo Starting MOSS-TTS-Nano with ONNX Runtime CPU and the Studio-compatible API...
echo Nano demo: http://127.0.0.1:18083
echo Studio API: http://127.0.0.1:8003/v1/audio/speech
echo The first startup may take time while model assets are downloaded and warmed up.
"%MOSS_PYTHON%" "%~dp0scripts\moss_tts_nano_proxy.py"
if errorlevel 1 echo [ERROR] MOSS-TTS-Nano or its Studio adapter exited with an error.
pause