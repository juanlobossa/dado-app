// =============================================================================
// Servicio MagicCard - inventario propio de cartas Magic.
// =============================================================================
const prisma = require('../config/db');
const scryfall = require('./scryfall.service');

const VALID_CONDITIONS = ['NM', 'LP', 'MP', 'HP', 'DMG'];

function normalizeCondition(c) {
  if (!c) return 'NM';
  const up = String(c).trim().toUpperCase();
  // tolerancias comunes
  const map = { 'NEAR MINT': 'NM', 'LIGHTLY PLAYED': 'LP', 'MODERATELY PLAYED': 'MP', PL: 'LP', 'PLAYED': 'MP', 'HEAVILY PLAYED': 'HP', 'DAMAGED': 'DMG' };
  if (map[up]) return map[up];
  return VALID_CONDITIONS.includes(up) ? up : 'NM';
}

function parseFoil(v) {
  if (typeof v === 'boolean') return v;
  if (v == null) return false;
  const s = String(v).trim().toLowerCase();
  return ['1', 'true', 'yes', 'foil', 'sí', 'si'].includes(s);
}

function buildSnapshot(card) {
  return {
    scryfallId: card.scryfallId,
    oracleId: card.oracleId,
    name: card.name,
    setCode: card.setCode,
    setName: card.setName,
    collectorNumber: card.collectorNumber,
    rarity: card.rarity,
    manaCost: card.manaCost,
    typeLine: card.typeLine,
    oracleText: card.oracleText,
    imageUrl: card.imageUrl,
    imageUrlSmall: card.imageUrlSmall,
    priceUsd: card.priceUsd,
  };
}

// Lista paginada del inventario, con filtros básicos.
async function list({ q, set, foil, page = 1, pageSize = 50 } = {}) {
  const where = {};
  if (q) where.name = { contains: q };
  if (set) where.setCode = String(set).toLowerCase();
  if (foil === true || foil === false) where.foil = foil;
  const [items, total] = await Promise.all([
    prisma.magicCard.findMany({
      where,
      orderBy: [{ name: 'asc' }, { setCode: 'asc' }],
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
    prisma.magicCard.count({ where }),
  ]);
  return { items, total, page, pageSize };
}

async function summary() {
  const [totalRows, qty, distinct] = await Promise.all([
    prisma.magicCard.count(),
    prisma.magicCard.aggregate({ _sum: { quantity: true } }),
    prisma.magicCard.findMany({ select: { oracleId: true, name: true } }),
  ]);
  const distinctNames = new Set(distinct.map((d) => d.oracleId || d.name)).size;
  return {
    rows: totalRows,
    totalQuantity: qty._sum.quantity || 0,
    distinctCards: distinctNames,
  };
}

// Añade (o suma cantidad si ya existe la misma variante).
async function addOrIncrement({ scryfallId, quantity = 1, foil = false, condition = 'NM', lang = 'en', priceClp = null, notes = null }, { card } = {}) {
  if (!scryfallId) throw new Error('scryfallId requerido');
  const data = card || await scryfall.getById(scryfallId);
  if (!data) throw new Error('Carta no encontrada en Scryfall');
  const cond = normalizeCondition(condition);
  const lng = (lang || data.lang || 'en').toLowerCase();
  const isFoil = !!foil;
  const snap = buildSnapshot(data);

  const existing = await prisma.magicCard.findUnique({
    where: { scryfallId_foil_condition_lang: { scryfallId, foil: isFoil, condition: cond, lang: lng } },
  });
  if (existing) {
    return prisma.magicCard.update({
      where: { id: existing.id },
      data: {
        quantity: existing.quantity + Number(quantity || 1),
        priceUsd: snap.priceUsd ?? existing.priceUsd,
        priceClp: priceClp ?? existing.priceClp,
        notes: notes ?? existing.notes,
        imageUrl: snap.imageUrl ?? existing.imageUrl,
        imageUrlSmall: snap.imageUrlSmall ?? existing.imageUrlSmall,
      },
    });
  }
  return prisma.magicCard.create({
    data: {
      ...snap,
      lang: lng,
      foil: isFoil,
      condition: cond,
      quantity: Number(quantity || 1),
      priceClp,
      notes,
    },
  });
}

async function update(id, patch) {
  const data = {};
  if (patch.quantity != null) data.quantity = Math.max(0, Number(patch.quantity));
  if (patch.priceClp != null) data.priceClp = Number(patch.priceClp) || null;
  if (patch.condition) data.condition = normalizeCondition(patch.condition);
  if (patch.notes !== undefined) data.notes = patch.notes;
  return prisma.magicCard.update({ where: { id: Number(id) }, data });
}

async function remove(id) {
  return prisma.magicCard.delete({ where: { id: Number(id) } });
}

// ---------------------------- IMPORT CSV --------------------------------------
// Encabezados aceptados (case-insensitive, también acepta varias variantes).
const HEADER_ALIASES = {
  quantity: ['quantity', 'qty', 'count', 'cantidad'],
  name: ['name', 'card', 'card name', 'nombre'],
  setCode: ['set', 'set code', 'edition', 'edicion', 'edición'],
  collectorNumber: ['collector number', 'collector', 'card number', 'number', 'cn'],
  foil: ['foil', 'is foil', 'printing'],
  condition: ['condition', 'condicion', 'condición'],
  language: ['language', 'lang', 'idioma'],
};

function detectColumns(headerRow) {
  const norm = headerRow.map((h) => String(h || '').trim().toLowerCase());
  const cols = {};
  for (const key of Object.keys(HEADER_ALIASES)) {
    const idx = norm.findIndex((h) => HEADER_ALIASES[key].includes(h));
    if (idx >= 0) cols[key] = idx;
  }
  return cols;
}

// Parser CSV mínimo con soporte de comillas dobles.
function parseCsv(text) {
  const rows = [];
  let cur = [];
  let field = '';
  let inQuotes = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') { field += '"'; i++; } else inQuotes = false;
      } else field += ch;
    } else {
      if (ch === '"') inQuotes = true;
      else if (ch === ',') { cur.push(field); field = ''; }
      else if (ch === '\n') { cur.push(field); rows.push(cur); cur = []; field = ''; }
      else if (ch === '\r') { /* skip */ }
      else field += ch;
    }
  }
  if (field.length || cur.length) { cur.push(field); rows.push(cur); }
  return rows.filter((r) => r.length && r.some((c) => String(c).trim() !== ''));
}

async function importCsv(buffer) {
  const text = buffer.toString('utf-8').replace(/^\uFEFF/, '');
  const rows = parseCsv(text);
  if (rows.length < 2) return { added: 0, errors: ['CSV vacío o sin filas'] };
  const cols = detectColumns(rows[0]);
  if (cols.name == null) return { added: 0, errors: ['No se encontró la columna "Name"'] };

  const errors = [];
  let added = 0;
  const total = rows.length - 1;

  for (let i = 1; i < rows.length; i++) {
    const r = rows[i];
    const name = String(r[cols.name] || '').trim();
    if (!name) continue;
    const quantity = Math.max(1, parseInt(r[cols.quantity] ?? 1, 10) || 1);
    const setCode = cols.setCode != null ? String(r[cols.setCode] || '').trim() : '';
    const collector = cols.collectorNumber != null ? String(r[cols.collectorNumber] || '').trim() : '';
    const foil = cols.foil != null ? parseFoil(r[cols.foil]) : false;
    const condition = cols.condition != null ? String(r[cols.condition] || 'NM').trim() : 'NM';
    const language = cols.language != null ? String(r[cols.language] || 'en').trim().toLowerCase() : 'en';

    try {
      let card;
      if (setCode && collector) {
        try { card = await scryfall.getByCollector(setCode, collector, language); }
        catch { card = await scryfall.namedFuzzy(name, setCode); }
      } else if (setCode) {
        card = await scryfall.namedFuzzy(name, setCode);
      } else {
        card = await scryfall.namedFuzzy(name);
      }
      if (!card) throw new Error('No encontrada en Scryfall');
      await addOrIncrement(
        { scryfallId: card.scryfallId, quantity, foil, condition, lang: language },
        { card }
      );
      added++;
    } catch (e) {
      errors.push(`Fila ${i + 1} (${name}): ${e.message || 'error'}`);
    }
  }
  return { added, total, errors };
}

module.exports = { list, summary, addOrIncrement, update, remove, importCsv };
