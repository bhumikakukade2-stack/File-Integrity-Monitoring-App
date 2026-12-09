const express = require('express');
const alertController = require('../controllers/alertController');
const { protect, authorize } = require('../middleware/auth');

const router = express.Router();

router.use(protect);

router.get('/', alertController.listAlerts);
router.patch('/:id/read', alertController.toggleAlertRead);
router.patch('/:id/resolve', authorize('admin', 'analyst'), alertController.resolveAlert);

module.exports = router;
