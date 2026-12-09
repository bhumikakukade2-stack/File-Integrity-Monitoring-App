const mongoose = require('mongoose');

/**
 * Protected original SHA-256 baseline hash record.
 * originalHash and algorithm are marked immutable in Mongoose and never exposed for modification.
 */
const fileHashSchema = new mongoose.Schema(
  {
    file: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'File',
      required: true,
      unique: true,
    },
    originalHash: {
      type: String,
      required: true,
      immutable: true,
    },
    algorithm: {
      type: String,
      default: 'SHA-256',
      immutable: true,
    },
    recordedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      immutable: true,
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('FileHash', fileHashSchema);
