@echo off
cd /d "%~dp0"
title BriefReady Launcher
if not exist .env copy .env.example .env >nul
python -m pip install -r requirements.txt
if not exist node_modules call npm install
start "BriefReady Backend" cmd /k "python app.py"
start "BriefReady Frontend" cmd /k "npm run dev"
echo.
echo Open http://localhost:5173 in your browser.
echo Add your Gemini key to .env for live AI, then restart.
