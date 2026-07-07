@echo off
title Pariwar Bakery – Order System Server
color 6F
cls
echo.
echo  ================================================
echo    __ Pariwar Bakery Order Management System __
echo  ================================================
echo.
cd /d "%~dp0"

:: Check if Node.js is installed
node --version >nul 2>&1
if %ERRORLEVEL% NEQ 0 (
    echo  [ERROR] Node.js is not installed on this computer.
    echo.
    echo  Please install Node.js from: https://nodejs.org
    echo  Download the LTS version and install it.
    echo  Then double-click this file again.
    echo.
    pause
    start https://nodejs.org
    exit /b 1
)

echo  Node.js found!

:: Install dependencies if node_modules doesn't exist
if not exist "node_modules\" (
    echo  Installing server dependencies (first time only)...
    echo.
    npm install
    echo.
)

:: Create required folders
if not exist "data\"      mkdir data
if not exist "challans\"  mkdir challans
if not exist "history\"   mkdir history

echo  ================================================
echo   Server starting at: http://localhost:3000
echo   Open your browser and go to that address.
echo   Press Ctrl+C to stop the server.
echo  ================================================
echo.

:: Open browser after 2 seconds
start "" /b cmd /c "timeout /t 2 /nobreak >nul && start http://localhost:3000"

:: Start the server
node server.js

echo.
echo  Server stopped.
pause
