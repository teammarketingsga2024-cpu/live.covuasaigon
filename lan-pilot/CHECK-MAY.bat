@echo off
cd /d "%~dp0"
echo ===== CVSG LIVE - CHECK =====
where node
node -v
where ffmpeg
ffmpeg -version 2>nul | findstr /b /c:"ffmpeg version"
echo ---- SRT protocol ----
ffmpeg -hide_banner -protocols 2>nul | findstr /r /c:"^ *srt$"
echo ---- Test video encoder ----
ffmpeg -hide_banner -encoders 2>nul | findstr libx264
echo ---- Network ----
ipconfig | findstr /i "IPv4"
echo If missing Node, FFmpeg, SRT or libx264, see README.md.
pause
