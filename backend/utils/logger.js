const ActivityLog = require('../models/ActivityLog');
const SecurityAlert = require('../models/SecurityAlert');
const SystemSettings = require('../models/SystemSettings');

/**
 * Extract client IP cleanly from Express request.
 */
const getClientIp = (req) => {
  if (!req) return 'system';
  const fwd = req.headers?.['x-forwarded-for'];
  if (fwd) return String(fwd).split(',')[0].trim();
  return req.ip || req.socket?.remoteAddress || 'unknown';
};

/**
 * Record an audit event in ActivityLog.
 */
const logActivity = async ({
  user = null,
  action,
  targetType = 'SYSTEM',
  targetId = '',
  targetName = '',
  details = {},
  req = null,
  status = 'SUCCESS',
}) => {
  try {
    await ActivityLog.create({
      user: user?._id || null,
      userName: user?.name || 'System Scheduler',
      userEmail: user?.email || '',
      action,
      targetType,
      targetId: targetId ? String(targetId) : '',
      targetName,
      details,
      ipAddress: getClientIp(req),
      status,
    });
  } catch (err) {
    console.error('[ActivityLog] Failed to record activity:', err.message);
  }
};

/**
 * Create a SecurityAlert honoring system alert preferences.
 */
const createSecurityAlert = async ({
  title,
  message,
  type,
  riskLevel,
  fileId = null,
  relatedUserId = null,
  metadata = {},
}) => {
  try {
    const settings = await SystemSettings.getGlobal();
    if (settings.highRiskAlertsOnly && riskLevel !== 'HIGH') {
      return null;
    }
    if (type === 'NEW_FILE' && !settings.alertOnNewUpload) {
      return null;
    }

    const alert = await SecurityAlert.create({
      title,
      message,
      type,
      riskLevel,
      file: fileId,
      relatedUser: relatedUserId,
      metadata,
    });
    return alert;
  } catch (err) {
    console.error('[SecurityAlert] Failed to create alert:', err.message);
    return null;
  }
};

module.exports = {
  logActivity,
  createSecurityAlert,
  getClientIp,
};
