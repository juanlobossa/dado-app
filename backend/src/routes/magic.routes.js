const router = require('express').Router();
const multer = require('multer');
const path = require('path');
const ctrl = require('../controllers/magic.controller');
const { authRequired, requireRole } = require('../middleware/auth');

const csvUpload = multer({
  dest: path.resolve(__dirname, '..', '..', 'uploads', '_csv'),
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const ok = /\.csv$/i.test(file.originalname);
    cb(ok ? null : new Error('Solo se aceptan archivos .csv'), ok);
  },
});

// Búsqueda Scryfall (cualquier rol staff)
router.get('/search', authRequired, ctrl.search);
router.get('/autocomplete', authRequired, ctrl.autocomplete);

// Inventario
router.get('/summary', authRequired, ctrl.summary);
router.get('/', authRequired, ctrl.list);
router.post('/', authRequired, requireRole('ADMIN', 'SELLER'), ctrl.add);
router.put('/:id', authRequired, requireRole('ADMIN', 'SELLER'), ctrl.update);
router.delete('/:id', authRequired, requireRole('ADMIN', 'SELLER'), ctrl.remove);

// Import CSV
router.post('/import-csv', authRequired, requireRole('ADMIN', 'SELLER'), csvUpload.single('file'), ctrl.importCsv);

module.exports = router;
