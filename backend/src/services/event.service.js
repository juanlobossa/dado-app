const prisma = require('../config/db');

async function list({ from, to } = {}) {
  const where = { active: true };
  if (from || to) {
    where.startAt = {};
    if (from) where.startAt.gte = new Date(from);
    if (to) where.startAt.lte = new Date(to);
  }
  return prisma.event.findMany({ where, orderBy: { startAt: 'asc' } });
}

async function create(data) {
  return prisma.event.create({
    data: {
      title: data.title,
      startAt: new Date(data.startAt),
      endAt: data.endAt ? new Date(data.endAt) : null,
      location: data.location || null,
      description: data.description || null,
      allDay: !!data.allDay,
      color: data.color || null,
    },
  });
}

async function update(id, data) {
  const patch = {};
  if (data.title) patch.title = data.title;
  if (data.startAt) patch.startAt = new Date(data.startAt);
  if (data.endAt !== undefined) patch.endAt = data.endAt ? new Date(data.endAt) : null;
  if (data.location !== undefined) patch.location = data.location || null;
  if (data.description !== undefined) patch.description = data.description || null;
  if (data.allDay !== undefined) patch.allDay = !!data.allDay;
  if (data.color !== undefined) patch.color = data.color || null;
  if (data.active !== undefined) patch.active = !!data.active;
  return prisma.event.update({ where: { id: Number(id) }, data: patch });
}

async function remove(id) {
  return prisma.event.update({ where: { id: Number(id) }, data: { active: false } });
}

async function upcomingOn(date) {
  const start = new Date(date); start.setHours(0,0,0,0);
  const end = new Date(date); end.setHours(23,59,59,999);
  return prisma.event.findMany({
    where: { active: true, startAt: { gte: start, lte: end } },
    orderBy: { startAt: 'asc' },
  });
}

module.exports = { list, create, update, remove, upcomingOn };
