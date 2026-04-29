const path = require('path');
const tableService = require('../services/table.service');
const { logActivity } = require('../services/activity.service');

async function getPlan(_req, res, next) {
  try { res.json(await tableService.getActivePlan()); } catch (e) { next(e); }
}

async function uploadPlanImage(req, res, next) {
  try {
    if (!req.file) return res.status(400).json({ error: 'Imagen requerida' });
    const image = `/uploads/${path.basename(req.file.path)}`;
    const plan = await tableService.setPlanImage(image);
    await logActivity({ userId: req.user.id, action: 'UPDATE', entity: 'FloorPlan', entityId: plan.id });
    res.json(plan);
  } catch (e) { next(e); }
}

async function listTables(_req, res, next) {
  try { res.json(await tableService.listTables()); } catch (e) { next(e); }
}

async function createTable(req, res, next) {
  try {
    if (!req.body.name) return res.status(400).json({ error: 'Nombre requerido' });
    const t = await tableService.createTable(req.body);
    await logActivity({ userId: req.user.id, action: 'CREATE', entity: 'GameTable', entityId: t.id });
    res.status(201).json(t);
  } catch (e) { next(e); }
}

async function updateTable(req, res, next) {
  try {
    const id = Number(req.params.id);
    const t = await tableService.updateTable(id, req.body);
    await logActivity({ userId: req.user.id, action: 'UPDATE', entity: 'GameTable', entityId: id, meta: req.body });
    res.json(t);
  } catch (e) { next(e); }
}

async function deleteTable(req, res, next) {
  try {
    const id = Number(req.params.id);
    await tableService.deleteTable(id);
    await logActivity({ userId: req.user.id, action: 'DELETE', entity: 'GameTable', entityId: id });
    res.json({ ok: true });
  } catch (e) { next(e); }
}

async function notifications(req, res, next) {
  try {
    const min = Number(req.query.threshold) || 15;
    res.json(await tableService.getNotifications(min));
  } catch (e) { next(e); }
}

module.exports = { getPlan, uploadPlanImage, listTables, createTable, updateTable, deleteTable, notifications };
