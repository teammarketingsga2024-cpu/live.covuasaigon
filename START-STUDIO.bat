@echo off
cd /d "%~dp0"
where node >nul 2>nul || (echo Install Node.js 22 first. & pause & exit /b 1)
start "" /min cmd /c "timeout /t 2 /nobreak >nul & start http://127.0.0.1:8790/webrtc"
node lan-pilot/studio-manager.mjs --webrtc
pause
