const router = require('express').Router();
const { authRequired } = require('../middleware/auth');
const svc = require('../services/dashboard.service');

router.get('/summary', authRequired, async (_req, res, next) => {
  try { res.json(await svc.summary()); } catch (e) { next(e); }
});

router.get('/sales-by-day', authRequired, async (req, res, next) => {
  try { res.json(await svc.salesByDay(Number(req.query.days) || 14)); } catch (e) { next(e); }
});

router.get('/sales-by-month', authRequired, async (_req, res, next) => {
  try { res.json(await svc.salesByMonth()); } catch (e) { next(e); }
});

router.get('/top-products', authRequired, async (req, res, next) => {
  try { res.json(await svc.topProducts(Number(req.query.limit) || 5)); } catch (e) { next(e); }
});

module.exports = router;
