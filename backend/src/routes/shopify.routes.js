const router = require('express').Router();
const { authRequired, requireRole } = require('../middleware/auth');
const shopify = require('../services/shopify.service');
const scheduler = require('../services/shopify.scheduler');
const { logActivity } = require('../services/activity.service');

router.use(authRequired, requireRole('ADMIN'));

function maskToken(t) { return t ? '••••••' + t.slice(-4) : ''; }

router.get('/config', async (_req, res, next) => {
  try {
    const cfg = await shopify.getConfig();
    const auto = await shopify.getAutoSync();
    res.json({ ...cfg, accessToken: maskToken(cfg.accessToken), autoSync: auto });
  } catch (e) { next(e); }
});

router.put('/config', async (req, res, next) => {
  try {
    const { shop, accessToken, apiVersion } = req.body;
    const cfg = await shopify.setConfig({ shop, accessToken, apiVersion });
    await logActivity({ userId: req.user.id, action: 'UPDATE', entity: 'ShopifyConfig' });
    res.json({ ...cfg, accessToken: maskToken(cfg.accessToken) });
  } catch (e) { next(e); }
});

router.put('/autosync', async (req, res, next) => {
  try {
    const data = await shopify.setAutoSync(req.body);
    await scheduler.reschedule();
    await logActivity({ userId: req.user.id, action: 'UPDATE', entity: 'ShopifyAutoSync', meta: data });
    res.json(data);
  } catch (e) { next(e); }
});

router.get('/test', async (_req, res, next) => {
  try { res.json(await shopify.testConnection()); } catch (e) { next(e); }
});

router.get('/products', async (_req, res, next) => {
  try { res.json(await shopify.listProducts({ limit: 50 })); } catch (e) { next(e); }
});

router.post('/pull', async (req, res, next) => {
  try {
    const result = await shopify.pullProducts();
    await logActivity({ userId: req.user.id, action: 'SHOPIFY_PULL', entity: 'Product', meta: result });
    res.json(result);
  } catch (e) { next(e); }
});

router.post('/push', async (req, res, next) => {
  try {
    const result = await shopify.pushAllProducts();
    await logActivity({ userId: req.user.id, action: 'SHOPIFY_PUSH_ALL', entity: 'Product', meta: result });
    res.json(result);
  } catch (e) { next(e); }
});

router.post('/push/:id', async (req, res, next) => {
  try {
    const result = await shopify.pushProduct(Number(req.params.id));
    await logActivity({ userId: req.user.id, action: 'SHOPIFY_PUSH', entity: 'Product', entityId: req.params.id });
    res.json(result);
  } catch (e) { next(e); }
});

router.post('/sync-stock/:id', async (req, res, next) => {
  try { res.json(await shopify.syncStockToShopify(Number(req.params.id))); } catch (e) { next(e); }
});

module.exports = router;
