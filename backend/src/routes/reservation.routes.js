const router = require('express').Router();
const ctrl = require('../controllers/reservation.controller');
const { authRequired, requireRole } = require('../middleware/auth');

// CLIENT, SELLER y ADMIN pueden crear (cliente para sí mismo, staff para otros)
router.post('/', authRequired, ctrl.create);

// Listar - filtrado por rol en el controller
router.get('/', authRequired, ctrl.list);
router.get('/:id', authRequired, ctrl.get);

// Solo staff cambia el estado
router.put('/:id', authRequired, requireRole('ADMIN', 'SELLER'), ctrl.updateStatus);

// Solo ADMIN puede eliminar definitivamente una reserva
router.delete('/:id', authRequired, requireRole('ADMIN'), ctrl.remove);

module.exports = router;
