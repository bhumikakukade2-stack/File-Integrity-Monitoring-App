const mongoose = require('mongoose');

const aiAnalysisSchema = new mongoose.Schema(
  {
    triggeredBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    engine: {
      type: String,
      enum: ['PYTHON_ISOLATION_FOREST', 'RULE_BASED_HEURISTIC'],
      required: true,
    },
    modelLabel: {
      type: String,
      required: true,
    },
    windowHours: {
      type: Number,
      default: 24,
    },
    metricsAnalyzed: {
      totalActivities: { type: Number, default: 0 },
      modificationsCount: { type: Number, default: 0 },
      deletionsCount: { type: Number, default: 0 },
      failedVerificationsCount: { type: Number, default: 0 },
      missingFilesCount: { type: Number, default: 0 },
      alertsCount: { type: Number, default: 0 },
      uniqueUsersCount: { type: Number, default: 0 },
      uniqueFilesCount: { type: Number, default: 0 },
      peakHourlyActivity: { type: Number, default: 0 },
    },
    confirmedMismatchesCount: {
      type: Number,
      default: 0,
    },
    predictedAnomaliesCount: {
      type: Number,
      default: 0,
    },
    riskScore: {
      type: Number,
      min: 0,
      max: 100,
      required: true,
    },
    riskLevel: {
      type: String,
      enum: ['LOW', 'MEDIUM', 'HIGH'],
      required: true,
      index: true,
    },
    reasons: [{ type: String }],
    findings: [
      {
        category: String,
        severity: { type: String, enum: ['LOW', 'MEDIUM', 'HIGH'] },
        explanation: String,
        recommendation: String,
        isConfirmedMismatch: { type: Boolean, default: false },
      },
    ],
    recommendedAction: {
      type: String,
      required: true,
    },
  },
  { timestamps: true }
);

aiAnalysisSchema.index({ createdAt: -1 });

module.exports = mongoose.model('AIAnalysis', aiAnalysisSchema);
