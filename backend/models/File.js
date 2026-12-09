const mongoose = require('mongoose');

const fileSchema = new mongoose.Schema(
  {
    originalName: {
      type: String,
      required: [true, 'File name is required'],
      trim: true,
    },
    storedName: {
      type: String,
      required: true,
    },
    filePath: {
      type: String,
      required: true,
    },
    mimeType: {
      type: String,
      required: true,
    },
    extension: {
      type: String,
      required: true,
      lowercase: true,
    },
    size: {
      type: Number,
      required: true,
      min: 0,
    },
    uploadedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    currentHash: {
      type: String,
      required: true,
    },
    status: {
      type: String,
      enum: ['VERIFIED', 'MODIFIED', 'DELETED', 'MISSING'],
      default: 'VERIFIED',
      index: true,
    },
    lastCheckedAt: {
      type: Date,
      default: Date.now,
    },
    isDeleted: {
      type: Boolean,
      default: false,
      index: true,
    },
    deletedAt: {
      type: Date,
      default: null,
    },
    deletedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    description: {
      type: String,
      trim: true,
      maxlength: 300,
      default: '',
    },
  },
  { timestamps: true }
);

fileSchema.index({ uploadedBy: 1, createdAt: -1 });
fileSchema.index({ status: 1, isDeleted: 1 });
fileSchema.index({ originalName: 'text' });

module.exports = mongoose.model('File', fileSchema);
