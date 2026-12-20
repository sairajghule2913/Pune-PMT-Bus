@echo off
title PuneBus AI Server
cd /d "%~dp0"
echo Serving PuneBus AI from: %CD%
echo Open http://localhost:5173 in your browser.
echo Press Ctrl+C to stop the server.
echo.
start "" cmd /c "timeout /t 2 >nul & start http://localhost:5173"
python -m http.server 5173
pause
