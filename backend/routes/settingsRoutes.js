const express = require('express');
const settingsController = require('../controllers/settingsController');
const { protect, authorize } = require('../middleware/auth');

const router = express.Router();

router.use(protect);

router.get('/', settingsController.getSettings);
router.put('/', authorize('admin'), settingsController.updateSettings);

module.exports = router;
