const express = require('express');
const verificationController = require('../controllers/verificationController');
const { protect, authorize } = require('../middleware/auth');
const { handleVerificationUpload } = require('../middleware/upload');

const router = express.Router();

router.use(protect);

router.post('/verify', authorize('admin', 'analyst'), handleVerificationUpload, verificationController.verifyFile);
router.get('/history', verificationController.getVerificationHistory);

module.exports = router;
