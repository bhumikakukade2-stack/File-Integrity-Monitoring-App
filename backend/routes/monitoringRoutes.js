const express = require('express');
const monitoringController = require('../controllers/monitoringController');
const { protect, authorize } = require('../middleware/auth');

const router = express.Router();

router.use(protect);

router.get('/status', monitoringController.getMonitoringStatus);
router.post('/scan', authorize('admin', 'analyst'), monitoringController.triggerScan);
router.get('/history', monitoringController.getMonitoringHistory);

module.exports = router;
