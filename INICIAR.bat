@echo off
chcp 65001 > nul
title La Posada del Dado - Servidor
echo ===========================================
echo  La Posada del Dado - Modo Producción
echo ===========================================
echo.

cd /d "%~dp0backend"
if not exist node_modules (
  echo [INFO] No se han instalado dependencias. Ejecuta primero INSTALAR.bat
  pause
  exit /b 1
)

if not exist ..\frontend\dist (
  echo [INFO] No hay build del frontend. Compilando ahora...
  cd /d "%~dp0frontend"
  call npm run build
  cd /d "%~dp0backend"
)

echo.
echo Servidor iniciando en http://localhost:4000
echo Presiona Ctrl+C para detener.
echo.
call npm start
pause
