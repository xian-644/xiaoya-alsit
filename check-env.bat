@echo off
setlocal enabledelayedexpansion
title Xiaoya Manager - Env Check

echo.
echo ============================================
echo      Xiaoya Manager - Env Check
echo ============================================
echo.

set PASS_COUNT=0
set FAIL_COUNT=0
set WARN_COUNT=0

REM ===== 1. OS =====
echo   [1/4] Operating System
echo   OS: %OS%
echo   Arch: %PROCESSOR_ARCHITECTURE%
set /a PASS_COUNT+=1
echo.

REM ===== 2. winget =====
echo   [2/4] Package Manager (winget)
winget --version >nul 2>&1
if %errorlevel%==0 (
    echo   [OK] winget installed
    set /a PASS_COUNT+=1
) else (
    echo   [!!] winget not found
    set /a FAIL_COUNT+=1
)
echo.

REM ===== 3. Node.js =====
echo   [3/4] Node.js

where node >nul 2>&1
if %errorlevel%==0 (
    echo   [OK] Node.js found
    set /a PASS_COUNT+=1
) else (
    echo   [XX] Node.js NOT installed
    set /a FAIL_COUNT+=1
)

where npm >nul 2>&1
if %errorlevel%==0 (
    echo   [OK] npm found
    set /a PASS_COUNT+=1
) else (
    echo   [XX] npm NOT found
    set /a FAIL_COUNT+=1
)
echo.

REM ===== 4. Rust =====
echo   [4/4] Rust

where rustc >nul 2>&1
if %errorlevel%==0 (
    echo   [OK] rustc found
    set /a PASS_COUNT+=1
) else (
    echo   [XX] Rust NOT installed
    set /a FAIL_COUNT+=1
)

where cargo >nul 2>&1
if %errorlevel%==0 (
    echo   [OK] cargo found
    set /a PASS_COUNT+=1
) else (
    echo   [XX] Cargo NOT found
    set /a FAIL_COUNT+=1
)

winget list BrechtSanders.WinLibs.POSIX.UCRT --accept-source-agreements >nul 2>&1
if %errorlevel%==0 (
    echo   [OK] MinGW-w64 found
    set /a PASS_COUNT+=1
) else (
    echo   [XX] MinGW-w64 NOT installed - needed for Rust build
    set /a FAIL_COUNT+=1
)

REM Check Tauri CLI (via npm)
set "SCRIPT_DIR=%~dp0"
if exist "!SCRIPT_DIR!node_modules\.bin\tauri.cmd" (
    echo   [OK] Tauri CLI found ^(npm^)
    set /a PASS_COUNT+=1
) else (
    echo   [!!] Tauri CLI not found - run npm install first
    set /a WARN_COUNT+=1
)
echo.

REM ===== Other tools =====
echo   Other Tools

where git >nul 2>&1
if %errorlevel%==0 (
    echo   [OK] Git found
    set /a PASS_COUNT+=1
) else (
    echo   [!!] Git not found - optional
    set /a WARN_COUNT+=1
)

where curl >nul 2>&1
if %errorlevel%==0 (
    echo   [OK] curl found
    set /a PASS_COUNT+=1
) else (
    echo   [!!] curl not found
    set /a WARN_COUNT+=1
)
echo.

REM ===== Summary =====
echo ============================================
echo   Result: %PASS_COUNT% OK / %WARN_COUNT% Warn / %FAIL_COUNT% Missing
echo.

if %FAIL_COUNT%==0 (
    echo   [OK] All checks passed!
    echo.
    echo   Next steps:
    echo     npm install              # install project deps
    echo     npm run tauri dev        # start dev mode
) else (
    echo   Missing items found.
    echo   Right-click install-env.bat then Run as Administrator.
)

echo.
echo ============================================
echo.
pause
