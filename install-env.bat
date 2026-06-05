@echo off
setlocal enabledelayedexpansion
title Xiaoya Manager - Install Env

echo.
echo ============================================
echo      Xiaoya Manager - Auto Install
echo ============================================
echo.

net session >nul 2>&1
if %errorlevel% neq 0 (
    echo   [!!] Need Administrator privileges
    echo   Right-click this file and Run as Administrator
    echo.
    pause
    exit /b 1
)

REM ===== Scan =====
set NEED_NODE=0
set NEED_RUST=0
set NEED_MINGW=0
set NEED_GIT=0

where node >nul 2>&1
if %errorlevel% neq 0 set NEED_NODE=1

where rustc >nul 2>&1
if %errorlevel% neq 0 set NEED_RUST=1

winget list BrechtSanders.WinLibs.POSIX.UCRT --accept-source-agreements >nul 2>&1
if %errorlevel% neq 0 set NEED_MINGW=1

where git >nul 2>&1
if %errorlevel% neq 0 set NEED_GIT=1

REM ===== All good =====
if !NEED_NODE!==0 if !NEED_RUST!==0 if !NEED_MINGW!==0 if !NEED_GIT!==0 (
    echo   All environment is ready. Nothing to install.
    echo.
    REM Still run npm install for project deps
    set "SCRIPT_DIR=%~dp0"
    if exist "!SCRIPT_DIR!package.json" (
        where npm >nul 2>&1
        if !errorlevel!==0 (
            echo   Installing project dependencies...
            cd /d "!SCRIPT_DIR!"
            call npm install 2>nul
        )
    )
    pause
    exit /b 0
)

REM ===== Show plan =====
echo   Will install:
echo.
if !NEED_NODE!==1 echo     - Node.js LTS
if !NEED_RUST!==1 echo     - Rust
if !NEED_MINGW!==1 echo     - MinGW-w64 build tools
if !NEED_GIT!==1 echo     - Git
echo.
echo   Note: Tauri CLI is installed via npm, no cargo compile needed
echo.
set /p CONFIRM="  Continue? [Y/n]: "
if /i "!CONFIRM!"=="N" (
    echo   Cancelled.
    pause
    exit /b 0
)

REM ===== Install =====

if !NEED_NODE!==1 (
    echo.
    echo   --- Node.js ---
    winget install OpenJS.NodeJS.LTS --accept-package-agreements --accept-source-agreements --silent
    if !errorlevel! neq 0 echo   [FAIL] Node.js
)

if !NEED_RUST!==1 (
    echo.
    echo   --- Rust ---
    set "RUSTUP_DIST_SERVER=https://rsproxy.cn"
    set "RUSTUP_UPDATE_ROOT=https://rsproxy.cn/rustup"
    winget install Rustlang.Rustup --accept-package-agreements --accept-source-agreements --silent
    set "PATH=%USERPROFILE%\.cargo\bin;!PATH!"
    where rustc >nul 2>&1
    if !errorlevel! neq 0 (
        echo   winget failed, trying rustup-init...
        curl -L -o "%TEMP%\rustup-init.exe" "https://rsproxy.cn/rustup/dist/x86_64-pc-windows-msvc/rustup-init.exe" 2>nul
        if exist "%TEMP%\rustup-init.exe" (
            "%TEMP%\rustup-init.exe" -y --default-toolchain stable
            set "PATH=%USERPROFILE%\.cargo\bin;!PATH!"
            del "%TEMP%\rustup-init.exe" >nul 2>&1
        )
    )
    REM Permanently add cargo to user PATH
    set "SCRIPT_DIR=%~dp0"
    if exist "!SCRIPT_DIR!scripts\fix-cargo-path.ps1" (
        powershell -NoProfile -ExecutionPolicy Bypass -File "!SCRIPT_DIR!scripts\fix-cargo-path.ps1"
    )
    echo   [OK] Rust installed
)

if !NEED_GIT!==1 (
    echo.
    echo   --- Git ---
    winget install Git.Git --accept-package-agreements --accept-source-agreements --silent
)

if !NEED_MINGW!==1 (
    echo.
    echo   --- MinGW-w64 build tools ---
    winget install BrechtSanders.WinLibs.POSIX.UCRT --accept-package-agreements --accept-source-agreements --silent
    echo   [!!] Restart terminal after install to refresh PATH
)

REM ===== npm install (includes @tauri-apps/cli) =====
set "SCRIPT_DIR=%~dp0"
if exist "!SCRIPT_DIR!package.json" (
    where npm >nul 2>&1
    if !errorlevel!==0 (
        echo.
        echo   --- npm install - includes Tauri CLI ---
        cd /d "!SCRIPT_DIR!"
        call npm install
    )
)

echo.
echo ============================================
echo   Done! Run check-env.bat to verify.
if !NEED_RUST!==1 echo   Tip: reopen terminal after Rust install
if !NEED_MINGW!==1 echo   Tip: reopen terminal after MinGW install
echo ============================================
echo.
pause
