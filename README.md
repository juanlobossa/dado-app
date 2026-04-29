# 🎲 La Posada del Dado

Sistema de gestión completo para una tienda de juegos de mesa con **dashboard administrativo, punto de venta, control de mesas con plano interactivo, reportes y notificaciones**.

Stack: **Vue 3 + Vite + Tailwind + Pinia** (frontend) · **Node.js + Express + Prisma + SQLite + JWT** (backend).

---

## 🚀 Puesta en marcha rápida

Necesitas **Node.js 18+**.

### 1) Backend

```bash
cd backend
npm install
npm run prisma:generate
npm run prisma:migrate    # crea SQLite (dev.db) con migraciones
npm run seed              # carga usuarios, categorías, productos, mesas demo
npm run dev               # http://localhost:4000
```

> Atajo: `npm run init` ejecuta migrate + seed en un solo paso.

### 2) Frontend

En otra terminal:

```bash
cd frontend
npm install
npm run dev               # http://localhost:5173
```

Abre **http://localhost:5173**.

### 🔑 Credenciales de prueba

| Rol | Email | Password |
|-----|-------|----------|
| Administrador | `admin@La Posada del Dado.com` | `admin123` |
| Vendedor | `vendedor@La Posada del Dado.com` | `vendedor123` |

---

## 📁 Estructura del proyecto

```
posada-del-dado/
├── backend/
│   ├── prisma/
│   │   ├── schema.prisma         # Modelos: User, Product, Sale, GameTable, FloorPlan...
│   │   └── seed.js               # Datos de prueba
│   ├── src/
│   │   ├── index.js              # Entrada Express
│   │   ├── config/db.js          # Cliente Prisma único
│   │   ├── middleware/
│   │   │   ├── auth.js           # JWT + requireRole
│   │   │   ├── error.js          # Error handler centralizado + HttpError
│   │   │   └── upload.js         # Multer (imágenes 5MB max)
│   │   ├── controllers/          # Validan input y delegan en services
│   │   ├── services/             # Lógica de negocio (transacciones, reglas)
│   │   └── routes/               # Definición de endpoints REST
│   ├── uploads/                  # Imágenes subidas
│   └── .env                      # PORT, DATABASE_URL, JWT_SECRET
└── frontend/
    ├── src/
    │   ├── api/axios.js          # Cliente HTTP con interceptor JWT
    │   ├── stores/               # Pinia: auth, cart, ui (dark), notif
    │   ├── router/               # Rutas + guards de auth y roles
    │   ├── layouts/              # DashboardLayout (sidebar + topbar)
    │   ├── components/           # KpiCard, Modal, Toasts, NavLink, NotificationsBell
    │   ├── views/                # Login, Dashboard, Products, Sales, SalesHistory, Tables, Users, Logs
    │   └── utils/pdf.js          # Generación de boleta jsPDF
    ├── tailwind.config.js
    └── vite.config.js            # Proxy /api y /uploads → :4000
```

---

## 🧠 Decisiones técnicas

### Arquitectura por capas (backend)
- **Routes** definen los endpoints y aplican middlewares (auth, validación de roles).
- **Controllers** reciben/validan input (zod), responden HTTP y registran logs de actividad.
- **Services** encapsulan reglas de negocio (transacciones de venta con descuento atómico de stock, validaciones de mesa, agregaciones de dashboard, etc.).
- **Prisma** como ORM (un único `PrismaClient` global para evitar fugas de conexiones).

Esto cumple **separación de responsabilidades** y deja el dominio testeable independientemente de Express.

### Autenticación y autorización
- **JWT** con expiración configurable (`JWT_EXPIRES_IN`).
- Middleware `authRequired` valida el token; `requireRole(...roles)` autoriza por rol.
- Guards en el router de Vue replican la protección en cliente.
- En el frontend, axios incluye el token automáticamente y al recibir 401 dispara `auth.logout()` (sesión expirada).

### Validación
- **zod** en cada controlador (no en services), evitando que datos inválidos lleguen a la lógica de negocio.
- En frontend se validan formularios HTML5 (`required`, `min`, etc.) y se muestran errores del backend en toasts.

### Ventas: integridad transaccional
La creación de venta usa `prisma.$transaction(async tx => { ... })`:
1. Verifica existencia y stock de cada producto.
2. Crea `Sale` + `SaleItem`.
3. Decrementa stock con `decrement`.
Si algo falla, **toda la operación se revierte**. Esto garantiza que nunca queden ventas sin stock descontado o stock descontado sin venta.

### Mesas y plano interactivo (feature principal)
- Una `FloorPlan` con imagen de fondo (subida vía Multer) y N `GameTable`.
- Cada mesa guarda `(x, y)` y el frontend implementa **drag & drop nativo** (mouse + touch) sobre un `<div>` posicionado absolutamente. Al soltar se hace `PUT /tables/:id` con la nueva posición.
- Color dinámico: 🟢 Libre · 🔴 Ocupada · 🟡 Reservada (clases Tailwind condicionales).
- Click en la mesa → modal para editar estado, horario, cliente y notas.

### Notificaciones de mesas
- Endpoint `GET /tables/notifications/list?threshold=15` devuelve alertas calculadas en backend para mesas con `startTime`/`endTime` próximos.
- El frontend hace **polling cada 30s** (store `notif`) y muestra una campana con badge en el topbar.

### WhatsApp (preparado para integración real)
`whatsapp.service.js` define un patrón **Adapter**:
```js
class ConsoleWhatsAppAdapter { async send({ to, message }) { console.log(...); } }
const adapter = new ConsoleWhatsAppAdapter();
```
Para integrar Twilio o Meta Cloud API basta con crear `TwilioAdapter` con la misma firma e intercambiar la línea `const adapter = ...`. Los controllers no cambian.

### Boleta PDF
`utils/pdf.js` usa **jsPDF + jspdf-autotable** para generar boletas en cliente sin dependencia externa. El mismo helper se reutiliza en el POS y en "reimprimir" desde el historial.

### Dashboard
- Endpoint `summary` agrega KPIs (ventas hoy/mes, productos, stock crítico, mesas).
- `sales-by-day`, `sales-by-month` y `top-products` alimentan los gráficos (**Chart.js + vue-chartjs**).

### UI/UX
- **TailwindCSS** con paleta `brand` morada profesional, `darkMode: 'class'`.
- **Modo oscuro** persistente en `localStorage`.
- Sidebar colapsable, topbar con avatar/iniciales, badge de notificaciones, toasts no intrusivos.
- Layout responsive (grid adaptativo, sidebar plegable en móvil).

### Seguridad básica implementada
- Hash bcrypt (10 rondas) para contraseñas.
- JWT con secret en `.env` (no hardcodeado).
- CORS habilitado solo para el origen del frontend.
- Multer con whitelist de extensiones y límite de 5MB.
- Soft delete en usuarios (no se rompen ventas históricas).
- Sanitización implícita por Prisma (consultas parametrizadas).

### Logs de actividad
Cada operación crítica (login, create/update/delete, envío WhatsApp) se registra en `ActivityLog` para auditoría. El admin puede consultarlos en `/logs`.

---

## 🧪 Datos de prueba (seed)

- 2 usuarios (Admin + Vendedor)
- 6 categorías (Estrategia, Familiar, Party, Cartas, Rol, Cooperativos)
- 10 productos con distinto stock (algunos en bajo stock para probar alertas)
- 1 plano + 6 mesas con estados variados

Para resetear: `npm run prisma:reset` (borra dev.db) y luego `npm run seed`.

---

## 🎯 Funcionalidades cubiertas vs. requerimiento

| Requisito | Estado |
|---|---|
| Auth + roles ADMIN/SELLER | ✅ |
| CRUD productos + imagen + stock + alerta | ✅ |
| Carrito + venta + métodos de pago + boleta PDF + historial con filtros | ✅ |
| Dashboard con gráficos | ✅ (Chart.js: line, bar, doughnut) |
| Plano interactivo + mesas draggables persistentes + estados/horario | ✅ |
| Notificaciones de mesas próximas | ✅ (polling cada 30s) |
| WhatsApp simulado con estructura para API real | ✅ (patrón Adapter) |
| Arquitectura por capas, validación, manejo de errores | ✅ |
| Modo oscuro | ✅ Bonus |
| Logs de actividad | ✅ Bonus |
| Sistema de reservas (vía estado RESERVED + horario) | ✅ Bonus |

---

## 🛠️ Scripts útiles

**Backend:**
- `npm run dev` — servidor con nodemon
- `npm run prisma:reset` — reinicia DB
- `npm run seed` — recarga datos de prueba

**Frontend:**
- `npm run dev` — Vite con HMR
- `npm run build` — build de producción

---

## ➕ Funcionalidades extendidas

### 💵 Calculador de vuelto (POS)
Cuando el método de pago es **Efectivo**, aparece un panel para ingresar el dinero recibido. Calcula el vuelto en tiempo real, ofrece denominaciones rápidas comunes en CLP ($1.000, $2.000, $5.000, $10.000, $20.000), y bloquea el cobro si el monto recibido es insuficiente. El detalle se imprime en la boleta PDF.

### 📥 Importación masiva de productos por CSV
Botón **"Importar CSV"** en la vista de Productos (admin). Acepta encabezados en español o inglés:

```csv
name,description,price,stock,lowStock,category
Catan,Juego de estrategia y comercio,45990,12,5,Estrategia
Carcassonne,Construye territorios,39990,8,5,Estrategia
```

- Si el producto existe (mismo nombre) se **actualiza**, si no se **crea**.
- Categorías nuevas se crean automáticamente.
- Devuelve resumen con `created / updated / errors`.
- También hay un botón **Plantilla** para descargar un CSV de ejemplo.

### 👥 Rol CLIENT (clientes finales)
Nuevo rol con permisos limitados:
- ✅ Ve el plano y el estado de mesas (solo lectura, no puede arrastrarlas)
- ✅ Solicita reservas mediante formulario
- ✅ Ve el historial de **sus** reservas
- ❌ No accede a productos, ventas, dashboard, ni edita mesas

Hay **auto-registro** desde el login (tab "Crear cuenta") y los admin pueden crear clientes manualmente.

### 📅 Reservas con notificación por email
- Cuando un cliente solicita una reserva, se envían dos emails: uno al cliente con el código de reserva, y otro al admin (`ADMIN_EMAIL` en .env).
- El admin/vendedor cambia el estado (`PENDING → CONFIRMED / REJECTED / CANCELLED / COMPLETED`) y se notifica nuevamente al cliente.
- Si la reserva se confirma con una mesa asignada, esa mesa se marca automáticamente como `RESERVED` con el horario.
- **Configuración SMTP** en `backend/.env`:
  ```
  SMTP_HOST=smtp.gmail.com
  SMTP_PORT=587
  SMTP_USER=tu@gmail.com
  SMTP_PASS=app-password
  SMTP_FROM="La Posada del Dado <no-reply@La Posada del Dado.cl>"
  ADMIN_EMAIL=admin@La Posada del Dado.cl
  ```
  Si `SMTP_HOST` está vacío, los emails se simulan en consola (igual que WhatsApp).

### 💾 Backups de la base de datos
Vista admin en `/backups`:
- Botón **"Crear backup ahora"** → genera un snapshot timestamped del archivo SQLite en `backend/backups/`.
- Lista de backups con fecha y tamaño, **descargables** con un clic.
- **Restaurar** subiendo un archivo `.db`. Antes de restaurar se hace un snapshot de seguridad automático. Recomendado reiniciar el backend tras restaurar.
- Implementado con `prisma.$disconnect()` + checkpoint WAL para garantizar consistencia.

### 🛍️ Stub de integración Shopify
Vista admin en `/shopify`:
- Configura `shop`, `accessToken` y `apiVersion` (se persiste en tabla `Setting`).
- Botón **"Probar listado"** → llama al endpoint Admin REST de Shopify y muestra los productos remotos.
- Botón **"Importar a inventario local"** → trae productos desde Shopify y los crea/actualiza en SQLite.
- El servicio `shopify.service.js` usa el patrón Adapter: si no hay credenciales, devuelve datos simulados.
- **Para activar**: completa las credenciales (en `.env` o desde la UI) y la integración usa `fetch` nativo (no requiere `@shopify/shopify-api`, aunque puedes instalarla si quieres operaciones más complejas).

### 🛡️ Seguridad reforzada
- `JWT_SECRET` debe rotarse en producción.
- Backups con path traversal prevention (`path.basename`).
- Restore crea snapshot de seguridad antes de sobrescribir.
- Los endpoints de backup, shopify, users, logs requieren rol `ADMIN`.
- El cliente solo ve sus propias reservas (filtrado en backend, no solo en UI).

---

## 📦 Empaquetado e instalación en un local físico (tablet Samsung)

El sistema está pensado para correr en una **PC o mini-PC del local** sirviendo el frontend y el backend desde un solo proceso Node, y que los tablets/smartphones del staff y clientes se conecten vía WiFi local como una **PWA instalable**.

### 1. Generar el paquete de release

```powershell
cd posada-del-dado
npm run build       # construye frontend/dist con PWA
npm run package     # crea release/posada-del-dado-<timestamp>/
```

Esto produce una carpeta autocontenida con:
- `backend/` (sin node_modules ni la BD)
- `frontend/dist/` (build estático servido por el backend)
- `INSTALAR.md` con instrucciones
- `INICIAR.bat` para arranque con doble clic en Windows

Comprime esa carpeta y cópiala al PC del local.

### 2. Instalación en el PC del local (Windows)

```powershell
cd posada-del-dado-2026-04-29T18-33\backend
npm install --omit=dev
npx prisma migrate deploy
node prisma/seed.js          # solo la primera vez
npm start                    # http://localhost:4000
```

O simplemente doble-clic en `INICIAR.bat`.

> 💡 Para que arranque solo al encender la PC, usa **pm2-windows-startup** o **NSSM**. Ej:
> ```
> npm install -g pm2 pm2-windows-startup
> pm2 start backend/src/index.js --name La Posada del Dado
> pm2 save
> pm2-startup install
> ```

### 3. Instalar en un tablet Samsung como app

1. Conecta el tablet a la **misma red WiFi** que el PC del local.
2. Averigua la IP local del PC: `ipconfig` (busca IPv4, ej. `192.168.1.50`).
3. Abre **Chrome o Samsung Internet** en el tablet → `http://192.168.1.50:4000`.
4. Toca el menú ⋮ → **"Instalar app"** o **"Añadir a pantalla de inicio"**.
5. La app aparecerá con el ícono 🎲 La Posada del Dado como una **app nativa** (modo standalone, sin barra del navegador).

> Esto es una **PWA** (Progressive Web App). Funciona offline para activos estáticos gracias al service worker generado por `vite-plugin-pwa`. Las llamadas a la API requieren conexión.

### 4. (Opcional) APK real con Capacitor

Si prefieres un instalador `.apk` real:

```bash
cd frontend
npm install -D @capacitor/cli @capacitor/core @capacitor/android
npx cap init "La Posada del Dado" "cl.La Posada del Dado.app" --web-dir dist
npx cap add android
npx cap sync
npx cap open android   # abre Android Studio → Build → APK
```

Esto envuelve la PWA como app Android nativa firmable. Requiere Android Studio instalado.

---

## 🗺️ Próximos pasos sugeridos (no incluidos)

- Tests automatizados (Vitest + Supertest)
- WebSockets para refresco en tiempo real de mesas (en lugar de polling)
- Integración real WhatsApp Cloud API (basta con un nuevo Adapter)
- Multi-tenant / multi-tienda
- Reportes exportables (Excel)

