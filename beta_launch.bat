@echo off
echo ===================================================
echo 🚀 Antigravity Finance Dashboard - Beta Launcher
echo ===================================================

echo [1/4] Cleaning up existing processes...
SET ELECTRON_RUN_AS_NODE=
taskkill /f /im node.exe >nul 2>&1
echo ✅ Cleaned up Node.exe

echo [2/4] Starting Antigravity Backend...
start /b cmd /c "node server/index.js"
echo ⏳ Waiting for server to initialize...
ping 127.0.0.1 -n 5 >nul

echo [3/4] Running System Integration Tests...
node test_integration.js
if %errorlevel% neq 0 (
    echo ❌ Integration Tests Failed! Please check server/index.js logs.
    pause
    exit /b %errorlevel%
)
echo ✅ All Systems Green!

echo [4/4] Starting Dashboard UI (Vite + Electron)...
echo 🌐 Web Dashboard: http://localhost:5173
echo 🖥️  Launching Desktop App...
npm run dev

echo ===================================================
echo 🌟 Dashboard is now running in BETA mode.
echo ===================================================
pause
