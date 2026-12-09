const mongoose = require('mongoose');

const systemSettingsSchema = new mongoose.Schema(
  {
    singletonKey: {
      type: String,
      default: 'GLOBAL_SETTINGS',
      unique: true,
    },
    appName: {
      type: String,
      default: 'AegisFIM — File Integrity Monitoring',
      trim: true,
    },
    maxFileSizeMB: {
      type: Number,
      default: 10,
      min: 1,
      max: 50,
    },
    allowedExtensions: {
      type: [String],
      default: ['.pdf', '.docx', '.txt', '.jpg', '.png'],
    },
    scheduledScanEnabled: {
      type: Boolean,
      default: false,
    },
    scanIntervalMinutes: {
      type: Number,
      default: 15,
      min: 1,
      max: 1440,
    },
    lastScheduledScanAt: {
      type: Date,
      default: null,
    },
    emailNotifications: {
      type: Boolean,
      default: true,
    },
    alertOnNewUpload: {
      type: Boolean,
      default: true,
    },
    highRiskAlertsOnly: {
      type: Boolean,
      default: false,
    },
    alertRetentionDays: {
      type: Number,
      default: 90,
      min: 7,
      max: 365,
    },
    aiServiceEnabled: {
      type: Boolean,
      default: true,
    },
    anomalyThresholdModCount: {
      type: Number,
      default: 2,
      min: 1,
      max: 100,
    },
    anomalyThresholdDelCount: {
      type: Number,
      default: 2,
      min: 1,
      max: 100,
    },
    anomalyThresholdFailVerify: {
      type: Number,
      default: 2,
      min: 1,
      max: 100,
    },
    updatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
  },
  { timestamps: true }
);

systemSettingsSchema.statics.getGlobal = async function getGlobal() {
  let settings = await this.findOne({ singletonKey: 'GLOBAL_SETTINGS' });
  if (!settings) {
    settings = await this.create({ singletonKey: 'GLOBAL_SETTINGS' });
  }
  return settings;
};

module.exports = mongoose.model('SystemSettings', systemSettingsSchema);
