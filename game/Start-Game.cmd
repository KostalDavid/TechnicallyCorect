@echo off
setlocal
cd /d "%~dp0"
if exist ".venv\Scripts\python.exe" goto check
py -3 -m venv .venv
if errorlevel 1 (
  echo Python 3.11 or newer is required. Install Python, then run this launcher again.
  pause
  exit /b 1
)
:check
".venv\Scripts\python.exe" -c "from importlib.metadata import version; assert version('github-copilot-sdk') == '1.0.35'" >nul 2>nul
if not errorlevel 1 goto run
".venv\Scripts\python.exe" -m ensurepip --upgrade
if errorlevel 1 goto failed
".venv\Scripts\python.exe" -m pip install .
if errorlevel 1 goto failed
:run
".venv\Scripts\python.exe" server.py --open
if errorlevel 1 goto failed
exit /b 0
:failed
echo The game could not start. See the error above.
pause
exit /b 1
