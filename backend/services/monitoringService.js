const fs = require('fs');
const File = require('../models/File');
const FileHash = require('../models/FileHash');
const VerificationHistory = require('../models/VerificationHistory');
const MonitoringScan = require('../models/MonitoringScan');
const SystemSettings = require('../models/SystemSettings');
const { calculateFileSHA256 } = require('../utils/hash');
const { logActivity, createSecurityAlert } = require('../utils/logger');

let schedulerTimer = null;

/**
 * Execute an integrity scan across all application-registered files.
 * Compares live on-disk SHA-256 against protected FileHash.originalHash.
 */
const runMonitoringScan = async ({ user = null, triggerType = 'MANUAL', req = null } = {}) => {
  const start = Date.now();
  const lastScan = await MonitoringScan.findOne().sort({ createdAt: -1 });
  const sinceDate = lastScan ? lastScan.createdAt : new Date(0);

  const activeFiles = await File.find({ isDeleted: false }).populate('uploadedBy', 'name email');
  const deletedFilesSinceLast = await File.countDocuments({
    isDeleted: true,
    deletedAt: { $gt: sinceDate },
  });
  const newFilesSinceLast = await File.countDocuments({
    isDeleted: false,
    createdAt: { $gt: sinceDate },
  });

  let verifiedCount = 0;
  let modifiedCount = 0;
  let missingCount = 0;
  let alertsGenerated = 0;
  const findings = [];

  for (const fileDoc of activeFiles) {
    const hashRecord = await FileHash.findOne({ file: fileDoc._id });
    if (!hashRecord) continue;

    const previousStatus = fileDoc.status;
    let newStatus = 'VERIFIED';
    let actualHash = '';
    let details = 'File hash matches protected SHA-256 baseline.';

    if (!fs.existsSync(fileDoc.filePath)) {
      newStatus = 'MISSING';
      actualHash = 'FILE_MISSING_ON_STORAGE';
      missingCount += 1;
      details = 'Registered file is missing from managed storage.';

      if (previousStatus !== 'MISSING') {
        const alert = await createSecurityAlert({
          title: `Missing File Detected: ${fileDoc.originalName}`,
          message: `Monitoring scan could not locate "${fileDoc.originalName}" in managed storage.`,
          type: 'FILE_MISSING',
          riskLevel: 'HIGH',
          fileId: fileDoc._id,
          relatedUserId: user?._id || fileDoc.uploadedBy?._id || null,
          metadata: { triggerType, expectedHash: hashRecord.originalHash },
        });
        if (alert) alertsGenerated += 1;
        await logActivity({
          user,
          action: 'FILE_MISSING',
          targetType: 'FILE',
          targetId: fileDoc._id,
          targetName: fileDoc.originalName,
          details: { triggerType },
          req,
          status: 'FAILURE',
        });
      }
    } else {
      actualHash = await calculateFileSHA256(fileDoc.filePath);
      if (actualHash !== hashRecord.originalHash) {
        newStatus = 'MODIFIED';
        modifiedCount += 1;
        details = 'SHA-256 mismatch detected during integrity scan.';

        if (previousStatus !== 'MODIFIED') {
          const alert = await createSecurityAlert({
            title: `File Modification Detected: ${fileDoc.originalName}`,
            message: `SHA-256 mismatch for "${fileDoc.originalName}". Expected ${hashRecord.originalHash.slice(0, 12)}..., got ${actualHash.slice(0, 12)}...`,
            type: 'FILE_MODIFIED',
            riskLevel: 'HIGH',
            fileId: fileDoc._id,
            relatedUserId: user?._id || fileDoc.uploadedBy?._id || null,
            metadata: {
              triggerType,
              expectedHash: hashRecord.originalHash,
              actualHash,
            },
          });
          if (alert) alertsGenerated += 1;
          await logActivity({
            user,
            action: 'FILE_MODIFIED',
            targetType: 'FILE',
            targetId: fileDoc._id,
            targetName: fileDoc.originalName,
            details: { expectedHash: hashRecord.originalHash, actualHash, triggerType },
            req,
            status: 'FAILURE',
          });
        }
      } else {
        verifiedCount += 1;
      }
    }

    fileDoc.status = newStatus;
    fileDoc.currentHash = actualHash;
    fileDoc.lastCheckedAt = new Date();
    await fileDoc.save();

    if (user) {
      await VerificationHistory.create({
        file: fileDoc._id,
        verifiedBy: user._id,
        expectedHash: hashRecord.originalHash,
        actualHash,
        status: newStatus,
        source: 'MONITORING_SCAN',
        notes: details,
      });
    }

    findings.push({
      fileId: fileDoc._id,
      fileName: fileDoc.originalName,
      previousStatus,
      newStatus,
      details,
    });
  }

  const scan = await MonitoringScan.create({
    triggeredBy: user?._id || null,
    triggerType,
    totalScanned: activeFiles.length,
    verifiedCount,
    modifiedCount,
    missingCount,
    deletedCount: deletedFilesSinceLast,
    newFilesCount: newFilesSinceLast,
    alertsGenerated,
    durationMs: Date.now() - start,
    findings,
  });

  if (triggerType === 'SCHEDULED') {
    await SystemSettings.findOneAndUpdate(
      { singletonKey: 'GLOBAL_SETTINGS' },
      { lastScheduledScanAt: new Date() }
    );
  }

  await logActivity({
    user,
    action: 'MONITOR_SCAN',
    targetType: 'MONITORING',
    targetId: scan._id,
    targetName: `${triggerType} Integrity Scan`,
    details: {
      totalScanned: activeFiles.length,
      verifiedCount,
      modifiedCount,
      missingCount,
      alertsGenerated,
    },
    req,
    status: modifiedCount > 0 || missingCount > 0 ? 'WARNING' : 'SUCCESS',
  });

  return scan;
};

/**
 * Start or reload the background scheduled scan timer based on SystemSettings.
 */
const refreshMonitoringScheduler = async () => {
  if (schedulerTimer) {
    clearInterval(schedulerTimer);
    schedulerTimer = null;
  }

  try {
    const settings = await SystemSettings.getGlobal();
    if (!settings.scheduledScanEnabled) {
      return;
    }

    const intervalMs = Math.max(1, settings.scanIntervalMinutes || 15) * 60 * 1000;
    schedulerTimer = setInterval(async () => {
      try {
        await runMonitoringScan({ triggerType: 'SCHEDULED' });
      } catch (err) {
        console.error('[MonitorScheduler] Scheduled scan failed:', err.message);
      }
    }, intervalMs);

    if (typeof schedulerTimer.unref === 'function') {
      schedulerTimer.unref();
    }
    console.log(`[MonitorScheduler] Scheduled scans active every ${settings.scanIntervalMinutes} min.`);
  } catch (err) {
    console.error('[MonitorScheduler] Failed to initialize scheduler:', err.message);
  }
};

module.exports = {
  runMonitoringScan,
  refreshMonitoringScheduler,
};
