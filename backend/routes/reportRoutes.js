const express = require('express');
const reportController = require('../controllers/reportController');
const { protect } = require('../middleware/auth');

const router = express.Router();

router.use(protect);

router.get('/', reportController.getReportData);
router.get('/export', reportController.exportReportPdf);

module.exports = router;
