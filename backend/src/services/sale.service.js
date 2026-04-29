const prisma = require('../config/db');
const { HttpError } = require('../middleware/error');

function generateCode() {
  const ts = Date.now().toString().slice(-8);
  return `B-${ts}`;
}

/**
 * Crea una venta dentro de una transacción atómica:
 * - valida stock
 * - descuenta stock
 * - crea sale + items
 */
async function create({ items, paymentMethod, customerName, customerPhone, userId }) {
  if (!Array.isArray(items) || items.length === 0) {
    throw new HttpError(400, 'La venta requiere al menos un item');
  }
  return prisma.$transaction(async (tx) => {
    let total = 0;
    const productMap = new Map();

    for (const it of items) {
      const product = await tx.product.findUnique({ where: { id: Number(it.productId) } });
      if (!product || !product.active) throw new HttpError(404, `Producto ${it.productId} no existe`);
      const qty = Number(it.qty);
      if (!qty || qty <= 0) throw new HttpError(400, `Cantidad inválida para ${product.name}`);
      if (product.stock < qty) throw new HttpError(400, `Stock insuficiente para ${product.name}`);
      productMap.set(product.id, { product, qty });
      total += product.price * qty;
    }

    const sale = await tx.sale.create({
      data: {
        code: generateCode(),
        total,
        paymentMethod,
        userId,
        customerName: customerName || null,
        customerPhone: customerPhone || null,
        items: {
          create: Array.from(productMap.values()).map(({ product, qty }) => ({
            productId: product.id,
            name: product.name,
            price: product.price,
            qty,
            subtotal: product.price * qty,
          })),
        },
      },
      include: { items: true, user: { select: { id: true, name: true, email: true } } },
    });

    for (const { product, qty } of productMap.values()) {
      await tx.product.update({
        where: { id: product.id },
        data: { stock: { decrement: qty } },
      });
    }
    return { sale, productIds: Array.from(productMap.keys()) };
  }).then(async ({ sale, productIds }) => {
    // Sincronización de stock con Shopify (no bloqueante)
    // Se ejecuta fuera de la transacción para no alargarla.
    setImmediate(() => {
      try {
        const shopify = require('./shopify.service');
        shopify.syncStockBatch(productIds).then((r) => {
          if (r?.ok) {
            const failed = r.results?.filter((x) => !x.ok && x.reason !== 'sin-mapeo-shopify') || [];
            if (failed.length) console.warn('[shopify] fallos en sync de venta', failed);
          }
        }).catch((e) => console.warn('[shopify] error en sync de venta:', e.message));
      } catch (e) { console.warn('[shopify] no se pudo invocar sync:', e.message); }
    });
    return sale;
  });
}

async function list({ from, to, paymentMethod, userId, q } = {}) {
  const where = {};
  if (from || to) {
    where.createdAt = {};
    if (from) where.createdAt.gte = new Date(from);
    if (to) where.createdAt.lte = new Date(to);
  }
  if (paymentMethod) where.paymentMethod = paymentMethod;
  if (userId) where.userId = Number(userId);
  if (q) where.OR = [
    { code: { contains: q } },
    { customerName: { contains: q } },
  ];
  return prisma.sale.findMany({
    where,
    include: { items: true, user: { select: { id: true, name: true } } },
    orderBy: { createdAt: 'desc' },
    take: 500,
  });
}

async function getById(id) {
  const sale = await prisma.sale.findUnique({
    where: { id },
    include: { items: true, user: { select: { id: true, name: true, email: true } } },
  });
  if (!sale) throw new HttpError(404, 'Venta no encontrada');
  return sale;
}

module.exports = { create, list, getById };
