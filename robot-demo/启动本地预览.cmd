@echo off
cd /d "%~dp0"
echo Open http://127.0.0.1:8793/ in your browser.
echo Keep this window open while using the demo.
python -m http.server 8793 --bind 127.0.0.1
pause
