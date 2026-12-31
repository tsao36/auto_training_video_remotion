@echo off
setlocal EnableDelayedExpansion
cd /d "%~dp0"
title Install MOSS-TTS-Nano CPU

where git >nul 2>nul
if errorlevel 1 (
  echo [ERROR] Git was not found on PATH. Install Git for Windows and try again.
  pause
  exit /b 1
)

set "MOSS_HOME=%~dp0.moss-tts-nano"
set "MOSS_REPO=%MOSS_HOME%\source"
set "MOSS_CONDA=%LOCALAPPDATA%\miniforge3\Scripts\conda.exe"
set "MOSS_PYTHON=%MOSS_HOME%\venv\Scripts\python.exe"

if not exist "%MOSS_HOME%" mkdir "%MOSS_HOME%"
if exist "%MOSS_CONDA%" (
  set "MOSS_PYTHON=%MOSS_HOME%\conda\python.exe"
  if not exist "!MOSS_PYTHON!" (
    echo Creating a Conda Python 3.12 environment for Windows prebuilt dependencies...
    "%MOSS_CONDA%" create -p "%MOSS_HOME%\conda" python=3.12 pynini=2.1.6.post1 -c conda-forge -y
    if errorlevel 1 goto :install_failed
  )
) else if not exist "!MOSS_PYTHON!" (
  echo Creating an isolated Python 3.12 environment...
  py -3.12 -m venv "%MOSS_HOME%\venv"
  if errorlevel 1 goto :install_failed
)

if not exist "%MOSS_REPO%\app_onnx.py" (
  echo Downloading the official MOSS-TTS-Nano source...
  git clone https://github.com/OpenMOSS/MOSS-TTS-Nano.git "%MOSS_REPO%"
  if errorlevel 1 goto :install_failed
)

echo Installing CPU-only PyTorch wheels...
"!MOSS_PYTHON!" -m pip install --upgrade pip
if errorlevel 1 goto :install_failed
"!MOSS_PYTHON!" -m pip install torch==2.7.0 torchaudio==2.7.0 --index-url https://download.pytorch.org/whl/cpu
if errorlevel 1 goto :install_failed

echo Installing MOSS-TTS-Nano dependencies...
"!MOSS_PYTHON!" -m pip install -r "%MOSS_REPO%\requirements.txt"
if errorlevel 1 goto :install_failed
"!MOSS_PYTHON!" -m pip install --no-deps -e "%MOSS_REPO%"
if errorlevel 1 goto :install_failed

echo.
echo MOSS-TTS-Nano CPU setup is ready. Model files will download on first launch.
pause
exit /b 0

:install_failed
echo.
echo [ERROR] MOSS-TTS-Nano setup failed.
echo If WeTextProcessing or pynini failed to install, use the official Conda instructions or install in WSL2.
pause
exit /b 1