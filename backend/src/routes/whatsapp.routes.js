const router = require('express').Router();
const { authRequired } = require('../middleware/auth');
const wa = require('../services/whatsapp.service');
const prisma = require('../config/db');

router.post('/send', authRequired, async (req, res, next) => {
  try {
    const { to, message, context } = req.body;
    const result = await wa.send({ to, message, context, userId: req.user.id });
    res.json(result);
  } catch (e) { next(e); }
});

router.get('/logs', authRequired, async (_req, res, next) => {
  try {
    const logs = await prisma.activityLog.findMany({
      where: { action: 'WHATSAPP_SEND' },
      orderBy: { createdAt: 'desc' },
      take: 100,
      include: { user: { select: { name: true } } },
    });
    res.json(logs);
  } catch (e) { next(e); }
});

module.exports = router;
