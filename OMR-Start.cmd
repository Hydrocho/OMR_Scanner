@echo off
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo Node.js is required for the local server. You can also use the GitHub Pages site.
  pause
  exit /b 1
)
node tools/serve.mjs
if errorlevel 1 pause
