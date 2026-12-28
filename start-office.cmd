@echo off
rem Double-click to open cats on the clock. Uses the Node.js that came with it, or else the one installed here.
setlocal
title cats on the clock
cd /d "%~dp0"
if not exist "%~dp0server.mjs" goto alone
set "NODE=%~dp0runtime\node.exe"
if exist "%NODE%" goto check
set "NODE=node"
where node >nul 2>nul
if errorlevel 1 goto none
:check
"%NODE%" -e "process.exit(parseInt(process.versions.node)<22?3:0)"
if "%errorlevel%"=="3" goto old
if not "%errorlevel%"=="0" goto broken
"%NODE%" "%~dp0server.mjs" --open
if errorlevel 1 pause
exit /b
:none
echo cats on the clock needs Node.js, and none was found on this computer.
goto get
:old
echo The Node.js on this computer is too old. cats on the clock needs version 22 or newer.
:get
echo Install it from https://nodejs.org, then double-click this file again.
pause
exit /b 1
:broken
echo Node.js was found, but it does not run on this computer: %NODE%
echo If it came with cats on the clock, check that you took the download for this system and processor.
pause
exit /b 1
:alone
echo The rest of cats on the clock is not beside this file.
echo Unpack the whole folder first, then double-click this file in it.
pause
exit /b 1
