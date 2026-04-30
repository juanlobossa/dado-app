const router = require('express').Router();
const multer = require('multer');
const path = require('path');
const ctrl = require('../controllers/ludoteca.controller');
const { authRequired, requireRole } = require('../middleware/auth');
const { upload } = require('../middleware/upload');

const csvUpload = multer({
  dest: path.resolve(__dirname, '..', '..', 'uploads', '_csv'),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const ok = /\.csv$/i.test(file.originalname);
    cb(ok ? null : new Error('Solo se aceptan archivos .csv'), ok);
  },
});

const staff = requireRole('ADMIN', 'SELLER');

router.get('/summary', authRequired, ctrl.summary);

// Juegos
router.get('/games', authRequired, ctrl.listGames);
router.get('/games/:id', authRequired, ctrl.getGame);
router.post('/games', authRequired, staff, upload.single('image'), ctrl.createGame);
router.put('/games/:id', authRequired, staff, upload.single('image'), ctrl.updateGame);
router.delete('/games/:id', authRequired, requireRole('ADMIN'), ctrl.deleteGame);

// Copias
router.post('/games/:id/copies', authRequired, staff, ctrl.addCopy);
router.put('/copies/:id', authRequired, staff, ctrl.updateCopy);
router.delete('/copies/:id', authRequired, staff, ctrl.deleteCopy);

// Importación CSV de juegos
router.post('/import-csv', authRequired, staff, csvUpload.single('file'), ctrl.importCsv);

// Préstamos
router.get('/loans', authRequired, ctrl.listLoans);
router.post('/loans', authRequired, staff, ctrl.createLoan);
router.post('/loans/:id/return', authRequired, staff, ctrl.returnLoan);

module.exports = router;
