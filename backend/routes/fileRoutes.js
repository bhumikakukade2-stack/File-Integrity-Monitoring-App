const express = require('express');
const fileController = require('../controllers/fileController');
const { protect, authorize } = require('../middleware/auth');
const { handleFileUpload } = require('../middleware/upload');

const router = express.Router();

router.use(protect);

router.post('/upload', authorize('admin', 'analyst'), handleFileUpload, fileController.uploadFile);
router.get('/', fileController.listFiles);
router.get('/:id', fileController.getFileById);
router.get('/:id/download', fileController.downloadFile);
router.delete('/:id', authorize('admin', 'analyst'), fileController.deleteFile);

module.exports = router;
