const AIAnalysis = require('../models/AIAnalysis');
const { runAIAnalysis } = require('../services/aiService');

exports.analyzeActivity = async (req, res, next) => {
  try {
    const windowHours = Math.min(720, Math.max(1, Number(req.body?.windowHours) || 24));
    const analysis = await runAIAnalysis({
      user: req.user,
      windowHours,
      req,
    });

    const populated = await AIAnalysis.findById(analysis._id)
      .populate('triggeredBy', 'name email role')
      .lean();

    res.status(201).json({
      success: true,
      message: `AI security analysis complete (${populated.riskLevel} risk).`,
      analysis: populated,
    });
  } catch (err) {
    next(err);
  }
};

exports.getAnalysisHistory = async (req, res, next) => {
  try {
    const history = await AIAnalysis.find()
      .populate('triggeredBy', 'name email role')
      .sort({ createdAt: -1 })
      .limit(50)
      .lean();

    res.json({
      success: true,
      count: history.length,
      history,
    });
  } catch (err) {
    next(err);
  }
};
