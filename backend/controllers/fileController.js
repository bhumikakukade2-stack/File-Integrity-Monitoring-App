const fs = require('fs');
const path = require('path');
const File = require('../models/File');
const FileHash = require('../models/FileHash');
const VerificationHistory = require('../models/VerificationHistory');
const { calculateFileSHA256 } = require('../utils/hash');
const { logActivity, createSecurityAlert } = require('../utils/logger');

exports.uploadFile = async (req, res, next) => {
  try {
    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: 'Please select a valid file (PDF, DOCX, TXT, JPG, PNG) to upload.',
      });
    }

    const sha256Hash = await calculateFileSHA256(req.file.path);
    const ext = path.extname(req.file.originalname).toLowerCase();

    const fileDoc = await File.create({
      originalName: req.file.originalname,
      storedName: req.file.filename,
      filePath: req.file.path,
      mimeType: req.file.mimetype,
      extension: ext,
      size: req.file.size,
      uploadedBy: req.user._id,
      currentHash: sha256Hash,
      status: 'VERIFIED',
      lastCheckedAt: new Date(),
      description: req.body.description ? String(req.body.description).trim() : '',
    });

    const hashDoc = await FileHash.create({
      file: fileDoc._id,
      originalHash: sha256Hash,
      algorithm: 'SHA-256',
      recordedBy: req.user._id,
    });

    await VerificationHistory.create({
      file: fileDoc._id,
      verifiedBy: req.user._id,
      expectedHash: sha256Hash,
      actualHash: sha256Hash,
      status: 'VERIFIED',
      source: 'STORED_FILE_SCAN',
      notes: 'Initial baseline SHA-256 hash recorded upon upload.',
    });

    await logActivity({
      user: req.user,
      action: 'FILE_UPLOAD',
      targetType: 'FILE',
      targetId: fileDoc._id,
      targetName: fileDoc.originalName,
      details: {
        size: fileDoc.size,
        extension: fileDoc.extension,
        sha256: sha256Hash,
      },
      req,
      status: 'SUCCESS',
    });

    await createSecurityAlert({
      title: `New Protected File Registered: ${fileDoc.originalName}`,
      message: `${req.user.name} uploaded "${fileDoc.originalName}" (${(fileDoc.size / 1024).toFixed(1)} KB). Baseline SHA-256 recorded.`,
      type: 'NEW_FILE',
      riskLevel: 'LOW',
      fileId: fileDoc._id,
      relatedUserId: req.user._id,
      metadata: { sha256: sha256Hash },
    });

    const populated = await File.findById(fileDoc._id).populate('uploadedBy', 'name email role');
    res.status(201).json({
      success: true,
      message: 'File uploaded and SHA-256 baseline hash secured.',
      file: {
        ...populated.toObject(),
        originalHash: hashDoc.originalHash,
      },
    });
  } catch (err) {
    if (req.file && fs.existsSync(req.file.path)) {
      fs.unlink(req.file.path, () => {});
    }
    next(err);
  }
};

exports.listFiles = async (req, res, next) => {
  try {
    const { search = '', status = 'ALL', includeDeleted = 'false', extension = 'ALL' } = req.query;
    const query = {};

    if (includeDeleted !== 'true') {
      query.isDeleted = false;
    }
    if (status && status !== 'ALL') {
      query.status = status;
    }
    if (extension && extension !== 'ALL') {
      query.extension = extension.toLowerCase();
    }
    if (search.trim()) {
      query.originalName = { $regex: search.trim(), $options: 'i' };
    }

    const files = await File.find(query)
      .populate('uploadedBy', 'name email role')
      .populate('deletedBy', 'name email')
      .sort({ createdAt: -1 })
      .lean();

    const fileIds = files.map((f) => f._id);
    const hashes = await FileHash.find({ file: { $in: fileIds } }).lean();
    const hashMap = new Map(hashes.map((h) => [String(h.file), h.originalHash]));

    const enriched = files.map((f) => ({
      ...f,
      originalHash: hashMap.get(String(f._id)) || f.currentHash,
    }));

    res.json({
      success: true,
      count: enriched.length,
      files: enriched,
    });
  } catch (err) {
    next(err);
  }
};

exports.getFileById = async (req, res, next) => {
  try {
    const fileDoc = await File.findById(req.params.id)
      .populate('uploadedBy', 'name email role')
      .populate('deletedBy', 'name email')
      .lean();

    if (!fileDoc) {
      return res.status(404).json({ success: false, message: 'File not found.' });
    }

    const [hashDoc, verifications] = await Promise.all([
      FileHash.findOne({ file: fileDoc._id }).lean(),
      VerificationHistory.find({ file: fileDoc._id })
        .populate('verifiedBy', 'name email')
        .sort({ verifiedAt: -1 })
        .limit(20)
        .lean(),
    ]);

    res.json({
      success: true,
      file: {
        ...fileDoc,
        originalHash: hashDoc?.originalHash || fileDoc.currentHash,
        algorithm: hashDoc?.algorithm || 'SHA-256',
      },
      verifications,
    });
  } catch (err) {
    next(err);
  }
};

exports.downloadFile = async (req, res, next) => {
  try {
    const fileDoc = await File.findById(req.params.id);
    if (!fileDoc || fileDoc.isDeleted) {
      return res.status(404).json({
        success: false,
        message: 'File not found or has been deleted.',
      });
    }

    if (!fs.existsSync(fileDoc.filePath)) {
      return res.status(404).json({
        success: false,
        message: 'File is missing from managed storage.',
      });
    }

    await logActivity({
      user: req.user,
      action: 'FILE_DOWNLOAD',
      targetType: 'FILE',
      targetId: fileDoc._id,
      targetName: fileDoc.originalName,
      req,
      status: 'SUCCESS',
    });

    res.download(fileDoc.filePath, fileDoc.originalName);
  } catch (err) {
    next(err);
  }
};

exports.deleteFile = async (req, res, next) => {
  try {
    const fileDoc = await File.findById(req.params.id);
    if (!fileDoc) {
      return res.status(404).json({ success: false, message: 'File not found.' });
    }
    if (fileDoc.isDeleted) {
      return res.status(400).json({ success: false, message: 'File is already deleted.' });
    }

    if (fs.existsSync(fileDoc.filePath)) {
      fs.unlinkSync(fileDoc.filePath);
    }

    fileDoc.isDeleted = true;
    fileDoc.status = 'DELETED';
    fileDoc.deletedAt = new Date();
    fileDoc.deletedBy = req.user._id;
    await fileDoc.save();

    await logActivity({
      user: req.user,
      action: 'FILE_DELETE',
      targetType: 'FILE',
      targetId: fileDoc._id,
      targetName: fileDoc.originalName,
      details: { size: fileDoc.size, previousHash: fileDoc.currentHash },
      req,
      status: 'WARNING',
    });

    await createSecurityAlert({
      title: `Protected File Deleted: ${fileDoc.originalName}`,
      message: `${req.user.name} (${req.user.email}) deleted "${fileDoc.originalName}" from monitored storage.`,
      type: 'FILE_DELETED',
      riskLevel: 'MEDIUM',
      fileId: fileDoc._id,
      relatedUserId: req.user._id,
    });

    res.json({
      success: true,
      message: 'File deleted and deletion audit trail recorded.',
    });
  } catch (err) {
    next(err);
  }
};
