@echo off
setlocal
cd /d "%~dp0"
if exist ".runtime\python.exe" (
  ".runtime\python.exe" -I relay_moth_server.py %*
) else (
  where py >nul 2>nul
  if not errorlevel 1 (
    py -3 relay_moth_server.py %*
  ) else (
    python relay_moth_server.py %*
  )
)
if errorlevel 1 (
  echo Extract the complete evaluation ZIP to a writable folder before launching.
  echo A current WebGL2 browser is required. Source checkouts also need Python 3.
  pause
)
endlocal
