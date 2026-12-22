@echo off
chcp 65001 >nul
title RED J.A.R.V.I.S. - Panel de Trabajo
set "RAIZ=%~dp0"
cd /d "%RAIZ%"

echo.
echo ====================================================
echo   CH Industrial Solutions - RED J.A.R.V.I.S. HUD
echo ====================================================
echo.

where python >nul 2>nul
if %errorlevel%==0 (
  echo Iniciando servidor local en http://localhost:8765 ...
  echo Cierra esta ventana cuando termines de usar el panel.
  start "" http://localhost:8765/index.html
  python -m http.server 8765
  goto :eof
)

where py >nul 2>nul
if %errorlevel%==0 (
  echo Iniciando servidor local en http://localhost:8765 ...
  start "" http://localhost:8765/index.html
  py -m http.server 8765
  goto :eof
)

echo Python no detectado. Abriendo directamente en Microsoft Edge...
if exist "%ProgramFiles(x86)%\Microsoft\Edge\Application\msedge.exe" (
  start "" "%ProgramFiles(x86)%\Microsoft\Edge\Application\msedge.exe" --app="file:///%RAIZ:\=/%index.html"
) else if exist "%ProgramFiles%\Microsoft\Edge\Application\msedge.exe" (
  start "" "%ProgramFiles%\Microsoft\Edge\Application\msedge.exe" --app="file:///%RAIZ:\=/%index.html"
) else (
  start "" "%RAIZ%index.html"
)
