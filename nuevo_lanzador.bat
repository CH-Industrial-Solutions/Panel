@echo off
chcp 65001 >nul
rem Arrastra un programa o su acceso directo (.exe, .lnk) sobre este archivo.
if "%~1"=="" (echo Arrastra un programa o acceso directo sobre este archivo.& pause & exit /b)
set "DESK=%USERPROFILE%\Desktop"
if exist "%OneDrive%\Escritorio" set "DESK=%OneDrive%\Escritorio"
set "DEST=%DESK%\%~n1.bat"
(echo @echo off& echo start "" "%~1")> "%DEST%"
echo Lanzador creado: %DEST%
pause
