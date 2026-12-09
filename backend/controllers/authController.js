const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const { logActivity } = require('../utils/logger');

const signToken = (user) => {
  return jwt.sign({ id: user._id, role: user.role }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN || '7d',
  });
};

const sanitizeUser = (user) => ({
  id: user._id,
  name: user.name,
  email: user.email,
  role: user.role,
  isActive: user.isActive,
  lastLogin: user.lastLogin,
  preferences: user.preferences,
  createdAt: user.createdAt,
});

exports.register = async (req, res, next) => {
  try {
    const { name, email, password, confirmPassword } = req.body;

    if (!name || !email || !password) {
      return res.status(400).json({
        success: false,
        message: 'Name, email, and password are required.',
      });
    }

    if (confirmPassword !== undefined && password !== confirmPassword) {
      return res.status(400).json({
        success: false,
        message: 'Passwords do not match.',
      });
    }

    if (password.length < 8) {
      return res.status(400).json({
        success: false,
        message: 'Password must be at least 8 characters long.',
      });
    }

    const normalizedEmail = email.trim().toLowerCase();
    const existing = await User.findOne({ email: normalizedEmail });
    if (existing) {
      return res.status(409).json({
        success: false,
        message: 'An account with this email already exists.',
      });
    }

    // Security rule: public registration can never create an administrator.
    const user = await User.create({
      name: name.trim(),
      email: normalizedEmail,
      password,
      role: 'analyst',
    });

    await logActivity({
      user,
      action: 'USER_REGISTER',
      targetType: 'USER',
      targetId: user._id,
      targetName: user.email,
      details: { assignedRole: user.role },
      req,
      status: 'SUCCESS',
    });

    const token = signToken(user);
    res.status(201).json({
      success: true,
      message: 'Account created successfully.',
      token,
      user: sanitizeUser(user),
    });
  } catch (err) {
    next(err);
  }
};

exports.login = async (req, res, next) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({
        success: false,
        message: 'Email and password are required.',
      });
    }

    const user = await User.findOne({ email: email.trim().toLowerCase() }).select('+password');
    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password.',
      });
    }

    if (!user.isActive) {
      return res.status(403).json({
        success: false,
        message: 'Account is deactivated. Please contact an administrator.',
      });
    }

    const isMatch = await user.comparePassword(password);
    if (!isMatch) {
      await logActivity({
        user,
        action: 'USER_LOGIN',
        targetType: 'USER',
        targetId: user._id,
        targetName: user.email,
        details: { reason: 'Incorrect password' },
        req,
        status: 'FAILURE',
      });
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password.',
      });
    }

    user.lastLogin = new Date();
    await user.save({ validateBeforeSave: false });

    await logActivity({
      user,
      action: 'USER_LOGIN',
      targetType: 'USER',
      targetId: user._id,
      targetName: user.email,
      details: { role: user.role },
      req,
      status: 'SUCCESS',
    });

    const token = signToken(user);
    res.json({
      success: true,
      message: 'Login successful.',
      token,
      user: sanitizeUser(user),
    });
  } catch (err) {
    next(err);
  }
};

exports.getMe = async (req, res) => {
  res.json({
    success: true,
    user: sanitizeUser(req.user),
  });
};

exports.logout = async (req, res) => {
  await logActivity({
    user: req.user,
    action: 'USER_LOGOUT',
    targetType: 'USER',
    targetId: req.user._id,
    targetName: req.user.email,
    req,
    status: 'SUCCESS',
  });

  res.json({
    success: true,
    message: 'Logged out successfully.',
  });
};

exports.forgotPassword = async (req, res, next) => {
  try {
    const { email } = req.body;
    if (!email) {
      return res.status(400).json({ success: false, message: 'Email is required.' });
    }

    const user = await User.findOne({ email: email.trim().toLowerCase() });
    if (!user) {
      return res.json({
        success: true,
        message: 'If an account matches that email, a password reset code has been generated.',
      });
    }

    const rawToken = crypto.randomBytes(4).toString('hex').toUpperCase();
    const hashedToken = crypto.createHash('sha256').update(rawToken).digest('hex');

    user.resetPasswordToken = hashedToken;
    user.resetPasswordExpires = new Date(Date.now() + 15 * 60 * 1000);
    await user.save({ validateBeforeSave: false });

    await logActivity({
      user,
      action: 'PASSWORD_RESET',
      targetType: 'USER',
      targetId: user._id,
      targetName: user.email,
      details: { stage: 'TOKEN_ISSUED' },
      req,
      status: 'SUCCESS',
    });

    res.json({
      success: true,
      message: 'Reset code generated (valid for 15 minutes).',
      // Exposed only in non-production environments without an external SMTP relay
      ...(process.env.NODE_ENV !== 'production' ? { devResetToken: rawToken } : {}),
    });
  } catch (err) {
    next(err);
  }
};

exports.resetPassword = async (req, res, next) => {
  try {
    const { email, token, newPassword } = req.body;
    if (!email || !token || !newPassword) {
      return res.status(400).json({
        success: false,
        message: 'Email, reset token, and new password are required.',
      });
    }

    if (newPassword.length < 8) {
      return res.status(400).json({
        success: false,
        message: 'New password must be at least 8 characters long.',
      });
    }

    const hashedToken = crypto
      .createHash('sha256')
      .update(String(token).trim().toUpperCase())
      .digest('hex');

    const user = await User.findOne({
      email: email.trim().toLowerCase(),
      resetPasswordToken: hashedToken,
      resetPasswordExpires: { $gt: new Date() },
    }).select('+password +resetPasswordToken +resetPasswordExpires');

    if (!user) {
      return res.status(400).json({
        success: false,
        message: 'Invalid or expired reset code.',
      });
    }

    user.password = newPassword;
    user.resetPasswordToken = undefined;
    user.resetPasswordExpires = undefined;
    await user.save();

    await logActivity({
      user,
      action: 'PASSWORD_RESET',
      targetType: 'USER',
      targetId: user._id,
      targetName: user.email,
      details: { stage: 'PASSWORD_UPDATED' },
      req,
      status: 'SUCCESS',
    });

    res.json({
      success: true,
      message: 'Password has been reset successfully. You can now log in.',
    });
  } catch (err) {
    next(err);
  }
};

exports.changePassword = async (req, res, next) => {
  try {
    const { currentPassword, newPassword } = req.body;
    if (!currentPassword || !newPassword) {
      return res.status(400).json({
        success: false,
        message: 'Current password and new password are required.',
      });
    }

    if (newPassword.length < 8) {
      return res.status(400).json({
        success: false,
        message: 'New password must be at least 8 characters.',
      });
    }

    const user = await User.findById(req.user._id).select('+password');
    const matches = await user.comparePassword(currentPassword);
    if (!matches) {
      return res.status(400).json({
        success: false,
        message: 'Current password is incorrect.',
      });
    }

    user.password = newPassword;
    await user.save();

    await logActivity({
      user: req.user,
      action: 'PASSWORD_CHANGED',
      targetType: 'USER',
      targetId: req.user._id,
      targetName: req.user.email,
      req,
      status: 'SUCCESS',
    });

    res.json({
      success: true,
      message: 'Password updated successfully.',
    });
  } catch (err) {
    next(err);
  }
};

exports.updateProfile = async (req, res, next) => {
  try {
    const { name, preferences } = req.body;
    const user = await User.findById(req.user._id);
    if (name && name.trim().length >= 2) {
      user.name = name.trim();
    }
    if (preferences && typeof preferences === 'object') {
      user.preferences = {
        emailNotifications:
          preferences.emailNotifications ?? user.preferences?.emailNotifications ?? true,
        highRiskOnly: preferences.highRiskOnly ?? user.preferences?.highRiskOnly ?? false,
      };
    }
    await user.save();

    await logActivity({
      user,
      action: 'PROFILE_UPDATED',
      targetType: 'USER',
      targetId: user._id,
      targetName: user.email,
      req,
      status: 'SUCCESS',
    });

    res.json({
      success: true,
      message: 'Profile updated successfully.',
      user: sanitizeUser(user),
    });
  } catch (err) {
    next(err);
  }
};
