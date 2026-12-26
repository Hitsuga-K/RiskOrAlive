@echo off
cd /d "%~dp0"
set "EXPO_HOME=%~dp0.expo-home"
set "EXPO_NO_TELEMETRY=1"
set "npm_config_cache=%~dp0.npm-cache"
if not exist node_modules\.bin\expo.cmd (
  call npm.cmd install --no-audit --no-fund
  if errorlevel 1 goto failed
)
call npm.cmd run build:game
if errorlevel 1 goto failed
node scripts/start-expo-go.mjs
if errorlevel 1 goto failed
exit /b
:failed
echo Could not launch Expo Go. See error above.
pause
exit /b 1

