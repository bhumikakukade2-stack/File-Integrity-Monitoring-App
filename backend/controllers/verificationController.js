const fs = require('fs');
const File = require('../models/File');
const FileHash = require('../models/FileHash');
const VerificationHistory = require('../models/VerificationHistory');
const { calculateBufferSHA256, calculateFileSHA256 } = require('../utils/hash');
const { logActivity, createSecurityAlert } = require('../utils/logger');

exports.verifyFile = async (req, res, next) => {
  try {
    const { fileId, mode = 'UPLOAD_COMPARISON' } = req.body;
    if (!fileId) {
      return res.status(400).json({
        success: false,
        message: 'Please select a registered file to verify against.',
      });
    }

    const fileDoc = await File.findById(fileId);
    if (!fileDoc || fileDoc.isDeleted) {
      return res.status(404).json({
        success: false,
        message: 'Selected file does not exist or was deleted.',
      });
    }

    const hashDoc = await FileHash.findOne({ file: fileDoc._id });
    if (!hashDoc) {
      return res.status(404).json({
        success: false,
        message: 'Protected original SHA-256 baseline not found for this file.',
      });
    }

    let actualHash = '';
    let source = 'UPLOAD_COMPARISON';
    let comparedFileName = fileDoc.originalName;
    let comparedFileSize = fileDoc.size;
    let status = 'VERIFIED';
    let notes = '';

    if (req.file) {
      actualHash = calculateBufferSHA256(req.file.buffer);
      source = 'UPLOAD_COMPARISON';
      comparedFileName = req.file.originalname;
      comparedFileSize = req.file.size;
      status = actualHash === hashDoc.originalHash ? 'VERIFIED' : 'MODIFIED';
      notes =
        status === 'VERIFIED'
          ? `Uploaded comparison file "${req.file.originalname}" matches original SHA-256 baseline.`
          : `Uploaded comparison file "${req.file.originalname}" does NOT match original SHA-256 baseline.`;
    } else if (mode === 'STORED_FILE_SCAN') {
      source = 'STORED_FILE_SCAN';
      if (!fs.existsSync(fileDoc.filePath)) {
        status = 'MISSING';
        actualHash = 'FILE_MISSING_ON_STORAGE';
        notes = 'Registered file could not be located on server storage.';
      } else {
        actualHash = await calculateFileSHA256(fileDoc.filePath);
        status = actualHash === hashDoc.originalHash ? 'VERIFIED' : 'MODIFIED';
        notes =
          status === 'VERIFIED'
            ? 'Stored file matches protected SHA-256 baseline.'
            : 'Stored file on disk has been altered from protected SHA-256 baseline.';
      }
    } else {
      return res.status(400).json({
        success: false,
        message: 'Please upload a file to compare, or run a stored-file verification check.',
      });
    }

    const verifiedAt = new Date();
    const record = await VerificationHistory.create({
      file: fileDoc._id,
      verifiedBy: req.user._id,
      expectedHash: hashDoc.originalHash,
      actualHash,
      status,
      source,
      comparedFileName,
      comparedFileSize,
      notes,
      verifiedAt,
    });

    fileDoc.status = status;
    fileDoc.currentHash = actualHash;
    fileDoc.lastCheckedAt = verifiedAt;
    await fileDoc.save();

    await logActivity({
      user: req.user,
      action: 'FILE_VERIFY',
      targetType: 'FILE',
      targetId: fileDoc._id,
      targetName: fileDoc.originalName,
      details: {
        status,
        source,
        expectedHash: hashDoc.originalHash,
        actualHash,
        comparedFileName,
      },
      req,
      status: status === 'VERIFIED' ? 'SUCCESS' : 'FAILURE',
    });

    if (status === 'MODIFIED' || status === 'MISSING') {
      await createSecurityAlert({
        title: `Integrity Check Failed (${status}): ${fileDoc.originalName}`,
        message: notes,
        type: status === 'MISSING' ? 'FILE_MISSING' : 'VERIFICATION_FAILED',
        riskLevel: 'HIGH',
        fileId: fileDoc._id,
        relatedUserId: req.user._id,
        metadata: {
          expectedHash: hashDoc.originalHash,
          actualHash,
          source,
        },
      });
    }

    const populated = await VerificationHistory.findById(record._id)
      .populate('file', 'originalName size extension status')
      .populate('verifiedBy', 'name email');

    res.json({
      success: true,
      message:
        status === 'VERIFIED'
          ? 'File integrity VERIFIED — SHA-256 hashes match.'
          : `Integrity mismatch detected: ${status}.`,
      result: {
        id: populated._id,
        file: populated.file,
        verifiedBy: populated.verifiedBy,
        status,
        originalHash: hashDoc.originalHash,
        currentHash: actualHash,
        comparedFileName,
        comparedFileSize,
        source,
        notes,
        verifiedAt,
      },
    });
  } catch (err) {
    next(err);
  }
};

exports.getVerificationHistory = async (req, res, next) => {
  try {
    const { status = 'ALL', fileId } = req.query;
    const query = {};
    if (status && status !== 'ALL') query.status = status;
    if (fileId) query.file = fileId;

    const history = await VerificationHistory.find(query)
      .populate('file', 'originalName extension size status')
      .populate('verifiedBy', 'name email role')
      .sort({ verifiedAt: -1 })
      .limit(100)
      .lean();

    res.json({
      success: true,
      count: history.length,
      history,
    });
  } catch (err) {
    next(err);
  }
};
