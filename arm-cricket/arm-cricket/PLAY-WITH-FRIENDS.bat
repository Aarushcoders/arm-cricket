@echo off
where cloudflared >nul 2>nul || (echo First run: winget install Cloudflare.cloudflared & pause & exit /b)
cloudflared tunnel --url http://localhost:3000
pause
