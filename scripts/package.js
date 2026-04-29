// ============================================================================
// Empaquetador "release" - copia los artefactos necesarios a una carpeta lista
// para distribuir (zipear y enviar a la PC del local o tablet con Termux).
//
// Uso:  npm run package
// Salida: ./release/boardgame-dashboard-<timestamp>/
// ============================================================================
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const STAMP = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 16);
const OUT = path.join(ROOT, 'release', `posada-del-dado-${STAMP}`);

const EXCLUDES = new Set(['node_modules', '.git', 'release', 'dev.db', 'dev.db-journal', 'backups', 'uploads']);

function copyRecursive(src, dst, excludeRoot = false) {
  const stat = fs.statSync(src);
  if (stat.isDirectory()) {
    fs.mkdirSync(dst, { recursive: true });
    for (const entry of fs.readdirSync(src)) {
      if (excludeRoot && EXCLUDES.has(entry)) continue;
      copyRecursive(path.join(src, entry), path.join(dst, entry), false);
    }
  } else {
    fs.copyFileSync(src, dst);
  }
}

function copyFiltered(src, dst) {
  const stat = fs.statSync(src);
  if (stat.isDirectory()) {
    if (EXCLUDES.has(path.basename(src))) return;
    fs.mkdirSync(dst, { recursive: true });
    for (const entry of fs.readdirSync(src)) {
      copyFiltered(path.join(src, entry), path.join(dst, entry));
    }
  } else {
    fs.copyFileSync(src, dst);
  }
}

console.log(`📦 Empaquetando en ${OUT}…`);

fs.mkdirSync(OUT, { recursive: true });

// Backend (sin node_modules ni DB ni uploads)
copyFiltered(path.join(ROOT, 'backend'), path.join(OUT, 'backend'));

// Frontend dist (la build estática que sirve el backend)
const dist = path.join(ROOT, 'frontend', 'dist');
if (!fs.existsSync(dist)) {
  console.error('❌ No existe frontend/dist. Ejecuta "npm run build:frontend" antes.');
  process.exit(1);
}
copyRecursive(dist, path.join(OUT, 'frontend', 'dist'));

// README e instrucciones
const installer = `# La Posada del Dado - Paquete de instalación

Este directorio contiene todo lo necesario para correr el sistema en una PC o
mini-PC del local.

## Requisitos
- Node.js 18 o superior
- 200 MB libres

## Instalación inicial
\`\`\`
cd backend
npm install --omit=dev
npx prisma migrate deploy
node prisma/seed.js   # solo la primera vez (crea usuarios demo)
\`\`\`

## Iniciar el servidor
\`\`\`
cd backend
npm start
\`\`\`

El backend sirve también el frontend (PWA) en http://<IP-LOCAL>:4000

## Acceder desde un tablet Samsung
1. Conecta el tablet a la misma red WiFi que la PC.
2. Averigua la IP de la PC (\`ipconfig\` en Windows).
3. Abre Chrome/Samsung Internet en el tablet → http://<IP>:4000
4. En el menú del navegador toca **"Instalar app"** o **"Añadir a pantalla de inicio"**.
5. Aparecerá como app nativa (icono BoardGames 🎲) en pantalla de inicio.

## Configuración (.env)
Edita \`backend/.env\` con tus valores reales:
- \`SMTP_HOST\` y credenciales para emails de reservas
- \`SHOPIFY_SHOP\` y \`SHOPIFY_ACCESS_TOKEN\` para sincronizar productos
- \`JWT_SECRET\` ¡cámbialo en producción!

## Backups
- Se generan en \`backend/backups/\`
- Se pueden descargar y restaurar desde la app (panel admin)

## Servicio de Windows automático (opcional)
Usa nssm o pm2 para que el backend arranque solo:
\`\`\`
npm install -g pm2
pm2 start backend/src/index.js --name boardgames
pm2 save
pm2-startup install
\`\`\`
`;

fs.writeFileSync(path.join(OUT, 'INSTALAR.md'), installer);

// Script .bat para arranque rápido en Windows
// Script INSTALAR.bat (primera vez)
const batInstall = `@echo off
chcp 65001 > nul
title La Posada del Dado - Instalación
echo ============================================
echo   La Posada del Dado - Instalación inicial
echo ============================================
where node >nul 2>nul
if errorlevel 1 (
  echo [ERROR] Node.js no está instalado.
  echo Descargalo de https://nodejs.org/ ^(LTS 18+^) y vuelve a ejecutar este archivo.
  pause
  exit /b 1
)
cd /d "%~dp0backend"
echo Instalando dependencias...
call npm install --omit=dev
if errorlevel 1 goto error
call npx prisma migrate deploy
if errorlevel 1 goto error
call npx prisma generate
if not exist dev.db call node prisma/seed.js
echo.
echo ✅ Listo. Ahora doble click en INICIAR.bat
pause
exit /b 0
:error
echo [ERROR] Falló la instalación.
pause
exit /b 1
`;
fs.writeFileSync(path.join(OUT, 'INSTALAR.bat'), batInstall);

// Script INICIAR.bat (uso diario)
const batScript = `@echo off
chcp 65001 > nul
title La Posada del Dado
cd /d "%~dp0backend"
if not exist node_modules (
  echo [AVISO] Faltan dependencias. Ejecuta INSTALAR.bat primero.
  pause
  exit /b 1
)
echo Iniciando servidor en http://localhost:4000
echo Presiona Ctrl+C para detener.
call npm start
pause
`;
fs.writeFileSync(path.join(OUT, 'INICIAR.bat'), batScript);

// Comprimir a .zip usando PowerShell (disponible en cualquier Windows)
try {
  const { execSync } = require('child_process');
  const zipPath = OUT + '.zip';
  console.log(`📦 Comprimiendo a ${zipPath}…`);
  execSync(
    `powershell -NoProfile -Command "Compress-Archive -Path '${OUT}\\*' -DestinationPath '${zipPath}' -Force"`,
    { stdio: 'inherit' }
  );
  const sizeMb = (fs.statSync(zipPath).size / 1024 / 1024).toFixed(1);
  console.log(`✅ ZIP listo (${sizeMb} MB): ${zipPath}`);
} catch (e) {
  console.warn('⚠️  No se pudo comprimir automáticamente. Comprime manualmente la carpeta.');
}

console.log(`\n✅ Paquete listo en: ${OUT}`);
console.log('\n📋 INSTRUCCIONES PARA EL CLIENTE:');
console.log('   1. Asegúrate de tener Node.js 18+ instalado: https://nodejs.org');
console.log('   2. Descomprime el .zip en una carpeta (ej: C:\\PosadaDelDado).');
console.log('   3. Doble click en INSTALAR.bat (solo la primera vez).');
console.log('   4. Doble click en INICIAR.bat para arrancar el sistema.');
console.log('   5. Abre http://localhost:4000 en cualquier navegador de la red local.');
