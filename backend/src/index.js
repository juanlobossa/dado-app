// ============================================================================
// Entrada principal del servidor Express
// ============================================================================
require('dotenv').config();
const express = require('express');
const cors = require('cors');
const path = require('path');
const fs = require('fs');

const routes = require('./routes');
const { errorHandler, notFoundHandler } = require('./middleware/error');

const app = express();
const PORT = process.env.PORT || 4000;
const UPLOAD_DIR = path.resolve(__dirname, '..', process.env.UPLOAD_DIR || 'uploads');

if (!fs.existsSync(UPLOAD_DIR)) {
  fs.mkdirSync(UPLOAD_DIR, { recursive: true });
}

app.use(cors({ origin: true, credentials: true }));
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));

// Archivos estáticos (imágenes subidas)
app.use('/uploads', express.static(UPLOAD_DIR));

// Health
app.get('/api/health', (_req, res) => res.json({ ok: true, ts: Date.now() }));

// API
app.use('/api', routes);

// Frontend build (modo producción "todo en uno")
// Si existe ../frontend/dist se sirve como estático, permitiendo desplegar
// el sistema desde un único proceso Node (útil en tablets / mini-PC del local).
const FRONTEND_DIST = path.resolve(__dirname, '..', '..', 'frontend', 'dist');
if (fs.existsSync(FRONTEND_DIST)) {
  app.use(express.static(FRONTEND_DIST));
  app.get(/^\/(?!api|uploads).*/, (_req, res) => {
    res.sendFile(path.join(FRONTEND_DIST, 'index.html'));
  });
  console.log(`📦 Sirviendo frontend desde ${FRONTEND_DIST}`);
}

// 404 + Error handler
app.use(notFoundHandler);
app.use(errorHandler);

app.listen(PORT, '0.0.0.0', () => {
  console.log(`🚀 Backend escuchando en http://0.0.0.0:${PORT} (accesible en la red local)`);
  // Inicializar scheduler de Shopify (pull periódico si está configurado)
  require('./services/shopify.scheduler')
    .reschedule()
    .catch((e) => console.warn('[shopify-scheduler] init falló:', e.message));
  // Inicializar scheduler de Eventos (14:00 CL)
  require('./services/event.scheduler').start();
});
