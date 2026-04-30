const router = require('express').Router();

router.use('/auth', require('./auth.routes'));
router.use('/products', require('./product.routes'));
router.use('/sales', require('./sale.routes'));
router.use('/tables', require('./table.routes'));
router.use('/dashboard', require('./dashboard.routes'));
router.use('/whatsapp', require('./whatsapp.routes'));
router.use('/logs', require('./logs.routes'));
router.use('/reservations', require('./reservation.routes'));
router.use('/backup', require('./backup.routes'));
router.use('/shopify', require('./shopify.routes'));
router.use('/magic', require('./magic.routes'));
router.use('/ludoteca', require('./ludoteca.routes'));
router.use('/events', require('./event.routes'));

module.exports = router;
