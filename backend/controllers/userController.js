const User = require('../models/User');
const ActivityLog = require('../models/ActivityLog');
const { logActivity } = require('../utils/logger');

exports.listUsers = async (req, res, next) => {
  try {
    const { search = '', role = 'ALL', status = 'ALL' } = req.query;
    const query = {};

    if (role !== 'ALL') query.role = role;
    if (status === 'ACTIVE') query.isActive = true;
    if (status === 'INACTIVE') query.isActive = false;
    if (search.trim()) {
      const regex = { $regex: search.trim(), $options: 'i' };
      query.$or = [{ name: regex }, { email: regex }];
    }

    const users = await User.find(query).select('-password').sort({ createdAt: -1 }).lean();

    const counts = await ActivityLog.aggregate([
      { $match: { user: { $ne: null } } },
      { $group: { _id: '$user', totalActions: { $sum: 1 } } },
    ]);
    const countMap = new Map(counts.map((c) => [String(c._id), c.totalActions]));

    const enriched = users.map((u) => ({
      ...u,
      id: u._id,
      activityCount: countMap.get(String(u._id)) || 0,
    }));

    res.json({
      success: true,
      count: enriched.length,
      users: enriched,
    });
  } catch (err) {
    next(err);
  }
};

exports.getUserActivity = async (req, res, next) => {
  try {
    const logs = await ActivityLog.find({ user: req.params.id })
      .sort({ createdAt: -1 })
      .limit(50)
      .lean();

    res.json({
      success: true,
      count: logs.length,
      logs,
    });
  } catch (err) {
    next(err);
  }
};

exports.updateUserStatus = async (req, res, next) => {
  try {
    const { isActive } = req.body;
    if (typeof isActive !== 'boolean') {
      return res.status(400).json({ success: false, message: 'isActive boolean is required.' });
    }

    if (String(req.params.id) === String(req.user._id) && !isActive) {
      return res.status(400).json({
        success: false,
        message: 'Administrators cannot deactivate their own active account.',
      });
    }

    const target = await User.findById(req.params.id).select('-password');
    if (!target) {
      return res.status(404).json({ success: false, message: 'User not found.' });
    }

    target.isActive = isActive;
    await target.save();

    await logActivity({
      user: req.user,
      action: 'USER_STATUS_CHANGED',
      targetType: 'USER',
      targetId: target._id,
      targetName: target.email,
      details: { isActive },
      req,
      status: 'SUCCESS',
    });

    res.json({
      success: true,
      message: `User account ${isActive ? 'activated' : 'deactivated'}.`,
      user: target,
    });
  } catch (err) {
    next(err);
  }
};

exports.updateUserRole = async (req, res, next) => {
  try {
    const { role } = req.body;
    if (!['admin', 'analyst', 'viewer'].includes(role)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid role. Allowed values: admin, analyst, viewer.',
      });
    }

    if (String(req.params.id) === String(req.user._id) && role !== 'admin') {
      return res.status(400).json({
        success: false,
        message: 'You cannot demote your own administrator role.',
      });
    }

    const target = await User.findById(req.params.id).select('-password');
    if (!target) {
      return res.status(404).json({ success: false, message: 'User not found.' });
    }

    const previousRole = target.role;
    target.role = role;
    await target.save();

    await logActivity({
      user: req.user,
      action: 'USER_ROLE_CHANGED',
      targetType: 'USER',
      targetId: target._id,
      targetName: target.email,
      details: { previousRole, newRole: role },
      req,
      status: 'SUCCESS',
    });

    res.json({
      success: true,
      message: `User role updated to ${role}.`,
      user: target,
    });
  } catch (err) {
    next(err);
  }
};
