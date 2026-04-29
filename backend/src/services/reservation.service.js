const prisma = require('../config/db');
const email = require('./email.service');
const { HttpError } = require('../middleware/error');

function generateCode() {
  const ts = Date.now().toString().slice(-8);
  return `R-${ts}`;
}

const VALID_STATUS = ['PENDING', 'CONFIRMED', 'REJECTED', 'CANCELLED', 'COMPLETED'];

async function create(data) {
  const reservation = await prisma.reservation.create({
    data: {
      code: generateCode(),
      userId: data.userId || null,
      customerName: data.customerName,
      customerEmail: data.customerEmail,
      customerPhone: data.customerPhone || null,
      partySize: Number(data.partySize) || 2,
      date: new Date(data.date),
      durationMin: Number(data.durationMin) || 120,
      tableId: data.tableId ? Number(data.tableId) : null,
      notes: data.notes || null,
      status: 'PENDING',
    },
  });

  // Email al cliente (no bloqueante)
  email.send({
    to: reservation.customerEmail,
    subject: `Solicitud de reserva ${reservation.code}`,
    html: email.templates.reservationCreatedHtml(reservation),
    text: `Reserva ${reservation.code} solicitada para ${reservation.date}`,
  }).catch((e) => console.warn('No se pudo enviar email cliente:', e.message));

  // Email al admin
  if (process.env.ADMIN_EMAIL) {
    email.send({
      to: process.env.ADMIN_EMAIL,
      subject: `Nueva reserva ${reservation.code}`,
      html: email.templates.reservationAdminHtml(reservation),
    }).catch((e) => console.warn('No se pudo enviar email admin:', e.message));
  }

  return reservation;
}

async function list({ status, userId } = {}) {
  const where = {};
  if (status) where.status = status;
  if (userId) where.userId = Number(userId);
  return prisma.reservation.findMany({
    where,
    orderBy: { date: 'desc' },
    take: 500,
  });
}

async function getById(id) {
  const r = await prisma.reservation.findUnique({ where: { id } });
  if (!r) throw new HttpError(404, 'Reserva no encontrada');
  return r;
}

async function updateStatus(id, status, extra = {}) {
  if (!VALID_STATUS.includes(status)) throw new HttpError(400, 'Estado inválido');
  const data = { status };
  if (extra.tableId !== undefined) data.tableId = extra.tableId ? Number(extra.tableId) : null;
  if (extra.notes !== undefined) data.notes = extra.notes;
  const reservation = await prisma.reservation.update({ where: { id }, data });

  // Si confirmamos y hay mesa, marcarla como RESERVED con horario
  if (status === 'CONFIRMED' && reservation.tableId) {
    const end = new Date(new Date(reservation.date).getTime() + reservation.durationMin * 60000);
    await prisma.gameTable.update({
      where: { id: reservation.tableId },
      data: {
        status: 'RESERVED',
        startTime: reservation.date,
        endTime: end,
        customer: reservation.customerName,
        phone: reservation.customerPhone,
      },
    }).catch(() => null);
  }

  // Notificar al cliente
  email.send({
    to: reservation.customerEmail,
    subject: `Reserva ${reservation.code}: ${status}`,
    html: email.templates.reservationStatusHtml(reservation),
  }).catch((e) => console.warn('No se pudo enviar email status:', e.message));

  return reservation;
}

async function remove(id) {
  const existing = await prisma.reservation.findUnique({ where: { id } });
  if (!existing) throw new HttpError(404, 'Reserva no encontrada');
  // Si la reserva tenía mesa marcada como RESERVED, liberarla
  if (existing.tableId && existing.status === 'CONFIRMED') {
    await prisma.gameTable.update({
      where: { id: existing.tableId },
      data: { status: 'FREE', reservedFrom: null, reservedTo: null },
    }).catch(() => {});
  }
  return prisma.reservation.delete({ where: { id } });
}

module.exports = { create, list, getById, updateStatus, remove };
