@echo off
cd /d "%~dp0"
where node >nul 2>nul || (echo Install Node.js 22 LTS or newer first. See README.md. & pause & exit /b 1)
node launcher.mjs
pause
