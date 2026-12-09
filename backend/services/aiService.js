const axios = require('axios');
const ActivityLog = require('../models/ActivityLog');
const VerificationHistory = require('../models/VerificationHistory');
const SecurityAlert = require('../models/SecurityAlert');
const File = require('../models/File');
const AIAnalysis = require('../models/AIAnalysis');
const SystemSettings = require('../models/SystemSettings');
const { logActivity, createSecurityAlert } = require('../utils/logger');

/**
 * Transparent rule-based anomaly analysis fallback when Python Scikit-learn service is unavailable.
 */
const runRuleBasedAnalysis = (metrics, settings) => {
  const modThreshold = settings.anomalyThresholdModCount || 2;
  const delThreshold = settings.anomalyThresholdDelCount || 2;
  const failThreshold = settings.anomalyThresholdFailVerify || 2;

  const findings = [];
  const reasons = [];
  let riskScore = 10;
  let predictedAnomaliesCount = 0;

  // 1. Confirmed hash mismatches (separate from behavioral prediction)
  const confirmedMismatchesCount =
    metrics.modificationsCount + metrics.failedVerificationsCount;

  if (confirmedMismatchesCount > 0) {
    riskScore += Math.min(40, confirmedMismatchesCount * 15);
    reasons.push(
      `Confirmed Integrity Mismatches: ${confirmedMismatchesCount} file hash mismatch(es) recorded in the last ${metrics.windowHours}h.`
    );
    findings.push({
      category: 'Confirmed Hash Mismatch',
      severity: confirmedMismatchesCount >= modThreshold ? 'HIGH' : 'MEDIUM',
      explanation: `Detected ${metrics.modificationsCount} modified file event(s) and ${metrics.failedVerificationsCount} failed SHA-256 verification(s).`,
      recommendation: 'Inspect modified files immediately, compare backups, and resolve open integrity alerts.',
      isConfirmedMismatch: true,
    });
  }

  // 2. Missing files
  if (metrics.missingFilesCount > 0) {
    riskScore += Math.min(25, metrics.missingFilesCount * 15);
    reasons.push(
      `Missing Managed Files: ${metrics.missingFilesCount} registered file(s) missing from storage.`
    );
    findings.push({
      category: 'Missing Protected Files',
      severity: 'HIGH',
      explanation: `${metrics.missingFilesCount} registered file(s) could not be found during storage checks.`,
      recommendation: 'Verify server storage integrity and review recent deletion/access logs.',
      isConfirmedMismatch: true,
    });
  }

  // 3. Abnormal deletion frequency (behavioral anomaly)
  if (metrics.deletionsCount >= delThreshold) {
    predictedAnomaliesCount += 1;
    riskScore += Math.min(25, metrics.deletionsCount * 8);
    reasons.push(
      `Unusual Deletion Pattern: ${metrics.deletionsCount} deletions exceeded threshold (${delThreshold}).`
    );
    findings.push({
      category: 'Deletion Burst Anomaly',
      severity: metrics.deletionsCount >= delThreshold * 2 ? 'HIGH' : 'MEDIUM',
      explanation: `${metrics.deletionsCount} file deletions occurred within ${metrics.windowHours} hours (threshold: ${delThreshold}).`,
      recommendation: 'Audit user deletion history and restrict delete permissions if unauthorized.',
      isConfirmedMismatch: false,
    });
  }

  // 4. Activity spike / burst frequency
  if (metrics.peakHourlyActivity >= 15) {
    predictedAnomaliesCount += 1;
    riskScore += 15;
    reasons.push(
      `Activity Spike: Peak of ${metrics.peakHourlyActivity} operations within a single hour.`
    );
    findings.push({
      category: 'High-Frequency Operation Spike',
      severity: metrics.peakHourlyActivity >= 30 ? 'HIGH' : 'MEDIUM',
      explanation: `Observed ${metrics.peakHourlyActivity} events in a single hour compared to normal baseline.`,
      recommendation: 'Review Activity Logs during the peak window for automated scripts or compromised credentials.',
      isConfirmedMismatch: false,
    });
  }

  if (metrics.failedVerificationsCount >= failThreshold) {
    predictedAnomaliesCount += 1;
    riskScore += 12;
    reasons.push(
      `Repeated Verification Failures: ${metrics.failedVerificationsCount} failed verification attempts.`
    );
    findings.push({
      category: 'Repeated Verification Failures',
      severity: 'MEDIUM',
      explanation: `${metrics.failedVerificationsCount} SHA-256 verification attempts did not match the protected baseline.`,
      recommendation: 'Validate whether legitimate file updates occurred without re-registering or investigate tampering.',
      isConfirmedMismatch: false,
    });
  }

  if (findings.length === 0) {
    reasons.push(
      `Normal Activity Baseline: ${metrics.totalActivities} total operations analyzed with no anomalous patterns or hash mismatches.`
    );
    findings.push({
      category: 'Baseline Normal Operations',
      severity: 'LOW',
      explanation: 'File modifications, deletions, and verification failures are all within expected operational thresholds.',
      recommendation: 'Continue scheduled integrity monitoring and periodic reviews.',
      isConfirmedMismatch: false,
    });
  }

  riskScore = Math.max(0, Math.min(100, Math.round(riskScore)));
  const riskLevel = riskScore >= 70 ? 'HIGH' : riskScore >= 35 ? 'MEDIUM' : 'LOW';

  const recommendedAction =
    riskLevel === 'HIGH'
      ? 'Immediate incident response advised: lock suspect accounts, verify backups of affected files, and resolve High-risk alerts.'
      : riskLevel === 'MEDIUM'
      ? 'Investigate flagged activity logs, validate recent file changes with owners, and run a full monitoring scan.'
      : 'No anomalous threats detected. Maintain standard scheduled SHA-256 integrity checks.';

  return {
    engine: 'RULE_BASED_HEURISTIC',
    modelLabel: 'Transparent Rule-Based Anomaly Detector (Fallback — Python ML service offline)',
    confirmedMismatchesCount,
    predictedAnomaliesCount,
    riskScore,
    riskLevel,
    reasons,
    findings,
    recommendedAction,
  };
};

/**
 * Aggregate real database metrics and run AI anomaly detection.
 */
const runAIAnalysis = async ({ user, windowHours = 24, req = null }) => {
  const settings = await SystemSettings.getGlobal();
  const since = new Date(Date.now() - windowHours * 60 * 60 * 1000);

  const [logs, failedVerifications, missingFiles, modifiedFiles, alerts] = await Promise.all([
    ActivityLog.find({ createdAt: { $gte: since } }).lean(),
    VerificationHistory.countDocuments({ verifiedAt: { $gte: since }, status: 'MODIFIED' }),
    File.countDocuments({ isDeleted: false, status: 'MISSING' }),
    File.countDocuments({ isDeleted: false, status: 'MODIFIED' }),
    SecurityAlert.countDocuments({ createdAt: { $gte: since } }),
  ]);

  const modificationsCount =
    logs.filter((l) => l.action === 'FILE_MODIFIED').length || modifiedFiles;
  const deletionsCount = logs.filter((l) => l.action === 'FILE_DELETE').length;
  const uniqueUsers = new Set(logs.map((l) => String(l.user || 'system')));
  const uniqueFiles = new Set(
    logs.filter((l) => l.targetType === 'FILE' && l.targetId).map((l) => l.targetId)
  );

  // Bucket logs by hour to compute peak hourly activity & time-series features for Isolation Forest
  const hourlyBuckets = {};
  for (const log of logs) {
    const d = new Date(log.createdAt);
    const key = `${d.getUTCFullYear()}-${d.getUTCMonth()}-${d.getUTCDate()}-${d.getUTCHours()}`;
    if (!hourlyBuckets[key]) {
      hourlyBuckets[key] = { total: 0, mods: 0, dels: 0, fails: 0 };
    }
    hourlyBuckets[key].total += 1;
    if (log.action === 'FILE_MODIFIED') hourlyBuckets[key].mods += 1;
    if (log.action === 'FILE_DELETE') hourlyBuckets[key].dels += 1;
    if (log.status === 'FAILURE') hourlyBuckets[key].fails += 1;
  }

  const bucketValues = Object.values(hourlyBuckets);
  const peakHourlyActivity = bucketValues.reduce((max, b) => Math.max(max, b.total), 0);

  const metricsAnalyzed = {
    totalActivities: logs.length,
    modificationsCount,
    deletionsCount,
    failedVerificationsCount: failedVerifications,
    missingFilesCount: missingFiles,
    alertsCount: alerts,
    uniqueUsersCount: uniqueUsers.size,
    uniqueFilesCount: uniqueFiles.size,
    peakHourlyActivity,
    windowHours,
  };

  let result = null;

  if (settings.aiServiceEnabled && process.env.AI_SERVICE_URL) {
    try {
      const response = await axios.post(
        `${process.env.AI_SERVICE_URL}/analyze`,
        {
          metrics: metricsAnalyzed,
          hourlyBuckets: bucketValues,
          thresholds: {
            modCount: settings.anomalyThresholdModCount,
            delCount: settings.anomalyThresholdDelCount,
            failVerify: settings.anomalyThresholdFailVerify,
          },
        },
        { timeout: 4000 }
      );
      if (response.data && typeof response.data.riskScore === 'number') {
        result = {
          engine: 'PYTHON_ISOLATION_FOREST',
          modelLabel: response.data.modelLabel || 'Scikit-learn Isolation Forest',
          confirmedMismatchesCount: response.data.confirmedMismatchesCount ?? 0,
          predictedAnomaliesCount: response.data.predictedAnomaliesCount ?? 0,
          riskScore: response.data.riskScore,
          riskLevel: response.data.riskLevel,
          reasons: response.data.reasons || [],
          findings: response.data.findings || [],
          recommendedAction: response.data.recommendedAction,
        };
      }
    } catch (err) {
      console.warn('[AI Service] Python service unreachable, using transparent rule-based fallback:', err.message);
    }
  }

  if (!result) {
    result = runRuleBasedAnalysis(metricsAnalyzed, settings);
  }

  const analysis = await AIAnalysis.create({
    triggeredBy: user._id,
    ...result,
    windowHours,
    metricsAnalyzed,
  });

  await logActivity({
    user,
    action: 'AI_ANALYSIS',
    targetType: 'AI_ENGINE',
    targetId: analysis._id,
    targetName: result.engine,
    details: {
      riskScore: result.riskScore,
      riskLevel: result.riskLevel,
      confirmedMismatchesCount: result.confirmedMismatchesCount,
      predictedAnomaliesCount: result.predictedAnomaliesCount,
    },
    req,
    status: result.riskLevel === 'HIGH' ? 'WARNING' : 'SUCCESS',
  });

  if (result.riskLevel === 'HIGH') {
    await createSecurityAlert({
      title: `AI Security Alert: High Risk Activity Detected (Score ${result.riskScore}/100)`,
      message: result.reasons[0] || 'Abnormal file integrity or deletion pattern detected by AI analysis.',
      type: 'SUSPICIOUS_ACTIVITY',
      riskLevel: 'HIGH',
      relatedUserId: user._id,
      metadata: { analysisId: analysis._id, engine: result.engine },
    });
  }

  return analysis;
};

module.exports = {
  runAIAnalysis,
  runRuleBasedAnalysis,
};
