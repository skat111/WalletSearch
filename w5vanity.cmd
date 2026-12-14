@echo off
chcp 65001 >nul
title WALLET SEARCH
cd /d "%~dp0"

where node >nul 2>nul
if errorlevel 1 (
  echo Node.js 20+ is required. Install it from https://nodejs.org/
  pause
  exit /b 1
)

if not exist "node_modules\sodium-native\package.json" goto install
if not exist "node_modules\ink\package.json" goto install
goto run

:install
echo Installing dependencies...
call npm install --no-audit --no-fund
if errorlevel 1 (
  echo.
  echo Failed to install dependencies. Check Node.js and internet connection.
  pause
  exit /b 1
)

:run
if "%~1"=="" (
  node tui.mjs
  echo.
  pause
) else (
  node tui.mjs %*
)
