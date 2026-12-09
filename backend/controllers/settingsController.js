const axios = require('axios');
const mongoose = require('mongoose');
const SystemSettings = require('../models/SystemSettings');
const { refreshMonitoringScheduler } = require('../services/monitoringService');
const { logActivity } = require('../utils/logger');

exports.getSettings = async (req, res, next) => {
  try {
    const settings = await SystemSettings.getGlobal();

    let aiServiceReachable = false;
    if (process.env.AI_SERVICE_URL) {
      try {
        const health = await axios.get(`${process.env.AI_SERVICE_URL}/health`, { timeout: 1500 });
        aiServiceReachable = health.status === 200;
      } catch {
        aiServiceReachable = false;
      }
    }

    res.json({
      success: true,
      settings,
      systemInfo: {
        nodeVersion: process.version,
        environment: process.env.NODE_ENV || 'development',
        databaseState: mongoose.connection.readyState === 1 ? 'Connected' : 'Disconnected',
        databaseHost: mongoose.connection.host || 'unknown',
        aiServiceReachable,
        hashAlgorithm: 'SHA-256 (Node.js Crypto)',
        version: '1.0.0',
      },
    });
  } catch (err) {
    next(err);
  }
};

exports.updateSettings = async (req, res, next) => {
  try {
    const settings = await SystemSettings.getGlobal();
    const allowedFields = [
      'appName',
      'maxFileSizeMB',
      'allowedExtensions',
      'scheduledScanEnabled',
      'scanIntervalMinutes',
      'emailNotifications',
      'alertOnNewUpload',
      'highRiskAlertsOnly',
      'alertRetentionDays',
      'aiServiceEnabled',
      'anomalyThresholdModCount',
      'anomalyThresholdDelCount',
      'anomalyThresholdFailVerify',
    ];

    for (const field of allowedFields) {
      if (req.body[field] !== undefined) {
        settings[field] = req.body[field];
      }
    }
    settings.updatedBy = req.user._id;
    await settings.save();

    await refreshMonitoringScheduler();

    await logActivity({
      user: req.user,
      action: 'SETTINGS_UPDATED',
      targetType: 'SETTINGS',
      targetId: settings._id,
      targetName: 'Global System Settings',
      details: {
        scheduledScanEnabled: settings.scheduledScanEnabled,
        scanIntervalMinutes: settings.scanIntervalMinutes,
        maxFileSizeMB: settings.maxFileSizeMB,
      },
      req,
      status: 'SUCCESS',
    });

    res.json({
      success: true,
      message: 'System settings saved successfully.',
      settings,
    });
  } catch (err) {
    next(err);
  }
};
