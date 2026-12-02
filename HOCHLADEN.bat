@echo off
chcp 65001 >nul
title Schach-Akademie hochladen
cd /d "%~dp0"
echo.
echo Die neue Version der Schach-Akademie wird zu GitHub hochgeladen.
echo Falls sich ein Fenster zur GitHub-Anmeldung oeffnet: dort anmelden.
echo.
git push origin main master
echo.
if %errorlevel%==0 (
  echo FERTIG. In etwa 2 Minuten ist die neue Version online:
  echo https://tattooloco80-collab.github.io/schach-akademie/
) else (
  echo Hochladen hat nicht geklappt. Bitte Claude die Meldung oben zeigen.
)
echo.
pause
