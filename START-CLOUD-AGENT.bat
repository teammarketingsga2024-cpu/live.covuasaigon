@echo off
cd /d "%~dp0lan-pilot"
where node >nul 2>nul || (echo Install Node.js 22 first. & pause & exit /b 1)
node cloud-launcher.mjs
pause
