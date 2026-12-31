@echo off
setlocal
cd /d "%~dp0.modly"
if not exist "api\.venv\Scripts\python.exe" (
    echo [ERROR] Modly Python virtualenv not found at .modly\api\.venv
    pause
    exit /b 1
)
if /i "%~1"=="--desktop" (
    echo Launching Modly Desktop App...
    set NODE_USE_ENV_PROXY=1
    call launch.bat
    exit /b %errorlevel%
)
echo Starting Modly FastAPI backend on http://127.0.0.1:8765 ...
cd /d "%~dp0.modly\api"
".venv\Scripts\python.exe" -m uvicorn main:app --host 127.0.0.1 --port 8765
endlocal
