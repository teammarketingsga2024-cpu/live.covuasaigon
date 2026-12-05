@echo off
cd /d "%~dp0"
where node >nul 2>nul || (echo Install Node.js 22 first. & pause & exit /b 1)
node web/server.mjs --demo
pause
