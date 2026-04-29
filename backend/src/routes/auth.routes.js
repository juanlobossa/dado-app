const router = require('express').Router();
const ctrl = require('../controllers/auth.controller');
const { authRequired, requireRole } = require('../middleware/auth');
const { upload } = require('../middleware/upload');

router.post('/login', ctrl.login);
router.post('/register', ctrl.register); // público, crea CLIENT
router.get('/me', authRequired, ctrl.me);

// Admin: gestión de usuarios
router.get('/users', authRequired, requireRole('ADMIN'), ctrl.listUsers);
router.post('/users', authRequired, requireRole('ADMIN'), ctrl.createUser);
router.put('/users/:id', authRequired, requireRole('ADMIN'), ctrl.updateUser);
router.delete('/users/:id', authRequired, requireRole('ADMIN'), ctrl.deleteUser);

// Avatar: el propio usuario o un admin pueden subirlo (control en el controller)
router.post('/users/:id/avatar', authRequired, upload.single('avatar'), ctrl.uploadAvatar);

module.exports = router;
