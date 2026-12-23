@echo off
TITLE Antigravity Finance Dashboard
echo 🚀 Launching Antigravity Finance Dashboard...
echo 📂 Location: %~dp0

cd /d "%~dp0"

echo 🛠 Setting up environment...
set ELECTRON_RUN_AS_NODE=

echo 📡 Starting All Services (Backend, Vite, Electron)...
npm run dev:app

if %ERRORLEVEL% NEQ 0 (
    echo.
    echo ❌ Error: Dashboard failed to start correctly.
    echo 🔍 Check the terminal output above for details.
    pause
)
