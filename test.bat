@echo off
setlocal
cd /d "%~dp0"

echo ========================================
echo  PAR Discount Program - Regression Tests
echo ========================================
echo.
echo Project: %CD%
echo Command: node calc-tests.js
echo ========================================
echo.

where node >nul 2>&1
if not %ERRORLEVEL%==0 (
  echo ERROR: Node.js was not found.
  echo.
  echo Install Node.js from https://nodejs.org/
  echo and ensure it is on PATH, then run this file again.
  echo.
  pause
  exit /b 1
)

node calc-tests.js
set EXITCODE=%ERRORLEVEL%
echo.
if %EXITCODE%==0 (
  echo Tests finished successfully.
) else (
  echo Tests finished with failures. Exit code: %EXITCODE%
)
echo.
pause
exit /b %EXITCODE%
endlocal
