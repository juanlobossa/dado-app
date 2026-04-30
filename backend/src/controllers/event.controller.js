const svc = require('../services/event.service');
const activity = require('../services/activity.service');

const wrap = (fn) => async (req, res, next) => { try { await fn(req, res); } catch (e) { next(e); } };

exports.list = wrap(async (req, res) => {
  res.json(await svc.list({ from: req.query.from, to: req.query.to }));
});

exports.create = wrap(async (req, res) => {
  const e = await svc.create(req.body);
  activity.logActivity({ userId: req.user?.id, action: 'event.create', entity: 'Event', entityId: e.id, meta: { title: e.title } });
  res.status(201).json(e);
});

exports.update = wrap(async (req, res) => {
  res.json(await svc.update(req.params.id, req.body));
});

exports.remove = wrap(async (req, res) => {
  await svc.remove(req.params.id);
  res.json({ ok: true });
});
