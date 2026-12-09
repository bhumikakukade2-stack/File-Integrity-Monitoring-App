const SecurityAlert = require('../models/SecurityAlert');
const { logActivity } = require('../utils/logger');

exports.listAlerts = async (req, res, next) => {
  try {
    const { riskLevel = 'ALL', status = 'ALL', type = 'ALL', search = '' } = req.query;
    const query = {};

    if (riskLevel !== 'ALL') query.riskLevel = riskLevel;
    if (type !== 'ALL') query.type = type;
    if (status === 'UNRESOLVED') query.isResolved = false;
    if (status === 'RESOLVED') query.isResolved = true;
    if (status === 'UNREAD') query.isRead = false;

    if (search.trim()) {
      query.$or = [
        { title: { $regex: search.trim(), $options: 'i' } },
        { message: { $regex: search.trim(), $options: 'i' } },
      ];
    }

    const alerts = await SecurityAlert.find(query)
      .populate('file', 'originalName status')
      .populate('relatedUser', 'name email')
      .populate('resolvedBy', 'name email')
      .sort({ createdAt: -1 })
      .limit(200)
      .lean();

    const unreadCount = await SecurityAlert.countDocuments({ isRead: false });

    res.json({
      success: true,
      count: alerts.length,
      unreadCount,
      alerts,
    });
  } catch (err) {
    next(err);
  }
};

exports.toggleAlertRead = async (req, res, next) => {
  try {
    const alert = await SecurityAlert.findById(req.params.id);
    if (!alert) {
      return res.status(404).json({ success: false, message: 'Alert not found.' });
    }

    alert.isRead = req.body.isRead !== undefined ? Boolean(req.body.isRead) : !alert.isRead;
    await alert.save();

    res.json({
      success: true,
      message: `Alert marked as ${alert.isRead ? 'read' : 'unread'}.`,
      alert,
    });
  } catch (err) {
    next(err);
  }
};

exports.resolveAlert = async (req, res, next) => {
  try {
    const alert = await SecurityAlert.findById(req.params.id);
    if (!alert) {
      return res.status(404).json({ success: false, message: 'Alert not found.' });
    }

    alert.isResolved = true;
    alert.isRead = true;
    alert.resolvedBy = req.user._id;
    alert.resolvedAt = new Date();
    alert.resolutionNote = req.body.resolutionNote
      ? String(req.body.resolutionNote).trim()
      : 'Resolved by security operator.';
    await alert.save();

    await logActivity({
      user: req.user,
      action: 'ALERT_RESOLVED',
      targetType: 'ALERT',
      targetId: alert._id,
      targetName: alert.title,
      details: { riskLevel: alert.riskLevel, resolutionNote: alert.resolutionNote },
      req,
      status: 'SUCCESS',
    });

    const populated = await SecurityAlert.findById(alert._id)
      .populate('file', 'originalName status')
      .populate('relatedUser', 'name email')
      .populate('resolvedBy', 'name email');

    res.json({
      success: true,
      message: 'Security alert resolved.',
      alert: populated,
    });
  } catch (err) {
    next(err);
  }
};
