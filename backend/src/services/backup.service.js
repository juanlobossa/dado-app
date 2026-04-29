// ============================================================================
// Servicio de Backup / Restore para SQLite
// ============================================================================
const fs = require('fs');
const path = require('path');
const prisma = require('../config/db');

const BACKEND_DIR = path.resolve(__dirname, '..', '..');
const BACKUP_DIR = path.resolve(BACKEND_DIR, process.env.BACKUP_DIR || 'backups');

if (!fs.existsSync(BACKUP_DIR)) fs.mkdirSync(BACKUP_DIR, { recursive: true });

/** Devuelve la ruta absoluta del archivo SQLite actual. */
function getDbPath() {
  // DATABASE_URL = "file:./dev.db"
  const url = process.env.DATABASE_URL || 'file:./dev.db';
  const rel = url.replace(/^file:/, '');
  return path.resolve(BACKEND_DIR, rel.startsWith('./') ? rel : './' + rel);
}

/**
 * Genera un snapshot del archivo SQLite, lo escribe a /backups con timestamp,
 * y retorna { filename, path, size }.
 */
async function createBackup() {
  // Forzar checkpoint para que el WAL se persista al .db principal
  try { await prisma.$executeRawUnsafe('PRAGMA wal_checkpoint(FULL);'); } catch (_) { /* ignore */ }

  const dbPath = getDbPath();
  if (!fs.existsSync(dbPath)) throw Object.assign(new Error('Base de datos no encontrada'), { status: 500 });

  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const filename = `backup-${stamp}.db`;
  const dest = path.join(BACKUP_DIR, filename);
  fs.copyFileSync(dbPath, dest);
  const stat = fs.statSync(dest);
  return { filename, path: dest, size: stat.size, createdAt: new Date().toISOString() };
}

function listBackups() {
  return fs.readdirSync(BACKUP_DIR)
    .filter((f) => f.endsWith('.db'))
    .map((f) => {
      const p = path.join(BACKUP_DIR, f);
      const stat = fs.statSync(p);
      return { filename: f, size: stat.size, createdAt: stat.mtime.toISOString() };
    })
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

function getBackupPath(filename) {
  // Evitar path traversal
  const safe = path.basename(filename);
  const p = path.join(BACKUP_DIR, safe);
  if (!fs.existsSync(p)) throw Object.assign(new Error('Backup no existe'), { status: 404 });
  return p;
}

/**
 * Restaura un backup subido por el admin.
 * IMPORTANTE: el backend debe reiniciarse (o reconectar Prisma) tras la restauración.
 * El cliente Prisma se desconecta para liberar el archivo antes de copiar.
 */
async function restoreFromFile(uploadedPath) {
  if (!fs.existsSync(uploadedPath)) throw new Error('Archivo no encontrado');

  // Crear snapshot previo por seguridad
  const safetyBackup = await createBackup().catch(() => null);

  const dbPath = getDbPath();
  await prisma.$disconnect();

  // En Windows, esperar un momento a que se libere el archivo
  await new Promise((r) => setTimeout(r, 200));

  // Eliminar archivos auxiliares WAL/SHM si existen
  for (const ext of ['', '-journal', '-wal', '-shm']) {
    const p = dbPath + ext;
    if (fs.existsSync(p) && ext !== '') {
      try { fs.unlinkSync(p); } catch (_) { /* ignore */ }
    }
  }
  fs.copyFileSync(uploadedPath, dbPath);
  return { ok: true, restored: path.basename(uploadedPath), safetyBackup: safetyBackup?.filename };
}

module.exports = { createBackup, listBackups, getBackupPath, restoreFromFile, BACKUP_DIR };
