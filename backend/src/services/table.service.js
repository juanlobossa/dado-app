const prisma = require('../config/db');
const { HttpError } = require('../middleware/error');

const VALID_STATUS = ['FREE', 'OCCUPIED', 'RESERVED'];

// ---- Floor plan ----
async function getActivePlan() {
  let plan = await prisma.floorPlan.findFirst({
    where: { active: true },
    include: { tables: { orderBy: { id: 'asc' } } },
    orderBy: { createdAt: 'desc' },
  });
  if (!plan) {
    plan = await prisma.floorPlan.create({
      data: { name: 'Plano principal', active: true },
      include: { tables: true },
    });
  }
  return plan;
}

async function setPlanImage(image) {
  const plan = await getActivePlan();
  return prisma.floorPlan.update({ where: { id: plan.id }, data: { image } });
}

// ---- Tables ----
async function listTables() {
  return prisma.gameTable.findMany({ orderBy: { id: 'asc' } });
}

async function createTable(data) {
  const plan = await getActivePlan();
  if (data.status && !VALID_STATUS.includes(data.status)) {
    throw new HttpError(400, 'Estado inválido');
  }
  return prisma.gameTable.create({
    data: {
      name: data.name,
      status: data.status || 'FREE',
      x: Number(data.x ?? 50),
      y: Number(data.y ?? 50),
      startTime: data.startTime ? new Date(data.startTime) : null,
      endTime: data.endTime ? new Date(data.endTime) : null,
      customer: data.customer || null,
      phone: data.phone || null,
      notes: data.notes || null,
      floorPlanId: plan.id,
    },
  });
}

async function updateTable(id, data) {
  const exists = await prisma.gameTable.findUnique({ where: { id } });
  if (!exists) throw new HttpError(404, 'Mesa no encontrada');
  if (data.status && !VALID_STATUS.includes(data.status)) {
    throw new HttpError(400, 'Estado inválido');
  }
  const patch = { ...data };
  if (patch.startTime !== undefined) patch.startTime = patch.startTime ? new Date(patch.startTime) : null;
  if (patch.endTime !== undefined) patch.endTime = patch.endTime ? new Date(patch.endTime) : null;
  if (patch.x !== undefined) patch.x = Number(patch.x);
  if (patch.y !== undefined) patch.y = Number(patch.y);
  return prisma.gameTable.update({ where: { id }, data: patch });
}

async function deleteTable(id) {
  return prisma.gameTable.delete({ where: { id } });
}

/**
 * Devuelve mesas con notificaciones (uso próximo a iniciar/terminar).
 * thresholdMin: minutos de anticipación para alertas.
 */
async function getNotifications(thresholdMin = 15) {
  const tables = await prisma.gameTable.findMany({
    where: { OR: [{ status: 'OCCUPIED' }, { status: 'RESERVED' }] },
  });
  const now = Date.now();
  const ms = thresholdMin * 60 * 1000;
  const alerts = [];
  for (const t of tables) {
    if (t.startTime && t.status === 'RESERVED') {
      const diff = new Date(t.startTime).getTime() - now;
      if (diff > 0 && diff <= ms) {
        alerts.push({ tableId: t.id, name: t.name, type: 'STARTING_SOON', minutes: Math.round(diff / 60000), at: t.startTime });
      } else if (diff <= 0 && Math.abs(diff) <= ms) {
        alerts.push({ tableId: t.id, name: t.name, type: 'STARTED', minutes: 0, at: t.startTime });
      }
    }
    if (t.endTime && t.status === 'OCCUPIED') {
      const diff = new Date(t.endTime).getTime() - now;
      if (diff > 0 && diff <= ms) {
        alerts.push({ tableId: t.id, name: t.name, type: 'ENDING_SOON', minutes: Math.round(diff / 60000), at: t.endTime });
      } else if (diff <= 0) {
        alerts.push({ tableId: t.id, name: t.name, type: 'OVERDUE', minutes: Math.round(Math.abs(diff) / 60000), at: t.endTime });
      }
    }
  }
  return alerts;
}

module.exports = {
  getActivePlan, setPlanImage,
  listTables, createTable, updateTable, deleteTable,
  getNotifications,
};
