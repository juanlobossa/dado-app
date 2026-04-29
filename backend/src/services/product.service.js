const prisma = require('../config/db');
const { HttpError } = require('../middleware/error');

async function list({ q, categoryId, lowStock } = {}) {
  const where = { active: true };
  if (q) where.name = { contains: q };
  if (categoryId) where.categoryId = Number(categoryId);
  let products = await prisma.product.findMany({
    where,
    include: { category: true },
    orderBy: { name: 'asc' },
  });
  if (lowStock === true || lowStock === 'true') {
    products = products.filter((p) => p.stock <= p.lowStock);
  }
  return products;
}

async function getById(id) {
  const p = await prisma.product.findUnique({ where: { id }, include: { category: true } });
  if (!p) throw new HttpError(404, 'Producto no encontrado');
  return p;
}

async function create(data) {
  return prisma.product.create({ data, include: { category: true } });
}

async function update(id, data) {
  await getById(id);
  return prisma.product.update({ where: { id }, data, include: { category: true } });
}

async function remove(id) {
  await getById(id);
  return prisma.product.update({ where: { id }, data: { active: false } });
}

async function listCategories() {
  return prisma.category.findMany({ orderBy: { name: 'asc' } });
}

async function createCategory(name) {
  return prisma.category.upsert({ where: { name }, update: {}, create: { name } });
}

async function deleteCategory(id) {
  // Desvincular productos primero
  await prisma.product.updateMany({ where: { categoryId: id }, data: { categoryId: null } });
  return prisma.category.delete({ where: { id } });
}

module.exports = { list, getById, create, update, remove, listCategories, createCategory, deleteCategory };
