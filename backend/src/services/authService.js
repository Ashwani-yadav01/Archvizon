const crypto = require('crypto');
const User = require('../models/User');
const Organization = require('../models/Organization');
const Workspace = require('../models/Workspace');
const { signToken } = require('../utils/token');
const { ROLES } = require('../constants/roles');
const config = require('../config/env');
const emailService = require('./emailService');

class AuthService {
  /**
   * Register a new Studio/Firm, its isolated Workspace, and its primary owner account.
   */
  async registerFirm({ firmName, organizationType, name, email, password, phone, city, country, accountRole }) {
    const normalizedEmail = email.trim().toLowerCase();
    const existing = await User.findOne({ email: normalizedEmail });
    if (existing) {
      const error = new Error('An account with this email address already exists');
      error.statusCode = 409;
      throw error;
    }

    const assignedRole = accountRole === ROLES.PROJECT_MANAGER ? ROLES.PROJECT_MANAGER : ROLES.FIRM_OWNER;

    const passwordHash = await User.hashPassword(password);
    const trimmedFirmName = firmName.trim();
    const baseSlug =
      trimmedFirmName
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '') || 'studio';
    const slug = `${baseSlug}-${Date.now().toString(36)}`;

    // 1. Create the isolated multi-tenant Workspace
    const workspace = new Workspace({
      name: trimmedFirmName,
      slug,
      branding: {
        brandName: trimmedFirmName,
        logoUrl: '',
        primaryColor: '#0284c7'
      },
      plan: 'FREE',
      status: 'ACTIVE'
    });
    await workspace.save();

    // 2. Create the primary user account scoped to the Workspace
    const user = new User({
      name: name.trim(),
      email: normalizedEmail,
      passwordHash,
      organization: trimmedFirmName,
      phone: phone || '',
      role: assignedRole,
      accountType: 'FIRM',
      workspaceId: workspace._id,
      accountStatus: 'ACTIVE'
    });
    await user.save();

    // Link workspace owner
    workspace.ownerId = user._id;
    await workspace.save();

    // 3. Create the Organization document scoped to the Workspace
    const organization = new Organization({
      name: trimmedFirmName,
      organizationType: organizationType || 'ARCHITECTURAL_FIRM',
      contactEmail: normalizedEmail,
      phone: phone || '',
      address: {
        city: city || '',
        country: country || ''
      },
      ownerId: user._id,
      workspaceId: workspace._id,
      memberIds: [user._id],
      settings: {
        defaultDeadlineDays: 14,
        notifyAllMembers: true
      }
    });
    await organization.save();

    // 4. Link organizationId back to user
    user.organizationId = organization._id;
    await user.save();

    const token = signToken({
      userId: user._id.toString(),
      email: user.email,
      role: user.role,
      accountType: 'FIRM',
      organizationId: organization._id.toString(),
      workspaceId: workspace._id.toString()
    });

    return {
      user: user.toJSON(),
      organization: organization.toObject(),
      workspace: workspace.toObject(),
      token
    };
  }

  /**
   * Authenticate a user with email and password
   */
  async login({ email, password }) {
    const user = await User.findOne({ email }).select('+passwordHash');
    if (!user) {
      const error = new Error('Invalid email or password credentials');
      error.statusCode = 401;
      throw error;
    }

    if (user.accountStatus !== 'ACTIVE') {
      const error = new Error(`Account is currently ${user.accountStatus.toLowerCase()}`);
      error.statusCode = 403;
      throw error;
    }

    const isMatch = await user.comparePassword(password);
    if (!isMatch) {
      const error = new Error('Invalid email or password credentials');
      error.statusCode = 401;
      throw error;
    }

    user.lastLoginAt = new Date();
    user.accountType = 'FIRM';
    await user.save();

    const token = signToken({
      userId: user._id.toString(),
      email: user.email,
      role: user.role,
      accountType: 'FIRM',
      organizationId: user.organizationId ? user.organizationId.toString() : null,
      workspaceId: user.workspaceId ? user.workspaceId.toString() : null
    });

    return {
      user: user.toJSON(),
      token
    };
  }

  /**
   * Get user profile by ID
   */
  async getProfile(userId) {
    const user = await User.findById(userId);
    if (!user) {
      const error = new Error('User not found');
      error.statusCode = 404;
      throw error;
    }
    const userObj = user.toJSON();
    userObj.accountType = 'FIRM';
    if (user.workspaceId) {
      const workspace = await Workspace.findById(user.workspaceId).lean();
      if (workspace) {
        userObj.workspace = workspace;
      }
    }
    return userObj;
  }

  /**
   * Request password reset token
   */
  async forgotPassword(email) {
    const normalizedEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';
    const user = normalizedEmail ? await User.findOne({ email: normalizedEmail }) : null;
    if (!user) {
      // Return ambiguous message for security
      return { message: 'If an account exists with this email, a reset token has been generated.' };
    }

    const resetToken = crypto.randomBytes(32).toString('hex');
    user.resetPasswordToken = crypto.createHash('sha256').update(resetToken).digest('hex');
    user.resetPasswordExpires = new Date(Date.now() + 60 * 60 * 1000); // 1 hour
    await user.save();

    if (config.env === 'production') {
      await emailService.sendPasswordResetEmail({
        to: user.email,
        name: user.name,
        resetUrl: resetToken
      });
      return {
        message: 'If an account exists with this email, password reset instructions have been sent.'
      };
    }

    return {
      message: 'If an account exists with this email, a reset token has been generated.',
      resetToken // Returned only in non-production environments for local testing
    };
  }

  /**
   * Reset password using reset token
   */
  async resetPassword({ token, newPassword }) {
    if (!token || !newPassword) {
      const error = new Error('Reset token and new password are required');
      error.statusCode = 400;
      throw error;
    }

    const hashedToken = crypto.createHash('sha256').update(token).digest('hex');
    const user = await User.findOne({
      resetPasswordToken: hashedToken,
      resetPasswordExpires: { $gt: new Date() }
    });

    if (!user) {
      const error = new Error('Password reset token is invalid or has expired');
      error.statusCode = 400;
      throw error;
    }

    user.passwordHash = await User.hashPassword(newPassword);
    user.resetPasswordToken = null;
    user.resetPasswordExpires = null;
    await user.save();

    return { message: 'Password has been successfully reset. You may now sign in.' };
  }

  /**
   * Update user profile
   */
  async updateProfile(userId, updateData) {
    const allowed = ['name', 'organization', 'phone'];
    const filtered = {};
    for (const key of allowed) {
      if (updateData[key] !== undefined) filtered[key] = updateData[key];
    }

    const user = await User.findByIdAndUpdate(userId, filtered, { new: true, runValidators: true });
    if (!user) {
      const error = new Error('User not found');
      error.statusCode = 404;
      throw error;
    }
    return user.toJSON();
  }
}

module.exports = new AuthService();
