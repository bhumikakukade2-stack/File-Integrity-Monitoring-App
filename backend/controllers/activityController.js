const ActivityLog = require('../models/ActivityLog');

exports.listActivityLogs = async (req, res, next) => {
  try {
    const { action = 'ALL', status = 'ALL', search = '', limit = 150 } = req.query;
    const query = {};

    if (action !== 'ALL') query.action = action;
    if (status !== 'ALL') query.status = status;

    if (search.trim()) {
      const regex = { $regex: search.trim(), $options: 'i' };
      query.$or = [{ userName: regex }, { userEmail: regex }, { targetName: regex }, { action: regex }];
    }

    const logs = await ActivityLog.find(query)
      .populate('user', 'name email role')
      .sort({ createdAt: -1 })
      .limit(Math.min(500, Number(limit) || 150))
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
