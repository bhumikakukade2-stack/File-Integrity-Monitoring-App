const File = require('../models/File');
const MonitoringScan = require('../models/MonitoringScan');
const SystemSettings = require('../models/SystemSettings');
const { runMonitoringScan } = require('../services/monitoringService');

exports.getMonitoringStatus = async (req, res, next) => {
  try {
    const [settings, lastScan, verified, modified, missing, deleted, total] = await Promise.all([
      SystemSettings.getGlobal(),
      MonitoringScan.findOne().populate('triggeredBy', 'name email').sort({ createdAt: -1 }).lean(),
      File.countDocuments({ isDeleted: false, status: 'VERIFIED' }),
      File.countDocuments({ isDeleted: false, status: 'MODIFIED' }),
      File.countDocuments({ isDeleted: false, status: 'MISSING' }),
      File.countDocuments({ isDeleted: true }),
      File.countDocuments({ isDeleted: false }),
    ]);

    res.json({
      success: true,
      status: {
        scopeNotice:
          'Browser and web-server monitoring covers files uploaded and managed inside AegisFIM. Continuous monitoring of arbitrary local PC folders requires installing an additional local desktop agent.',
        scheduledScanEnabled: settings.scheduledScanEnabled,
        scanIntervalMinutes: settings.scanIntervalMinutes,
        lastScheduledScanAt: settings.lastScheduledScanAt,
        lastScan,
        counts: {
          activeMonitored: total,
          verified,
          modified,
          missing,
          deleted,
        },
      },
    });
  } catch (err) {
    next(err);
  }
};

exports.triggerScan = async (req, res, next) => {
  try {
    const scan = await runMonitoringScan({
      user: req.user,
      triggerType: 'MANUAL',
      req,
    });

    const populated = await MonitoringScan.findById(scan._id)
      .populate('triggeredBy', 'name email')
      .lean();

    res.json({
      success: true,
      message: `Monitoring scan completed: ${scan.verifiedCount} verified, ${scan.modifiedCount} modified, ${scan.missingCount} missing.`,
      scan: populated,
    });
  } catch (err) {
    next(err);
  }
};

exports.getMonitoringHistory = async (req, res, next) => {
  try {
    const scans = await MonitoringScan.find()
      .populate('triggeredBy', 'name email')
      .sort({ createdAt: -1 })
      .limit(50)
      .lean();

    res.json({
      success: true,
      count: scans.length,
      history: scans,
    });
  } catch (err) {
    next(err);
  }
};
