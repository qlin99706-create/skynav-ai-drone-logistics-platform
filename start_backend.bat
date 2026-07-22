@echo off
cd /d %~dp0
.\Scripts\uvicorn.exe backend.app:app --reload --port 8000
pause