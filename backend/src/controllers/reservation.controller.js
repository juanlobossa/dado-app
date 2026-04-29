const { z } = require('zod');
const reservationService = require('../services/reservation.service');
const { logActivity } = require('../services/activity.service');

const createSchema = z.object({
  customerName: z.string().min(1),
  customerEmail: z.string().email(),
  customerPhone: z.string().optional().nullable(),
  partySize: z.coerce.number().int().min(1).max(50),
  date: z.string().min(1),
  durationMin: z.coerce.number().int().min(30).max(600).optional(),
  tableId: z.coerce.number().int().optional().nullable(),
  notes: z.string().optional().nullable(),
});

const updateSchema = z.object({
  status: z.enum(['PENDING', 'CONFIRMED', 'REJECTED', 'CANCELLED', 'COMPLETED']),
  tableId: z.coerce.number().int().optional().nullable(),
  notes: z.string().optional().nullable(),
});

async function create(req, res, next) {
  try {
    const data = createSchema.parse(req.body);
    // Si lo crea un cliente autenticado, asociar su userId
    const userId = req.user?.role === 'CLIENT' ? req.user.id : null;
    const r = await reservationService.create({ ...data, userId });
    await logActivity({ userId: req.user?.id, action: 'CREATE', entity: 'Reservation', entityId: r.id });
    res.status(201).json(r);
  } catch (e) { next(e); }
}

async function list(req, res, next) {
  try {
    // CLIENT solo ve sus propias reservas
    const filter = { ...req.query };
    if (req.user.role === 'CLIENT') filter.userId = req.user.id;
    res.json(await reservationService.list(filter));
  } catch (e) { next(e); }
}

async function get(req, res, next) {
  try {
    const r = await reservationService.getById(Number(req.params.id));
    if (req.user.role === 'CLIENT' && r.userId !== req.user.id) {
      return res.status(403).json({ error: 'No autorizado' });
    }
    res.json(r);
  } catch (e) { next(e); }
}

async function updateStatus(req, res, next) {
  try {
    const id = Number(req.params.id);
    const data = updateSchema.parse(req.body);
    const r = await reservationService.updateStatus(id, data.status, data);
    await logActivity({ userId: req.user.id, action: 'UPDATE', entity: 'Reservation', entityId: id, meta: { status: data.status } });
    res.json(r);
  } catch (e) { next(e); }
}

async function remove(req, res, next) {
  try {
    const id = Number(req.params.id);
    await reservationService.remove(id);
    await logActivity({ userId: req.user.id, action: 'DELETE', entity: 'Reservation', entityId: id });
    res.json({ ok: true });
  } catch (e) { next(e); }
}

module.exports = { create, list, get, updateStatus, remove };
