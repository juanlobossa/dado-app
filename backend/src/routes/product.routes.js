const router = require('express').Router();
const multer = require('multer');
const path = require('path');
const ctrl = require('../controllers/product.controller');
const { authRequired, requireRole } = require('../middleware/auth');
const { upload } = require('../middleware/upload');

// Storage temporal para CSV
const csvUpload = multer({
  dest: path.resolve(__dirname, '..', '..', 'uploads', '_csv'),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const ok = /\.csv$/i.test(file.originalname);
    cb(ok ? null : new Error('Solo se aceptan archivos .csv'), ok);
  },
});

// Categorías
router.get('/categories', authRequired, ctrl.listCategories);
router.post('/categories', authRequired, requireRole('ADMIN'), ctrl.createCategory);
router.delete('/categories/:id', authRequired, requireRole('ADMIN'), ctrl.deleteCategory);

// Productos
router.get('/', authRequired, ctrl.list);
router.get('/:id', authRequired, ctrl.get);
router.post('/', authRequired, requireRole('ADMIN'), upload.single('image'), ctrl.create);
router.put('/:id', authRequired, requireRole('ADMIN'), upload.single('image'), ctrl.update);
router.delete('/:id', authRequired, requireRole('ADMIN'), ctrl.remove);

// Import masivo CSV
router.post('/import-csv', authRequired, requireRole('ADMIN'), csvUpload.single('file'), ctrl.importCsv);

module.exports = router;
