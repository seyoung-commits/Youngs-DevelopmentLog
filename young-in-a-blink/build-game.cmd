@echo off
setlocal
cd /d "%~dp0frontend"
if not exist "node_modules\.bin\vite.cmd" (
    call npm ci
    if errorlevel 1 exit /b 1
)
call npm test
if errorlevel 1 exit /b 1
call npm run build
if errorlevel 1 exit /b 1
cd /d "%~dp0backend"
call gradlew.bat test bootJar -PwithWeb
exit /b %errorlevel%
