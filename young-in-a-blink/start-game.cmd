@echo off
setlocal
cd /d "%~dp0"
set "GAME_JAR=backend\build\libs\duck-dream.jar"
if not exist "%GAME_JAR%" (
    call build-game.cmd
    if errorlevel 1 goto error
)
echo.
echo After startup, open http://127.0.0.1:8080
echo Stop this server with Ctrl+C.
echo.
java -jar "%GAME_JAR%" --spring.profiles.active=local
if errorlevel 1 goto error
exit /b 0
:error
echo Unable to start the game. Check Java 21 and the build log above.
pause
exit /b 1
