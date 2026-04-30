const { z } = require('zod');
const path = require('path');
const fs = require('fs');
const { parse: parseCsv } = require('csv-parse/sync');
const prisma = require('../config/db');
const productService = require('../services/product.service');
const { logActivity } = require('../services/activity.service');

const productSchema = z.object({
  name: z.string().min(1),
  description: z.string().optional().nullable(),
  price: z.coerce.number().nonnegative(),
  cost: z.coerce.number().nonnegative().optional().nullable(),
  stock: z.coerce.number().int().nonnegative(),
  lowStock: z.coerce.number().int().nonnegative().optional(),
  categoryId: z.coerce.number().int().optional().nullable(),
});

const productUpdateSchema = productSchema.partial();

function fileToPath(req) {
  if (!req.file) return null;
  return `/uploads/${path.basename(req.file.path)}`;
}

async function list(req, res, next) {
  try {
    const items = await productService.list({
      q: req.query.q,
      categoryId: req.query.categoryId,
      lowStock: req.query.lowStock,
    });
    res.json(items);
  } catch (e) { next(e); }
}

async function get(req, res, next) {
  try { res.json(await productService.getById(Number(req.params.id))); } catch (e) { next(e); }
}

async function create(req, res, next) {
  try {
    const body = { ...req.body };
    if (body.categoryId === '' || body.categoryId === 'null') body.categoryId = null;
    const data = productSchema.parse(body);
    const image = fileToPath(req);
    const product = await productService.create({ ...data, image });
    await logActivity({ userId: req.user.id, action: 'CREATE', entity: 'Product', entityId: product.id });
    res.status(201).json(product);
  } catch (e) { next(e); }
}

async function update(req, res, next) {
  try {
    const id = Number(req.params.id);
    const body = { ...req.body };
    if (body.categoryId === '' || body.categoryId === 'null') body.categoryId = null;
    const data = productUpdateSchema.parse(body);
    const image = fileToPath(req);
    if (image) data.image = image;
    const product = await productService.update(id, data);
    await logActivity({ userId: req.user.id, action: 'UPDATE', entity: 'Product', entityId: id });
    res.json(product);
  } catch (e) { next(e); }
}

async function remove(req, res, next) {
  try {
    const id = Number(req.params.id);
    await productService.remove(id);
    await logActivity({ userId: req.user.id, action: 'DELETE', entity: 'Product', entityId: id });
    res.json({ ok: true });
  } catch (e) { next(e); }
}

async function listCategories(_req, res, next) {
  try { res.json(await productService.listCategories()); } catch (e) { next(e); }
}

async function createCategory(req, res, next) {
  try {
    const name = String(req.body.name || '').trim();
    if (!name) return res.status(400).json({ error: 'Nombre requerido' });
    res.status(201).json(await productService.createCategory(name));
  } catch (e) { next(e); }
}

async function deleteCategory(req, res, next) {
  try { await productService.deleteCategory(Number(req.params.id)); res.json({ ok: true }); } catch (e) { next(e); }
}

/**
 * Importa productos masivamente desde un CSV.
 * Columnas esperadas (encabezados): name, description, price, stock, lowStock, category
 * - 'category' por nombre; si no existe, se crea.
 * - Si ya existe un producto con el mismo nombre, se ACTUALIZA stock y price.
 */
async function importCsv(req, res, next) {
  try {
    if (!req.file) return res.status(400).json({ error: 'Archivo CSV requerido' });
    const content = fs.readFileSync(req.file.path, 'utf8');
    fs.unlink(req.file.path, () => {});
    const rows = parseCsv(content, {
      columns: true,
      skip_empty_lines: true,
      trim: true,
      bom: true,
      relax_column_count: true,
    });

    const results = { created: 0, updated: 0, errors: [] };

    for (const [i, row] of rows.entries()) {
      try {
        const name = (row.name || row.nombre || '').trim();
        if (!name) { results.errors.push({ row: i + 2, error: 'name vacío' }); continue; }
        const price = Number(row.price ?? row.precio ?? 0);
        const costRaw = row.cost ?? row.costo ?? row.neto ?? row.valorNeto;
        const cost = costRaw != null && costRaw !== '' ? Number(costRaw) : null;
        const stock = parseInt(row.stock ?? '0', 10) || 0;
        const lowStock = parseInt(row.lowStock ?? row.minimo ?? '5', 10) || 5;
        const description = (row.description || row.descripcion || '').toString().trim() || null;
        const categoryName = (row.category || row.categoria || '').trim();

        let categoryId = null;
        if (categoryName) {
          const cat = await prisma.category.upsert({
            where: { name: categoryName }, update: {}, create: { name: categoryName },
          });
          categoryId = cat.id;
        }

        const existing = await prisma.product.findFirst({ where: { name } });
        if (existing) {
          await prisma.product.update({
            where: { id: existing.id },
            data: { description, price, cost, stock, lowStock, categoryId, active: true },
          });
          results.updated++;
        } else {
          await prisma.product.create({
            data: { name, description, price, cost, stock, lowStock, categoryId },
          });
          results.created++;
        }
      } catch (rowErr) {
        results.errors.push({ row: i + 2, error: rowErr.message });
      }
    }

    await logActivity({ userId: req.user.id, action: 'IMPORT_CSV', entity: 'Product', meta: results });
    res.json(results);
  } catch (e) { next(e); }
}

module.exports = { list, get, create, update, remove, listCategories, createCategory, deleteCategory, importCsv };
