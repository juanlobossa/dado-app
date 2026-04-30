const fs = require('fs');
const svc = require('../services/ludoteca.service');
const activity = require('../services/activity.service');

const wrap = (fn) => async (req, res, next) => { try { await fn(req, res); } catch (e) { next(e); } };

// --- Games -------------------------------------------------------------------
exports.listGames = wrap(async (req, res) => {
  res.json(await svc.listGames({ q: req.query.q, includeInactive: req.query.includeInactive === 'true' }));
});

exports.getGame = wrap(async (req, res) => {
  const g = await svc.getGame(req.params.id);
  if (!g) return res.status(404).json({ error: 'No encontrado' });
  res.json(g);
});

exports.createGame = wrap(async (req, res) => {
  const data = { ...req.body };
  if (req.file) data.image = '/uploads/' + req.file.filename;
  const g = await svc.createGame(data);
  activity.logActivity({ userId: req.user?.id, action: 'ludoteca.game.create', entity: 'LudotecaGame', entityId: g.id, meta: { name: g.name } });
  res.status(201).json(g);
});

exports.updateGame = wrap(async (req, res) => {
  const data = { ...req.body };
  if (req.file) data.image = '/uploads/' + req.file.filename;
  res.json(await svc.updateGame(req.params.id, data));
});

exports.deleteGame = wrap(async (req, res) => {
  try {
    await svc.deleteGame(req.params.id);
    activity.logActivity({ userId: req.user?.id, action: 'ludoteca.game.delete', entity: 'LudotecaGame', entityId: req.params.id });
    res.json({ ok: true });
  } catch (e) {
    res.status(400).json({ error: e.message });
  }
});

// --- Copies ------------------------------------------------------------------
exports.addCopy = wrap(async (req, res) => {
  try {
    const c = await svc.addCopy(req.params.id, req.body);
    activity.logActivity({ userId: req.user?.id, action: 'ludoteca.copy.add', entity: 'LudotecaCopy', entityId: c.id, meta: { code: c.code } });
    res.status(201).json(c);
  } catch (e) { res.status(400).json({ error: e.message }); }
});

exports.updateCopy = wrap(async (req, res) => {
  res.json(await svc.updateCopy(req.params.id, req.body));
});

exports.deleteCopy = wrap(async (req, res) => {
  try {
    await svc.deleteCopy(req.params.id);
    res.json({ ok: true });
  } catch (e) { res.status(400).json({ error: e.message }); }
});

// --- Loans -------------------------------------------------------------------
exports.createLoan = wrap(async (req, res) => {
  try {
    const loan = await svc.createLoan({ ...req.body, createdBy: req.user?.id });
    activity.logActivity({ userId: req.user?.id, action: 'ludoteca.loan.create', entity: 'Loan', entityId: loan.id, meta: { customer: loan.customerName } });
    res.status(201).json(loan);
  } catch (e) { res.status(400).json({ error: e.message }); }
});

exports.returnLoan = wrap(async (req, res) => {
  try {
    const loan = await svc.returnLoan(req.params.id, req.body);
    activity.logActivity({ userId: req.user?.id, action: 'ludoteca.loan.return', entity: 'Loan', entityId: loan.id });
    res.json(loan);
  } catch (e) { res.status(400).json({ error: e.message }); }
});

exports.listLoans = wrap(async (req, res) => {
  res.json(await svc.listLoans({
    status: req.query.status,
    q: req.query.q,
    page: req.query.page ? Number(req.query.page) : 1,
    pageSize: req.query.pageSize ? Number(req.query.pageSize) : 50,
  }));
});

exports.summary = wrap(async (_req, res) => {
  res.json(await svc.summary());
});

exports.importCsv = wrap(async (req, res) => {
  if (!req.file) return res.status(400).json({ error: 'Archivo CSV requerido' });
  const buf = fs.readFileSync(req.file.path);
  const result = await svc.importCsv(buf);
  fs.unlink(req.file.path, () => {});
  activity.logActivity({ userId: req.user?.id, action: 'ludoteca.importCsv', entity: 'LudotecaGame', meta: { gamesCreated: result.gamesCreated, copiesCreated: result.copiesCreated } });
  res.json(result);
});
