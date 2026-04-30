const svc = require('../services/magic.service');
const scryfall = require('../services/scryfall.service');
const fs = require('fs');
const activity = require('../services/activity.service');

exports.list = async (req, res, next) => {
  try {
    const { q, set, foil, page, pageSize } = req.query;
    const data = await svc.list({
      q,
      set,
      foil: foil === 'true' ? true : foil === 'false' ? false : undefined,
      page: page ? Number(page) : 1,
      pageSize: pageSize ? Number(pageSize) : 50,
    });
    res.json(data);
  } catch (e) { next(e); }
};

exports.summary = async (_req, res, next) => {
  try { res.json(await svc.summary()); } catch (e) { next(e); }
};

// Búsqueda en Scryfall (proxy)
exports.search = async (req, res, next) => {
  try {
    const { q, page } = req.query;
    if (!q) return res.json({ data: [], totalCards: 0, hasMore: false });
    const data = await scryfall.search(q, { page: page ? Number(page) : 1 });
    res.json(data);
  } catch (e) {
    if (e.response?.status === 404) return res.json({ data: [], totalCards: 0, hasMore: false });
    next(e);
  }
};

exports.autocomplete = async (req, res, next) => {
  try { res.json(await scryfall.autocomplete(req.query.q || '')); } catch (e) { next(e); }
};

exports.add = async (req, res, next) => {
  try {
    const { scryfallId, quantity, foil, condition, lang, priceClp, notes } = req.body;
    const card = await svc.addOrIncrement({ scryfallId, quantity, foil, condition, lang, priceClp, notes });
    activity.logActivity({ userId: req.user?.id, action: 'magic.add', entity: 'MagicCard', entityId: card.id, meta: { name: card.name, qty: quantity } });
    res.status(201).json(card);
  } catch (e) { next(e); }
};

exports.update = async (req, res, next) => {
  try {
    const card = await svc.update(req.params.id, req.body);
    res.json(card);
  } catch (e) { next(e); }
};

exports.remove = async (req, res, next) => {
  try {
    await svc.remove(req.params.id);
    activity.logActivity({ userId: req.user?.id, action: 'magic.remove', entity: 'MagicCard', entityId: req.params.id });
    res.json({ ok: true });
  } catch (e) { next(e); }
};

exports.importCsv = async (req, res, next) => {
  try {
    if (!req.file) return res.status(400).json({ error: 'Archivo CSV requerido' });
    const buf = fs.readFileSync(req.file.path);
    const result = await svc.importCsv(buf);
    fs.unlink(req.file.path, () => {});
    activity.logActivity({ userId: req.user?.id, action: 'magic.importCsv', entity: 'MagicCard', meta: { added: result.added } });
    res.json(result);
  } catch (e) { next(e); }
};
