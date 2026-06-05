@echo off
setlocal enabledelayedexpansion
title Xiaoya Manager - Setup NSIS Tools

echo.
echo ============================================
echo   Setup NSIS Build Tools ^(via mirror^)
echo ============================================
echo.

set "NSIS_DIR=%LOCALAPPDATA%\tauri\NSIS\nsis-3.11"
set "MIRROR=https://ghfast.top"

REM Check if already set up
if exist "%NSIS_DIR%\makensis.exe" (
    if exist "%NSIS_DIR%\Plugins\x86-unicode\additional\nsis_tauri_utils.dll" (
        echo   [OK] NSIS tools already installed.
        echo.
        pause
        exit /b 0
    )
)

REM Create directories
echo   Creating directories...
mkdir "%LOCALAPPDATA%\tauri\NSIS" >nul 2>&1
mkdir "%NSIS_DIR%\Plugins\x86-unicode\additional" >nul 2>&1

REM Download NSIS 3.11
set "NSIS_ZIP=%LOCALAPPDATA%\tauri\nsis-3.11.zip"
if not exist "%NSIS_ZIP%" (
    echo.
    echo   Downloading NSIS 3.11 via mirror...
    curl -L --connect-timeout 30 --max-time 300 -o "%NSIS_ZIP%" "%MIRROR%/https://github.com/tauri-apps/binary-releases/releases/download/nsis-3.11/nsis-3.11.zip"
    if !errorlevel! neq 0 (
        echo   [FAIL] NSIS download failed. Try a different mirror.
        pause
        exit /b 1
    )
)

REM Extract NSIS
echo   Extracting NSIS...
powershell -NoProfile -Command "Expand-Archive -Path '%NSIS_ZIP%' -DestinationPath '%LOCALAPPDATA%\tauri\NSIS' -Force"
if !errorlevel! neq 0 (
    echo   [FAIL] NSIS extraction failed.
    pause
    exit /b 1
)

REM Download nsis_tauri_utils.dll
set "DLL_URL=%MIRROR%/https://github.com/tauri-apps/nsis-tauri-utils/releases/download/nsis_tauri_utils-v0.5.3/nsis_tauri_utils.dll"
set "DLL_PATH=%NSIS_DIR%\Plugins\x86-unicode\additional\nsis_tauri_utils.dll"
echo.
echo   Downloading nsis_tauri_utils.dll via mirror...
curl -L --connect-timeout 30 --max-time 120 -o "%DLL_PATH%" "%DLL_URL%"
if !errorlevel! neq 0 (
    echo   [FAIL] DLL download failed.
    pause
    exit /b 1
)

REM Verify
echo.
echo   Verifying files...
set ALL_OK=1
for %%F in (
    "makensis.exe"
    "Include\MUI2.nsh"
    "Include\FileFunc.nsh"
    "Include\x64.nsh"
    "Include\nsDialogs.nsh"
    "Include\WinMessages.nsh"
    "Include\Win\COM.nsh"
    "Include\Win\Propkey.nsh"
    "Include\Win\RestartManager.nsh"
    "Plugins\x86-unicode\additional\nsis_tauri_utils.dll"
) do (
    if exist "%NSIS_DIR%\%%~F" (
        echo     [OK] %%~F
    ) else (
        echo     [MISSING] %%~F
        set ALL_OK=0
    )
)

echo.
if !ALL_OK!==1 (
    echo   [OK] NSIS tools ready!
) else (
    echo   [!!] Some files are missing. Build may still work if GitHub is accessible.
)
echo.
pause
