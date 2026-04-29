const router = require('express').Router();
const ctrl = require('../controllers/table.controller');
const { authRequired, requireRole } = require('../middleware/auth');
const { upload } = require('../middleware/upload');

// Floor plan
router.get('/plan', authRequired, ctrl.getPlan);
router.post('/plan/image', authRequired, requireRole('ADMIN'), upload.single('image'), ctrl.uploadPlanImage);

// Tables
router.get('/', authRequired, ctrl.listTables);
router.post('/', authRequired, requireRole('ADMIN', 'SELLER'), ctrl.createTable);
router.put('/:id', authRequired, requireRole('ADMIN', 'SELLER'), ctrl.updateTable);
router.delete('/:id', authRequired, requireRole('ADMIN'), ctrl.deleteTable);

// Notificaciones
router.get('/notifications/list', authRequired, ctrl.notifications);

module.exports = router;
