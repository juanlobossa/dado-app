@echo off
chcp 65001 > nul
title La Posada del Dado - Instalación
echo ===========================================
echo  La Posada del Dado - Instalación inicial
echo ===========================================
echo.

where node >nul 2>nul
if errorlevel 1 (
  echo [ERROR] Node.js no está instalado.
  echo Descargalo desde https://nodejs.org/  (versión LTS, 18 o superior^)
  echo y vuelve a ejecutar este archivo.
  pause
  exit /b 1
)

echo [1/4] Instalando dependencias del backend...
cd /d "%~dp0backend"
call npm install
if errorlevel 1 goto error

echo.
echo [2/4] Aplicando migraciones de la base de datos...
call npx prisma migrate deploy
if errorlevel 1 goto error
call npx prisma generate

echo.
echo [3/4] Cargando datos iniciales (usuarios demo, productos)...
if not exist dev.db (
  call node prisma/seed.js
)

echo.
echo [4/4] Instalando dependencias del frontend y construyendo...
cd /d "%~dp0frontend"
call npm install
if errorlevel 1 goto error
call npm run build
if errorlevel 1 goto error

echo.
echo ===========================================
echo  ✅ Instalación completada
echo ===========================================
echo.
echo Para iniciar la aplicación, ejecuta:
echo    INICIAR.bat       (modo producción^)
echo    INICIAR-DEV.bat   (modo desarrollo con hot reload^)
echo.
pause
exit /b 0

:error
echo.
echo [ERROR] La instalación falló. Revisa el mensaje anterior.
pause
exit /b 1
