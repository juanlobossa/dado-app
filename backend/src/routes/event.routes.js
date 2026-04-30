const router = require('express').Router();
const ctrl = require('../controllers/event.controller');
const { authRequired, requireRole } = require('../middleware/auth');

router.get('/', authRequired, ctrl.list);
router.post('/', authRequired, requireRole('ADMIN', 'SELLER'), ctrl.create);
router.put('/:id', authRequired, requireRole('ADMIN', 'SELLER'), ctrl.update);
router.delete('/:id', authRequired, requireRole('ADMIN', 'SELLER'), ctrl.remove);

module.exports = router;
