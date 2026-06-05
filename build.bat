@echo off
setlocal enabledelayedexpansion

REM Add cargo to PATH
set "PATH=%USERPROFILE%\.cargo\bin;%PATH%"

REM Add MinGW-w64 to PATH (search WinGet packages)
for /d %%D in ("%LOCALAPPDATA%\Microsoft\WinGet\Packages\BrechtSanders.WinLibs.POSIX.UCRT_*\mingw64\bin") do (
    set "PATH=%%D;%PATH%"
)

cd /d "%~dp0"
call npx tauri build %*
