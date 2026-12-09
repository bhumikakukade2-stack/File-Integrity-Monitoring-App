const express = require('express');
const aiController = require('../controllers/aiController');
const { protect, authorize } = require('../middleware/auth');

const router = express.Router();

router.use(protect);

router.post('/analyze', authorize('admin', 'analyst'), aiController.analyzeActivity);
router.get('/history', aiController.getAnalysisHistory);

module.exports = router;
