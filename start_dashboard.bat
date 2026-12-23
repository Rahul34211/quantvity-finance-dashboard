@echo off
TITLE Antigravity Finance Dashboard Launcher
echo 🚀 Starting Antigravity Finance Dashboard...

cd /d "C:\Users\DELL\.gemini\antigravity\scratch\antigravity-finance-dashboard"

echo 📡 Starting Backend Server...
start "Backend Server" cmd /k "node server/index.js"

echo ⏳ Waiting for backend to initialize...
timeout /t 5

echo 📊 Starting Frontend Dashboard...
start "Frontend Dashboard" cmd /k "node node_modules/vite/bin/vite.js"

echo.
echo ✅ All systems starting! 
echo 🌐 Open http://localhost:5173 in your browser if it doesn't open automatically.
pause
