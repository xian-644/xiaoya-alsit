@echo off
setlocal enabledelayedexpansion

REM Add cargo to PATH
set "PATH=%USERPROFILE%\.cargo\bin;%PATH%"

cd /d "%~dp0"
call npx tauri dev %*
