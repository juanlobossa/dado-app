# 📦 Guía de instalación y despliegue

## 🎯 Resumen rápido

| Necesidad | Archivo a ejecutar |
|-----------|-------------------|
| **Trabajar como dev** (hot reload) | `INICIAR-DEV.bat` |
| **Iniciar el sistema en producción** | `INICIAR.bat` |
| **Primera vez en una PC nueva** | `INSTALAR.bat` |
| **Generar el .zip distribuible** | `npm run package` |

---

## 1. Modo desarrollo (en tu PC)

### 1.1 Pre-requisitos (una sola vez)
1. Instalar **Node.js 18 o superior** desde https://nodejs.org/
2. Verificar:
   ```powershell
   node --version
   npm --version
   ```

### 1.2 Primera instalación
Doble click en **`INSTALAR.bat`** (en la raíz del proyecto).

El script hace, en este orden:
1. Verifica que tienes Node instalado.
2. `npm install` en `backend/` y `frontend/`.
3. Aplica migraciones Prisma (`npx prisma migrate deploy`) y genera el cliente.
4. Carga datos demo (`node prisma/seed.js`) → crea usuarios admin/seller/cliente.
5. Compila el frontend (`npm run build`).

### 1.3 Iniciar en modo desarrollo
Doble click en **`INICIAR-DEV.bat`**.
- Abre **2 ventanas**: Backend (puerto 4000) y Frontend con hot reload (puerto 5173).
- Abre tu navegador en http://localhost:5173

### 1.4 Iniciar en modo producción local
Doble click en **`INICIAR.bat`**.
- Una sola ventana, backend en `:4000` sirviendo el frontend ya compilado.
- Abre http://localhost:4000

### 1.5 Usuarios demo (vienen del seed)
| Rol | Email | Password |
|-----|-------|----------|
| Admin | `admin@laposadadeldado.cl` | `admin123` |
| Vendedor | `vendedor@laposadadeldado.cl` | `vendedor123` |
| Cliente | `cliente@laposadadeldado.cl` | `cliente123` |

> ⚠️ Cámbialos en producción desde el panel de Usuarios.

---

## 2. Crear el "ejecutable" para distribuir

```powershell
npm run package
```

Esto genera:
- `release/posada-del-dado-<fecha>/` — carpeta portable con todo lo necesario.
- `release/posada-del-dado-<fecha>.zip` — el mismo paquete comprimido (~0.5 MB).

### Cómo lo instala el cliente final
1. Descomprime el ZIP en una carpeta, p.ej. `C:\PosadaDelDado\`.
2. Asegúrate de que la PC tenga **Node.js 18+** instalado.
3. Doble click en **`INSTALAR.bat`** (solo la primera vez, descarga deps + crea base).
4. Doble click en **`INICIAR.bat`** cada vez que quiera usar el sistema.
5. Abre http://localhost:4000 (o desde otro equipo en la misma red WiFi: `http://<IP-de-la-PC>:4000`).

> 💡 No estamos generando un `.exe` único porque Node + Prisma + SQLite con bundlers tipo `pkg` da problemas con módulos nativos. La solución portable + `.bat` es **más liviana, más fiable y más fácil de actualizar** (basta con reemplazar la carpeta).

### Que arranque solo al iniciar Windows
Pega un acceso directo de `INICIAR.bat` en:
```
C:\Users\<usuario>\AppData\Roaming\Microsoft\Windows\Start Menu\Programs\Startup
```
O usa **PM2** para correr como servicio:
```powershell
npm install -g pm2 pm2-windows-startup
pm2 start backend/src/index.js --name posada
pm2 save
pm2-startup install
```

---

## 3. Subir a GitHub (`https://github.com/JuanLobosS/dado-app`)

### 3.1 Configurar Git la primera vez
Configura tu nombre y correo de GitHub. Si tu cuenta GitHub es **JuanLobosS**, usa el email asociado a esa cuenta:

```powershell
git config --global user.name "Juan Lobos"
git config --global user.email "TU-EMAIL-DE-GITHUB@ejemplo.com"
```

> 📌 **¿Qué email poner?** Ve a https://github.com/settings/emails y copia el email principal o uno verificado. Si quieres mantener tu correo privado, GitHub te ofrece un alias `<id>+JuanLobosS@users.noreply.github.com` — funciona igual.

### 3.2 Verificar configuración
```powershell
git config --global user.name
git config --global user.email
```

### 3.3 Inicializar repo y subir (desde la raíz del proyecto)
```powershell
cd C:\Users\Usuario\CascadeProjects\boardgame-dashboard

git init
git branch -M main
git add .
git commit -m "Primera versión - La Posada del Dado"
git remote add origin https://github.com/JuanLobosS/dado-app.git
git push -u origin main
```

La primera vez te pedirá autenticarte. Recomendado: usar **GitHub CLI** (`gh auth login`) o un **Personal Access Token** como contraseña.

#### Crear token clásico (más rápido si no quieres instalar gh)
1. https://github.com/settings/tokens → **Generate new token (classic)**
2. Marca el scope **`repo`** y genera.
3. Cuando `git push` te pida contraseña, pega el token.

### 3.4 Para futuros cambios
```powershell
git add .
git commit -m "descripción del cambio"
git push
```

### 3.5 Lo que NO se sube (gracias al `.gitignore`)
- `node_modules/` (cada PC los regenera con `npm install`)
- `backend/.env` (secretos)
- `backend/dev.db` (cada instalación tiene su propia base)
- `backend/uploads/` y `backend/backups/` (archivos locales)
- `frontend/dist/` (se regenera con `npm run build`)
- `release/` (el ZIP empaquetado)

---

## 4. Estructura del proyecto

```
boardgame-dashboard/
├── INSTALAR.bat            ← primera vez en cualquier PC
├── INICIAR.bat             ← arrancar en producción
├── INICIAR-DEV.bat         ← arrancar en dev (hot reload)
├── package.json            ← scripts npm raíz
├── README.md
├── .gitignore
├── backend/                ← API Express + Prisma + SQLite
│   ├── .env                ← (no se sube a git)
│   ├── .env.example        ← plantilla para nuevos clones
│   ├── prisma/
│   │   ├── schema.prisma
│   │   ├── migrations/     ← SE SUBE a git
│   │   └── seed.js
│   └── src/
│       ├── index.js        ← punto de entrada del servidor
│       ├── routes/
│       ├── controllers/
│       └── services/
├── frontend/               ← Vue 3 + Vite + Tailwind
│   ├── src/
│   ├── public/
│   │   └── logo-mascot.png ← reemplázalo con el logo real
│   └── dist/               ← build de producción (no se sube)
└── scripts/
    └── package.js          ← genera el ZIP distribuible
```

---

## 5. Resolución de problemas

| Problema | Solución |
|---|---|
| `node` no se reconoce | Reinstala Node.js y reinicia la terminal. |
| Puerto 4000 en uso | Cambia `PORT=4000` en `backend/.env`. |
| Migraciones fallan | Borra `backend/dev.db` y ejecuta `INSTALAR.bat` de nuevo. |
| El frontend no carga estilos | `cd frontend && npm run build` (recompila). |
| Olvidé la contraseña admin | Borra `backend/dev.db` y reinstala (pierdes datos). |
