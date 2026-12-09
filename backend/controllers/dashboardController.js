const File = require('../models/File');
const SecurityAlert = require('../models/SecurityAlert');
const ActivityLog = require('../models/ActivityLog');
const AIAnalysis = require('../models/AIAnalysis');

exports.getDashboardStats = async (req, res, next) => {
  try {
    const sevenDaysAgo = new Date(Date.now() - 6 * 24 * 60 * 60 * 1000);
    sevenDaysAgo.setHours(0, 0, 0, 0);

    const [
      totalFiles,
      verifiedFiles,
      modifiedFiles,
      missingFiles,
      deletedFiles,
      totalAlerts,
      unresolvedAlerts,
      highRiskAlerts,
      mediumRiskAlerts,
      lowRiskAlerts,
      highRiskAI,
      recentActivity,
      latestAlerts,
      activityLogs7d,
    ] = await Promise.all([
      File.countDocuments({ isDeleted: false }),
      File.countDocuments({ isDeleted: false, status: 'VERIFIED' }),
      File.countDocuments({ isDeleted: false, status: 'MODIFIED' }),
      File.countDocuments({ isDeleted: false, status: 'MISSING' }),
      File.countDocuments({ isDeleted: true }),
      SecurityAlert.countDocuments(),
      SecurityAlert.countDocuments({ isResolved: false }),
      SecurityAlert.countDocuments({ riskLevel: 'HIGH' }),
      SecurityAlert.countDocuments({ riskLevel: 'MEDIUM' }),
      SecurityAlert.countDocuments({ riskLevel: 'LOW' }),
      AIAnalysis.countDocuments({ riskLevel: 'HIGH' }),
      ActivityLog.find().populate('user', 'name email').sort({ createdAt: -1 }).limit(10).lean(),
      SecurityAlert.find()
        .populate('file', 'originalName status')
        .sort({ createdAt: -1 })
        .limit(6)
        .lean(),
      ActivityLog.find({ createdAt: { $gte: sevenDaysAgo } }).lean(),
    ]);

    // Build 7-day File Activity Chart series from real ActivityLog records
    const dayMap = new Map();
    for (let i = 6; i >= 0; i--) {
      const d = new Date(Date.now() - i * 24 * 60 * 60 * 1000);
      const key = d.toISOString().slice(0, 10);
      const label = d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
      dayMap.set(key, { date: label, uploads: 0, verifications: 0, incidents: 0 });
    }

    for (const log of activityLogs7d) {
      const key = new Date(log.createdAt).toISOString().slice(0, 10);
      const bucket = dayMap.get(key);
      if (!bucket) continue;
      if (log.action === 'FILE_UPLOAD') bucket.uploads += 1;
      else if (log.action === 'FILE_VERIFY' || log.action === 'MONITOR_SCAN') {
        bucket.verifications += 1;
      }
      if (
        log.action === 'FILE_MODIFIED' ||
        log.action === 'FILE_DELETE' ||
        log.action === 'FILE_MISSING' ||
        log.status === 'FAILURE'
      ) {
        bucket.incidents += 1;
      }
    }

    const fileActivityChart = Array.from(dayMap.values());

    const riskDistributionChart = [
      { name: 'Low Risk', value: lowRiskAlerts, color: '#22c55e' },
      { name: 'Medium Risk', value: mediumRiskAlerts, color: '#f97316' },
      { name: 'High Risk', value: highRiskAlerts, color: '#ef4444' },
    ];

    res.json({
      success: true,
      stats: {
        totalFiles,
        verifiedFiles,
        modifiedFiles,
        missingFiles,
        deletedFiles,
        totalAlerts,
        unresolvedAlerts,
        highRiskActivities: highRiskAlerts + highRiskAI,
        recentActivity,
        latestAlerts,
        fileActivityChart,
        riskDistributionChart,
      },
    });
  } catch (err) {
    next(err);
  }
};
