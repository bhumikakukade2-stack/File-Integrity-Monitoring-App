const mongoose = require('mongoose');

const verificationHistorySchema = new mongoose.Schema(
  {
    file: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'File',
      required: true,
      index: true,
    },
    verifiedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    expectedHash: {
      type: String,
      required: true,
    },
    actualHash: {
      type: String,
      required: true,
    },
    status: {
      type: String,
      enum: ['VERIFIED', 'MODIFIED', 'MISSING'],
      required: true,
      index: true,
    },
    source: {
      type: String,
      enum: ['UPLOAD_COMPARISON', 'STORED_FILE_SCAN', 'MONITORING_SCAN'],
      required: true,
    },
    comparedFileName: {
      type: String,
      default: '',
    },
    comparedFileSize: {
      type: Number,
      default: 0,
    },
    notes: {
      type: String,
      default: '',
    },
    verifiedAt: {
      type: Date,
      default: Date.now,
      index: true,
    },
  },
  { timestamps: true }
);

verificationHistorySchema.index({ file: 1, verifiedAt: -1 });

module.exports = mongoose.model('VerificationHistory', verificationHistorySchema);
