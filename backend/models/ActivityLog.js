const mongoose = require('mongoose');

const activityLogSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
      index: true,
    },
    userName: {
      type: String,
      default: 'System',
    },
    userEmail: {
      type: String,
      default: '',
    },
    action: {
      type: String,
      enum: [
        'USER_REGISTER',
        'USER_LOGIN',
        'USER_LOGOUT',
        'PASSWORD_RESET',
        'PASSWORD_CHANGED',
        'PROFILE_UPDATED',
        'FILE_UPLOAD',
        'FILE_VERIFY',
        'FILE_MODIFIED',
        'FILE_DELETE',
        'FILE_MISSING',
        'FILE_DOWNLOAD',
        'MONITOR_SCAN',
        'ALERT_CREATED',
        'ALERT_RESOLVED',
        'AI_ANALYSIS',
        'REPORT_GENERATED',
        'REPORT_EXPORTED',
        'USER_STATUS_CHANGED',
        'USER_ROLE_CHANGED',
        'SETTINGS_UPDATED',
      ],
      required: true,
      index: true,
    },
    targetType: {
      type: String,
      default: 'SYSTEM',
    },
    targetId: {
      type: String,
      default: '',
    },
    targetName: {
      type: String,
      default: '',
    },
    details: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },
    ipAddress: {
      type: String,
      default: '',
    },
    status: {
      type: String,
      enum: ['SUCCESS', 'WARNING', 'FAILURE'],
      default: 'SUCCESS',
      index: true,
    },
  },
  { timestamps: true }
);

activityLogSchema.index({ createdAt: -1 });
activityLogSchema.index({ action: 1, createdAt: -1 });

module.exports = mongoose.model('ActivityLog', activityLogSchema);
