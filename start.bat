@echo off
cd /d "%~dp0"
title Mahara server
where node >nul 2>nul || (echo Node.js is not installed. Get it from https://nodejs.org & pause & exit /b 1)
start "" /min cmd /c "timeout /t 3 >nul & start http://localhost:3000"
call npm start
pause
