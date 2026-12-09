const mongoose = require('mongoose');

const monitoringScanSchema = new mongoose.Schema(
  {
    triggeredBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    triggerType: {
      type: String,
      enum: ['MANUAL', 'SCHEDULED'],
      default: 'MANUAL',
    },
    totalScanned: { type: Number, default: 0 },
    verifiedCount: { type: Number, default: 0 },
    modifiedCount: { type: Number, default: 0 },
    missingCount: { type: Number, default: 0 },
    deletedCount: { type: Number, default: 0 },
    newFilesCount: { type: Number, default: 0 },
    alertsGenerated: { type: Number, default: 0 },
    durationMs: { type: Number, default: 0 },
    findings: [
      {
        fileId: { type: mongoose.Schema.Types.ObjectId, ref: 'File' },
        fileName: String,
        previousStatus: String,
        newStatus: String,
        details: String,
      },
    ],
  },
  { timestamps: true }
);

monitoringScanSchema.index({ createdAt: -1 });

module.exports = mongoose.model('MonitoringScan', monitoringScanSchema);
