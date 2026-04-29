// Helper para registrar logs de actividad (no bloquea si falla)
const prisma = require('../config/db');

async function logActivity({ userId, action, entity, entityId, meta }) {
  try {
    await prisma.activityLog.create({
      data: {
        userId: userId || null,
        action,
        entity: entity || null,
        entityId: entityId ? String(entityId) : null,
        meta: meta ? JSON.stringify(meta) : null,
      },
    });
  } catch (e) {
    console.warn('No se pudo registrar log:', e.message);
  }
}

module.exports = { logActivity };
