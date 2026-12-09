const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const multer = require('multer');
const SystemSettings = require('../models/SystemSettings');

const UPLOAD_DIR = path.join(__dirname, '..', 'uploads');
if (!fs.existsSync(UPLOAD_DIR)) {
  fs.mkdirSync(UPLOAD_DIR, { recursive: true });
}

const ALLOWED_MIMES = new Set([
  'application/pdf',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'text/plain',
  'image/jpeg',
  'image/png',
]);

const ALLOWED_EXTENSIONS = new Set(['.pdf', '.docx', '.txt', '.jpg', '.jpeg', '.png']);

const diskStorage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, UPLOAD_DIR);
  },
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    const safeBase = path
      .basename(file.originalname, ext)
      .replace(/[^a-zA-Z0-9_-]/g, '_')
      .slice(0, 48);
    const uniqueSuffix = `${Date.now()}-${crypto.randomBytes(6).toString('hex')}`;
    cb(null, `${safeBase || 'file'}-${uniqueSuffix}${ext}`);
  },
});

const fileFilter = (req, file, cb) => {
  const ext = path.extname(file.originalname).toLowerCase();
  if (!ALLOWED_EXTENSIONS.has(ext)) {
    const err = new Error('Unsupported file type. Allowed formats: PDF, DOCX, TXT, JPG, PNG.');
    err.statusCode = 400;
    return cb(err, false);
  }
  if (!ALLOWED_MIMES.has(file.mimetype) && file.mimetype !== 'application/octet-stream') {
    const err = new Error(`Unsupported MIME type: ${file.mimetype}`);
    err.statusCode = 400;
    return cb(err, false);
  }
  cb(null, true);
};

/**
 * Dynamic Multer middleware honoring SystemSettings.maxFileSizeMB for stored uploads.
 */
const handleFileUpload = async (req, res, next) => {
  try {
    const settings = await SystemSettings.getGlobal();
    const maxBytes = (settings.maxFileSizeMB || 10) * 1024 * 1024;
    const upload = multer({
      storage: diskStorage,
      fileFilter,
      limits: { fileSize: maxBytes },
    }).single('file');

    upload(req, res, (err) => {
      if (err) return next(err);
      next();
    });
  } catch (err) {
    next(err);
  }
};

/**
 * Memory upload middleware for one-off SHA-256 verification comparison without persisting extra files.
 */
const handleVerificationUpload = async (req, res, next) => {
  try {
    const settings = await SystemSettings.getGlobal();
    const maxBytes = (settings.maxFileSizeMB || 10) * 1024 * 1024;
    const upload = multer({
      storage: multer.memoryStorage(),
      fileFilter,
      limits: { fileSize: maxBytes },
    }).single('file');

    upload(req, res, (err) => {
      if (err) return next(err);
      next();
    });
  } catch (err) {
    next(err);
  }
};

module.exports = {
  UPLOAD_DIR,
  handleFileUpload,
  handleVerificationUpload,
};
