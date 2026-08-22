@echo off
setlocal
cd /d "%~dp0"

echo ========================================
echo  PAR Discount Program - Local Server
echo ========================================
echo.
echo Project: %CD%
echo URL:     http://localhost:8000
echo.
echo Starting local HTTP server...
echo Keep this window open while using the calculator.
echo.
echo To STOP the server: press Ctrl+C in this window.
echo ========================================
echo.

start "" cmd /c "timeout /t 2 /nobreak >nul & start http://localhost:8000/"

where python >nul 2>&1
if %ERRORLEVEL%==0 (
  python -m http.server 8000
  goto :after_server
)

where py >nul 2>&1
if %ERRORLEVEL%==0 (
  py -m http.server 8000
  goto :after_server
)

echo ERROR: Python was not found.
echo.
echo Install Python 3 from https://www.python.org/downloads/
echo and ensure "Add Python to PATH" is enabled, then run this file again.
echo.
echo Tried:
echo   python -m http.server 8000
echo   py -m http.server 8000
echo.
pause
exit /b 1

:after_server
echo.
echo Server stopped.
pause
endlocal
