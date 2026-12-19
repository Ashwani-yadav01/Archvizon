const crypto = require('crypto');
const mongoose = require('mongoose');
const Organization = require('../models/Organization');
const User = require('../models/User');
const Project = require('../models/Project');
const Assignment = require('../models/Assignment');
const { ROLES } = require('../constants/roles');
const notificationService = require('./notificationService');
const { assertWorkspaceAccess } = require('../utils/workspaceAccess');
const { assertWorkspacePlanQuota } = require('../utils/planQuota');

const MEMBER_SELECT = 'name email role accountStatus phone organization createdAt';

class OrganizationService {
  _assertOrgManager(user, organization, deniedMessage) {
    const userId = (user._id || user.id || '').toString();
    const orgId = (organization._id || organization.id || '').toString();
    const orgOwnerId = (organization.ownerId?._id || organization.ownerId || '').toString();
    const userOrgId = (user.organizationId?._id || user.organizationId || '').toString();
    const isFirstOwner = Boolean(
      orgOwnerId && userId && orgOwnerId === userId && user.role === ROLES.FIRM_OWNER
    );
    const isSameOrgFirmOwner = Boolean(
      orgId && userOrgId && orgId === userOrgId && user.role === ROLES.FIRM_OWNER
    );
    const isAdmin = user.role === ROLES.ADMIN;

    if (!isFirstOwner && !isSameOrgFirmOwner && !isAdmin) {
      const error = new Error(deniedMessage);
      error.statusCode = 403;
      throw error;
    }
  }

  /**
   * Create a new organization and bind the creating user as owner and first member
   */
  async createOrganization(user, data) {
    if (user.accountType === 'EXTERNAL_CLIENT' || ![ROLES.FIRM_OWNER, ROLES.ADMIN].includes(user.role)) {
      const error = new Error('Access denied: Only a Firm Owner can create a studio organization');
      error.statusCode = 403;
      throw error;
    }
    const { name, organizationType, contactEmail, phone, address, settings } = data;

    if (!name || !name.trim()) {
      const error = new Error('Organization name is required');
      error.statusCode = 400;
      throw error;
    }

    const userId = user._id || user.id;

    // Check if user already owns an organization
    const existingOrg = await Organization.findOne({ ownerId: userId });
    if (existingOrg) {
      const error = new Error('You already own an organization. You can manage your existing organization or transfer ownership.');
      error.statusCode = 409;
      throw error;
    }

    const organization = new Organization({
      name: name.trim(),
      organizationType: organizationType || 'DEVELOPER',
      contactEmail: contactEmail ? contactEmail.trim().toLowerCase() : user.email,
      phone: phone || '',
      address: address || {},
      ownerId: userId,
      workspaceId: user.workspaceId || null,
      memberIds: [userId],
      settings: settings || {}
    });

    await organization.save();

    // Link user to organization
    await User.findByIdAndUpdate(userId, { organizationId: organization._id, organization: organization.name, accountType: 'FIRM' });

    return organization.populate([
      { path: 'ownerId', select: 'name email role' },
      { path: 'memberIds', select: MEMBER_SELECT }
    ]);
  }

  /**
   * Get the current user's organization profile and team members
   */
  async getMyOrganization(user) {
    const userId = user._id || user.id;
    let organizationId = user.organizationId;

    if (!organizationId) {
      // Fallback check if user is in any organization's member list
      const org = await Organization.findOne({ memberIds: userId });
      if (org) {
        organizationId = org._id;
        await User.findByIdAndUpdate(userId, { organizationId: org._id });
      }
    }

    if (!organizationId) {
      return null;
    }

    const organization = await Organization.findById(organizationId)
      .populate('ownerId', 'name email role')
      .populate('memberIds', MEMBER_SELECT)
      .lean();

    if (!organization) return null;

    // Count organization active projects
    const projectCount = await Project.countDocuments({
      $or: [{ organizationId: organization._id }, { ownerId: { $in: organization.memberIds } }]
    });

    return {
      ...organization,
      projectCount
    };
  }

  /**
   * Update organization details (owner or admin only)
   */
  async updateOrganization(user, orgId, data) {
    if (!mongoose.Types.ObjectId.isValid(orgId)) {
      const error = new Error('Invalid organization ID format');
      error.statusCode = 400;
      throw error;
    }

    const organization = await Organization.findById(orgId);
    if (!organization) {
      const error = new Error('Organization not found');
      error.statusCode = 404;
      throw error;
    }

    assertWorkspaceAccess(user, organization, 'organization');
    this._assertOrgManager(user, organization, 'Access denied: Only the organization owner can modify details');

    if (data.name) organization.name = data.name.trim();
    if (data.organizationType) organization.organizationType = data.organizationType;
    if (data.contactEmail) organization.contactEmail = data.contactEmail.trim().toLowerCase();
    if (data.phone !== undefined) organization.phone = data.phone;
    if (data.address) organization.address = { ...organization.address, ...data.address };
    if (data.settings) organization.settings = { ...organization.settings, ...data.settings };

    await organization.save();

    return organization.populate([
      { path: 'ownerId', select: 'name email role' },
      { path: 'memberIds', select: MEMBER_SELECT }
    ]);
  }

  /**
   * Add / invite a registered user by email to the organization
   */
  async addMember(user, orgId, email) {
    if (!mongoose.Types.ObjectId.isValid(orgId)) {
      const error = new Error('Invalid organization ID format');
      error.statusCode = 400;
      throw error;
    }

    if (!email || !email.trim()) {
      const error = new Error('Member email address is required');
      error.statusCode = 400;
      throw error;
    }

    const organization = await Organization.findById(orgId);
    if (!organization) {
      const error = new Error('Organization not found');
      error.statusCode = 404;
      throw error;
    }

    assertWorkspaceAccess(user, organization, 'organization');
    this._assertOrgManager(user, organization, 'Access denied: Only the organization owner can add members');

    const targetUser = await User.findOne({ email: email.trim().toLowerCase() });
    if (!targetUser) {
      const error = new Error(`No user found with email "${email}". Please invite them to register an account first.`);
      error.statusCode = 404;
      throw error;
    }

    const orgWorkspaceId = organization.workspaceId || user.workspaceId || null;
    if (targetUser.workspaceId && orgWorkspaceId && targetUser.workspaceId.toString() !== orgWorkspaceId.toString()) {
      const error = new Error('Access denied: User belongs to another studio workspace');
      error.statusCode = 403;
      throw error;
    }

    const targetUserIdStr = targetUser._id.toString();
    const alreadyMember = organization.memberIds.some((m) => m.toString() === targetUserIdStr);
    if (alreadyMember) {
      const error = new Error(`User with email "${email}" is already a member of this organization.`);
      error.statusCode = 400;
      throw error;
    }

    if (orgWorkspaceId && (!targetUser.workspaceId || targetUser.workspaceId.toString() !== orgWorkspaceId.toString())) {
      await assertWorkspacePlanQuota(orgWorkspaceId, 'members');
    }

    organization.memberIds.push(targetUser._id);
    await organization.save();

    targetUser.organizationId = organization._id;
    targetUser.organization = organization.name;
    targetUser.accountType = 'FIRM';
    if (orgWorkspaceId) {
      targetUser.workspaceId = orgWorkspaceId;
    }
    await targetUser.save();

    // Send in-app notification to the newly added member
    await notificationService.createNotification({
      recipientId: targetUser._id,
      type: 'ORGANIZATION_INVITE',
      title: `Added to Organization: ${organization.name}`,
      message: `You are now a team member of ${organization.name}. You have shared access to organization projects.`,
      relatedProjectId: null
    });

    return organization.populate([
      { path: 'ownerId', select: 'name email role' },
      { path: 'memberIds', select: MEMBER_SELECT }
    ]);
  }

  /**
   * Remove a member or leave organization
   */
  async removeMember(user, orgId, memberUserId) {
    if (!mongoose.Types.ObjectId.isValid(orgId) || !mongoose.Types.ObjectId.isValid(memberUserId)) {
      const error = new Error('Invalid ID format');
      error.statusCode = 400;
      throw error;
    }

    const organization = await Organization.findById(orgId);
    if (!organization) {
      const error = new Error('Organization not found');
      error.statusCode = 404;
      throw error;
    }

    assertWorkspaceAccess(user, organization, 'organization');

    const userId = (user._id || user.id).toString();
    const targetUserIdStr = memberUserId.toString();
    const isSelfLeaving = userId === targetUserIdStr;

    if (!isSelfLeaving) {
      this._assertOrgManager(user, organization, 'Access denied: You cannot remove members from this organization');
    }

    if (organization.ownerId.toString() === targetUserIdStr) {
      const error = new Error('The organization owner cannot be removed. You must transfer ownership first or delete the organization.');
      error.statusCode = 400;
      throw error;
    }

    // Pull member
    organization.memberIds = organization.memberIds.filter((m) => m.toString() !== targetUserIdStr);
    await organization.save();

    // Clean up user organization/workspace/staff bindings
    const targetUser = typeof User.findById === 'function' ? await User.findById(memberUserId) : null;
    if (targetUser && typeof targetUser.save === 'function') {
      targetUser.organizationId = null;
      targetUser.organization = '';
      if (
        organization.workspaceId &&
        targetUser.workspaceId &&
        targetUser.workspaceId.toString() === organization.workspaceId.toString()
      ) {
        targetUser.workspaceId = null;
      }
      if ([ROLES.PROJECT_MANAGER, ROLES.VISUALIZATION_ARTIST].includes(targetUser.role)) {
        targetUser.role = ROLES.FIRM_OWNER;
      }
      await targetUser.save();
    } else {
      await User.findByIdAndUpdate(memberUserId, {
        organizationId: null,
        organization: '',
        ...(organization.workspaceId ? { workspaceId: null } : {})
      });
    }

    // Revoke active project assignments within this organization/workspace
    const orgProjectFilter = organization.workspaceId
      ? { $or: [{ organizationId: organization._id }, { workspaceId: organization.workspaceId }] }
      : { organizationId: organization._id };
    const projectQuery = Project.find(orgProjectFilter);
    if (projectQuery && typeof projectQuery.select === 'function') {
      const orgProjects = await projectQuery.select('_id').lean();
      if (Array.isArray(orgProjects) && orgProjects.length > 0) {
        await Assignment.deleteMany({
          assignedTo: memberUserId,
          projectId: { $in: orgProjects.map((p) => p._id) }
        });
      }
    }

    return organization.populate([
      { path: 'ownerId', select: 'name email role' },
      { path: 'memberIds', select: MEMBER_SELECT }
    ]);
  }

  _generateRandomPassword() {
    const chars = 'abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789!@#$%';
    let pwd = 'AV-';
    for (let i = 0; i < 10; i++) {
      pwd += chars.charAt(crypto.randomInt(0, chars.length));
    }
    return pwd;
  }

  _buildEmployeeEmailCandidate(name, orgName, withRandomSuffix = false) {
    const nameSlug = String(name || 'employee')
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '.')
      .replace(/^\.+|\.+$/g, '') || 'employee';
    const orgSlug = String(orgName || 'studio')
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '') || 'studio';
    const suffix = withRandomSuffix ? `.${crypto.randomInt(1000, 9999)}` : '';
    return `${nameSlug}${suffix}@${orgSlug}.archvizon.com`;
  }

  /**
   * Create/provision an employee with generated or provided email & password and an assigned role
   */
  async provisionMember(user, orgId, { name, email, password, role }) {
    if (!mongoose.Types.ObjectId.isValid(orgId)) {
      const error = new Error('Invalid organization ID format');
      error.statusCode = 400;
      throw error;
    }

    if (!name || name.trim().length < 2) {
      const error = new Error('Member name must be at least 2 characters');
      error.statusCode = 400;
      throw error;
    }

    const hasExplicitEmail = email !== undefined && email !== null && String(email).trim() !== '';
    if (hasExplicitEmail && !/^\S+@\S+\.\S+$/.test(String(email).trim())) {
      const error = new Error('A valid email address is required');
      error.statusCode = 400;
      throw error;
    }

    const hasExplicitPassword = password !== undefined && password !== null && String(password).trim() !== '';
    if (hasExplicitPassword && String(password).length < 8) {
      const error = new Error('Temporary password must be at least 8 characters long');
      error.statusCode = 400;
      throw error;
    }

    const allowedRoles = [ROLES.VISUALIZATION_ARTIST, ROLES.PROJECT_MANAGER, ROLES.FIRM_OWNER];
    if (role && !allowedRoles.includes(role)) {
      const error = new Error('Invalid role specified. Must be FIRM_OWNER, PROJECT_MANAGER, or VISUALIZATION_ARTIST.');
      error.statusCode = 400;
      throw error;
    }
    const assignedRole = role || ROLES.VISUALIZATION_ARTIST;

    const organization = await Organization.findById(orgId);
    if (!organization) {
      const error = new Error('Organization not found');
      error.statusCode = 404;
      throw error;
    }

    assertWorkspaceAccess(user, organization, 'organization');
    this._assertOrgManager(user, organization, 'Access denied: Only the organization owner can provision team members');

    const orgWorkspaceId = organization.workspaceId || user.workspaceId || null;
    let normalizedEmail = hasExplicitEmail ? String(email).trim().toLowerCase() : null;
    if (!normalizedEmail) {
      let candidate = this._buildEmployeeEmailCandidate(name, organization.name, false);
      const taken = await User.findOne({ email: candidate });
      if (taken) {
        candidate = this._buildEmployeeEmailCandidate(name, organization.name, true);
      }
      normalizedEmail = candidate;
    }

    const resolvedPassword = hasExplicitPassword ? String(password) : this._generateRandomPassword();
    const existingUser = await User.findOne({ email: normalizedEmail });
    if (existingUser) {
      if (existingUser.workspaceId && orgWorkspaceId && existingUser.workspaceId.toString() !== orgWorkspaceId.toString()) {
        const error = new Error('Access denied: User belongs to another studio workspace');
        error.statusCode = 403;
        throw error;
      }

      if (existingUser.role === ROLES.ADMIN) {
        const error = new Error('Cannot overwrite the role of a platform administrator');
        error.statusCode = 403;
        throw error;
      }

      if (organization.ownerId.toString() === existingUser._id.toString()) {
        const error = new Error('Cannot overwrite the role of the organization owner');
        error.statusCode = 400;
        throw error;
      }

      const alreadyInOrg = organization.memberIds.some((m) => m.toString() === existingUser._id.toString());
      if (alreadyInOrg) {
        const error = new Error(`User with email "${normalizedEmail}" is already a member of this firm.`);
        error.statusCode = 400;
        throw error;
      }

      existingUser.organizationId = organization._id;
      existingUser.organization = organization.name;
      existingUser.accountType = 'FIRM';
      existingUser.role = assignedRole;
      if (orgWorkspaceId) {
        existingUser.workspaceId = orgWorkspaceId;
      }
      await existingUser.save();

      organization.memberIds.push(existingUser._id);
      await organization.save();

      await notificationService.createNotification({
        recipientId: existingUser._id,
        type: 'ORGANIZATION_INVITE',
        title: `Added to ${organization.name}`,
        message: `You have been added to ${organization.name} as a ${assignedRole.replace(/_/g, ' ')}.`,
        relatedProjectId: null
      });

      const updated = await Organization.findById(orgId).populate([
        { path: 'ownerId', select: 'name email role' },
        { path: 'memberIds', select: MEMBER_SELECT }
      ]);

      return {
        organization: updated,
        member: {
          id: existingUser._id,
          name: existingUser.name,
          email: existingUser.email,
          role: existingUser.role
        }
      };
    }

    // Hash password and create brand new member
    await assertWorkspacePlanQuota(orgWorkspaceId, 'members');
    const passwordHash = await User.hashPassword(resolvedPassword);
    const newMember = await User.create({
      name: name.trim(),
      email: normalizedEmail,
      passwordHash,
      role: assignedRole,
      organizationId: organization._id,
      organization: organization.name,
      workspaceId: orgWorkspaceId,
      accountType: 'FIRM',
      accountStatus: 'ACTIVE'
    });

    organization.memberIds.push(newMember._id);
    await organization.save();

    await notificationService.createNotification({
      recipientId: newMember._id,
      type: 'ORGANIZATION_INVITE',
      title: `Welcome to ${organization.name}`,
      message: `You have been added to ${organization.name} as a ${assignedRole.replace(/_/g, ' ')}. You can now access your studio dashboard.`,
      relatedProjectId: null
    });

    const updated = await Organization.findById(orgId).populate([
      { path: 'ownerId', select: 'name email role' },
      { path: 'memberIds', select: MEMBER_SELECT }
    ]);

    return {
      organization: updated,
      member: {
        id: newMember._id,
        name: newMember.name,
        email: newMember.email,
        role: newMember.role,
        temporaryPassword: resolvedPassword
      }
    };
  }

  /**
   * Update the organizational role of a team member
   */
  async updateMemberRole(user, orgId, memberUserId, newRole) {
    if (!mongoose.Types.ObjectId.isValid(orgId) || !mongoose.Types.ObjectId.isValid(memberUserId)) {
      const error = new Error('Invalid ID format');
      error.statusCode = 400;
      throw error;
    }

    const organization = await Organization.findById(orgId);
    if (!organization) {
      const error = new Error('Organization not found');
      error.statusCode = 404;
      throw error;
    }

    assertWorkspaceAccess(user, organization, 'organization');
    this._assertOrgManager(user, organization, 'Access denied: Only the organization owner can change member roles');

    const allowedRoles = [ROLES.VISUALIZATION_ARTIST, ROLES.PROJECT_MANAGER, ROLES.FIRM_OWNER];
    if (!allowedRoles.includes(newRole)) {
      const error = new Error('Invalid role specified. Must be FIRM_OWNER, PROJECT_MANAGER, or VISUALIZATION_ARTIST.');
      error.statusCode = 400;
      throw error;
    }

    const targetUserIdStr = memberUserId.toString();
    const isMember = organization.memberIds.some((m) => m.toString() === targetUserIdStr);
    if (!isMember) {
      const error = new Error('User is not a member of this organization');
      error.statusCode = 404;
      throw error;
    }

    if (organization.ownerId && organization.ownerId.toString() === targetUserIdStr) {
      const error = new Error('Cannot change the role of the organization owner');
      error.statusCode = 400;
      throw error;
    }

    await User.findByIdAndUpdate(memberUserId, { role: newRole });

    return Organization.findById(orgId).populate([
      { path: 'ownerId', select: 'name email role' },
      { path: 'memberIds', select: MEMBER_SELECT }
    ]);
  }

  /**
   * Modify an organization member's details (name, phone, role, accountStatus)
   */
  async updateMember(user, orgId, memberUserId, data = {}) {
    if (!mongoose.Types.ObjectId.isValid(orgId) || !mongoose.Types.ObjectId.isValid(memberUserId)) {
      const error = new Error('Invalid ID format');
      error.statusCode = 400;
      throw error;
    }

    const organization = await Organization.findById(orgId);
    if (!organization) {
      const error = new Error('Organization not found');
      error.statusCode = 404;
      throw error;
    }

    assertWorkspaceAccess(user, organization, 'organization');
    this._assertOrgManager(user, organization, 'Access denied: Only the organization owner can modify members');

    const targetUserIdStr = memberUserId.toString();
    const isMember = organization.memberIds.some((m) => m.toString() === targetUserIdStr);
    if (!isMember) {
      const error = new Error('User is not a member of this organization');
      error.statusCode = 404;
      throw error;
    }

    const targetUser = await User.findById(memberUserId);
    if (!targetUser) {
      const error = new Error('Member account not found');
      error.statusCode = 404;
      throw error;
    }

    if (targetUser.role === ROLES.ADMIN && user.role !== ROLES.ADMIN) {
      const error = new Error('Cannot modify a platform administrator account');
      error.statusCode = 403;
      throw error;
    }

    const isTargetOrgOwner = organization.ownerId && organization.ownerId.toString() === targetUserIdStr;

    if (data.name !== undefined) {
      const trimmedName = String(data.name).trim();
      if (trimmedName.length < 2) {
        const error = new Error('Member name must be at least 2 characters');
        error.statusCode = 400;
        throw error;
      }
      targetUser.name = trimmedName;
    }

    if (data.phone !== undefined) {
      targetUser.phone = String(data.phone || '').trim();
    }

    if (data.role !== undefined && data.role !== targetUser.role) {
      if (isTargetOrgOwner) {
        const error = new Error('Cannot change the role of the organization owner');
        error.statusCode = 400;
        throw error;
      }
      const allowedRoles = [ROLES.VISUALIZATION_ARTIST, ROLES.PROJECT_MANAGER, ROLES.FIRM_OWNER];
      if (!allowedRoles.includes(data.role)) {
        const error = new Error('Invalid role specified. Must be FIRM_OWNER, PROJECT_MANAGER, or VISUALIZATION_ARTIST.');
        error.statusCode = 400;
        throw error;
      }
      targetUser.role = data.role;
    }

    if (data.accountStatus !== undefined && data.accountStatus !== targetUser.accountStatus) {
      if (isTargetOrgOwner) {
        const error = new Error('Cannot suspend the organization owner');
        error.statusCode = 400;
        throw error;
      }
      if (!['ACTIVE', 'SUSPENDED'].includes(data.accountStatus)) {
        const error = new Error('Invalid account status. Must be ACTIVE or SUSPENDED');
        error.statusCode = 400;
        throw error;
      }
      targetUser.accountStatus = data.accountStatus;
    }

    await targetUser.save();

    return Organization.findById(orgId).populate([
      { path: 'ownerId', select: 'name email role' },
      { path: 'memberIds', select: MEMBER_SELECT }
    ]);
  }
}

module.exports = new OrganizationService();
