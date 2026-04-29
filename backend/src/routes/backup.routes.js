const router = require('express').Router();
const fs = require('fs');
const multer = require('multer');
const path = require('path');
const { authRequired, requireRole } = require('../middleware/auth');
const backup = require('../services/backup.service');
const { logActivity } = require('../services/activity.service');

const tmpUpload = multer({ dest: path.join(backup.BACKUP_DIR, '_uploads'), limits: { fileSize: 50 * 1024 * 1024 } });

router.use(authRequired, requireRole('ADMIN'));

// Lista de backups disponibles
router.get('/', (_req, res) => res.json(backup.listBackups()));

// Crear nuevo backup ahora
router.post('/create', async (req, res, next) => {
  try {
    const info = await backup.createBackup();
    await logActivity({ userId: req.user.id, action: 'BACKUP_CREATE', entity: 'Backup', meta: { filename: info.filename } });
    res.status(201).json(info);
  } catch (e) { next(e); }
});

// Descargar backup específico
router.get('/download/:filename', (req, res, next) => {
  try {
    const file = backup.getBackupPath(req.params.filename);
    res.download(file);
  } catch (e) { next(e); }
});

// Subir y restaurar
router.post('/restore', tmpUpload.single('file'), async (req, res, next) => {
  try {
    if (!req.file) return res.status(400).json({ error: 'Archivo .db requerido' });
    const result = await backup.restoreFromFile(req.file.path);
    fs.unlink(req.file.path, () => {});
    await logActivity({ userId: req.user.id, action: 'BACKUP_RESTORE', entity: 'Backup', meta: { file: req.file.originalname } });
    res.json({ ...result, restart: 'Reinicia el backend para garantizar consistencia.' });
  } catch (e) { next(e); }
});

module.exports = router;
