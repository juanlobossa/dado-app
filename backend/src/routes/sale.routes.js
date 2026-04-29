const router = require('express').Router();
const ctrl = require('../controllers/sale.controller');
const { authRequired } = require('../middleware/auth');

router.get('/', authRequired, ctrl.list);
router.get('/:id', authRequired, ctrl.get);
router.post('/', authRequired, ctrl.create);

module.exports = router;
