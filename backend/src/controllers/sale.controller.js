const { z } = require('zod');
const saleService = require('../services/sale.service');
const { logActivity } = require('../services/activity.service');

// Métodos de pago habituales en Chile
const PAYMENT_METHODS = ['CASH', 'DEBIT', 'CREDIT', 'TRANSFER', 'WEBPAY'];

const saleSchema = z.object({
  paymentMethod: z.enum(PAYMENT_METHODS),
  customerName: z.string().optional().nullable(),
  customerPhone: z.string().optional().nullable(),
  items: z.array(z.object({
    productId: z.coerce.number().int().positive(),
    qty: z.coerce.number().int().positive(),
  })).min(1),
});

async function create(req, res, next) {
  try {
    const data = saleSchema.parse(req.body);
    const sale = await saleService.create({ ...data, userId: req.user.id });
    await logActivity({ userId: req.user.id, action: 'CREATE', entity: 'Sale', entityId: sale.id, meta: { total: sale.total } });
    res.status(201).json(sale);
  } catch (e) { next(e); }
}

async function list(req, res, next) {
  try { res.json(await saleService.list(req.query)); } catch (e) { next(e); }
}

async function get(req, res, next) {
  try { res.json(await saleService.getById(Number(req.params.id))); } catch (e) { next(e); }
}

module.exports = { create, list, get };
