@echo off
cd /d "%~dp0"
where ffmpeg >nul 2>nul || (echo Install FFmpeg with libsrt and libx264 first. & pause & exit /b 1)
set "SRT_URL="
set /p "SRT_URL=Paste the full SRT URL from CVSG Studio: "
if not defined SRT_URL exit /b 1
ffmpeg -hide_banner -loglevel warning -re -f lavfi -i testsrc2=size=1280x720:rate=25 -an -c:v libx264 -preset ultrafast -tune zerolatency -profile:v baseline -pix_fmt yuv420p -b:v 2200k -maxrate 2200k -bufsize 4400k -g 50 -sc_threshold 0 -f mpegts "%SRT_URL%"
pause
