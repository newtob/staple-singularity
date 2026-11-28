@echo off
REM Windows wrapper for the staged secret scan. Tries betterleaks first, to match secret-scan.sh.
REM prek does not pick this file automatically; Windows users override the hook entry locally.
setlocal

where /q betterleaks.exe
if %errorlevel% equ 0 (
    betterleaks git --pre-commit --staged --redact=80 --no-banner -v --max-target-megabytes=2
    exit /b %errorlevel%
)

where /q gitleaks.exe
if %errorlevel% equ 0 (
    gitleaks git --pre-commit --staged --redact=80 --no-banner --timeout 2 -v --max-target-megabytes=2
    exit /b %errorlevel%
)

if exist "C:\ProgramData\chocolatey\bin\gitleaks.exe" (
    "C:\ProgramData\chocolatey\bin\gitleaks.exe" git --pre-commit --staged --redact=80 --no-banner --timeout 2 -v --max-target-megabytes=2
    exit /b %errorlevel%
)

if exist "%USERPROFILE%\scoop\shims\gitleaks.exe" (
    "%USERPROFILE%\scoop\shims\gitleaks.exe" git --pre-commit --staged --redact=80 --no-banner --timeout 2 -v --max-target-megabytes=2
    exit /b %errorlevel%
)

if exist "%LOCALAPPDATA%\Microsoft\WinGet\Links\gitleaks.exe" (
    "%LOCALAPPDATA%\Microsoft\WinGet\Links\gitleaks.exe" git --pre-commit --staged --redact=80 --no-banner --timeout 2 -v --max-target-megabytes=2
    exit /b %errorlevel%
)

REM Fall back to the bash script (Git Bash)
bash "%~dp0secret-scan.sh"
exit /b %errorlevel%
