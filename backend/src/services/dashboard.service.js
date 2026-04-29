const prisma = require('../config/db');

function startOfDay(d) { const x = new Date(d); x.setHours(0,0,0,0); return x; }
function addDays(d, n) { const x = new Date(d); x.setDate(x.getDate()+n); return x; }

async function summary() {
  const today = startOfDay(new Date());
  const tomorrow = addDays(today, 1);
  const monthStart = new Date(today.getFullYear(), today.getMonth(), 1);

  const [salesToday, salesMonth, productsCount, lowStockProducts, tables] = await Promise.all([
    prisma.sale.aggregate({ _sum: { total: true }, _count: true, where: { createdAt: { gte: today, lt: tomorrow } } }),
    prisma.sale.aggregate({ _sum: { total: true }, _count: true, where: { createdAt: { gte: monthStart } } }),
    prisma.product.count({ where: { active: true } }),
    prisma.product.findMany({
      where: { active: true },
      orderBy: { stock: 'asc' },
    }),
    prisma.gameTable.findMany(),
  ]);

  const lowStock = lowStockProducts.filter((p) => p.stock <= p.lowStock).slice(0, 10);

  return {
    today: {
      total: salesToday._sum.total || 0,
      count: salesToday._count || 0,
    },
    month: {
      total: salesMonth._sum.total || 0,
      count: salesMonth._count || 0,
    },
    products: { total: productsCount, lowStockCount: lowStock.length },
    tables: {
      total: tables.length,
      free: tables.filter((t) => t.status === 'FREE').length,
      occupied: tables.filter((t) => t.status === 'OCCUPIED').length,
      reserved: tables.filter((t) => t.status === 'RESERVED').length,
    },
    lowStock,
  };
}

/** Ventas por día en los últimos N días. */
async function salesByDay(days = 14) {
  const from = startOfDay(addDays(new Date(), -days + 1));
  const sales = await prisma.sale.findMany({
    where: { createdAt: { gte: from } },
    select: { total: true, createdAt: true },
  });
  const map = new Map();
  for (let i = 0; i < days; i++) {
    const d = addDays(from, i);
    map.set(d.toISOString().slice(0, 10), { date: d.toISOString().slice(0, 10), total: 0, count: 0 });
  }
  for (const s of sales) {
    const key = s.createdAt.toISOString().slice(0, 10);
    if (map.has(key)) {
      const m = map.get(key);
      m.total += s.total;
      m.count += 1;
    }
  }
  return Array.from(map.values());
}

/** Ventas por mes (últimos 12). */
async function salesByMonth() {
  const now = new Date();
  const from = new Date(now.getFullYear(), now.getMonth() - 11, 1);
  const sales = await prisma.sale.findMany({
    where: { createdAt: { gte: from } },
    select: { total: true, createdAt: true },
  });
  const out = [];
  for (let i = 0; i < 12; i++) {
    const d = new Date(from.getFullYear(), from.getMonth() + i, 1);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    out.push({ month: key, total: 0, count: 0 });
  }
  const idx = new Map(out.map((o, i) => [o.month, i]));
  for (const s of sales) {
    const d = s.createdAt;
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    if (idx.has(key)) {
      out[idx.get(key)].total += s.total;
      out[idx.get(key)].count += 1;
    }
  }
  return out;
}

/** Top productos vendidos por cantidad. */
async function topProducts(limit = 5) {
  const grouped = await prisma.saleItem.groupBy({
    by: ['productId', 'name'],
    _sum: { qty: true, subtotal: true },
    orderBy: { _sum: { qty: 'desc' } },
    take: limit,
  });
  return grouped.map((g) => ({
    productId: g.productId,
    name: g.name,
    qty: g._sum.qty || 0,
    revenue: g._sum.subtotal || 0,
  }));
}

module.exports = { summary, salesByDay, salesByMonth, topProducts };
