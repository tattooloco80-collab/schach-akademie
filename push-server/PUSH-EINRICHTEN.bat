@echo off
chcp 65001 >nul
title Schach-Akademie: Push-Server einrichten
cd /d "%~dp0"
echo.
echo Der Push-Server der Schach-Akademie wird bei Cloudflare eingerichtet (kostenlos).
echo Das dauert etwa 2 Minuten. Bitte das Fenster offen lassen.
echo.
node einrichten.mjs
echo.
pause
