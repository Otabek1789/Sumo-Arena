@echo off
rem SumoArena'ni ishga tushiradi va brauzerda ochadi. Yopish uchun shu oynani yoping.
cd /d "%~dp0"
if not exist node_modules (
  echo Kutubxonalar o'rnatilmoqda, bir necha daqiqa kuting...
  call npm install
)
start "" cmd /c "timeout /t 8 >nul & start http://localhost:3000"
call npm run dev
pause
