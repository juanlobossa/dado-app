@echo off
chcp 65001 > nul
title La Posada del Dado - DEV
echo ===========================================
echo  La Posada del Dado - Modo Desarrollo
echo ===========================================
echo Backend: http://localhost:4000
echo Frontend (con hot reload): http://localhost:5173
echo.

cd /d "%~dp0"
if not exist backend\node_modules (
  echo [INFO] Falta instalar dependencias. Ejecuta INSTALAR.bat primero.
  pause
  exit /b 1
)

start "Backend" cmd /k "cd /d %~dp0backend && npm run dev"
timeout /t 2 /nobreak > nul
start "Frontend" cmd /k "cd /d %~dp0frontend && npm run dev"

echo.
echo Se abrieron 2 ventanas: Backend y Frontend.
echo Cierra ambas ventanas para detener el sistema.
echo.
pause
