const router = require('express').Router();
const { authRequired, requireRole } = require('../middleware/auth');
const prisma = require('../config/db');

router.get('/', authRequired, requireRole('ADMIN'), async (req, res, next) => {
  try {
    const logs = await prisma.activityLog.findMany({
      orderBy: { createdAt: 'desc' },
      take: Number(req.query.limit) || 200,
      include: { user: { select: { name: true, email: true } } },
    });
    res.json(logs);
  } catch (e) { next(e); }
});

module.exports = router;
