const User = require('../models/User');
const Organization = require('../models/Organization');
const { ALL_ROLES } = require('../constants/roles');
const { escapeRegex } = require('../utils/regex');
const { assertWorkspaceAccess } = require('../utils/workspaceAccess');

class UserService {
  async listUsers({ page = 1, limit = 20, role, search, organizationId, workspaceId } = {}) {
    const query = {};
    if (role) {
      query.role = role;
    }
    if (workspaceId) {
      query.workspaceId = workspaceId;
    }
    if (organizationId) {
      query.organizationId = organizationId;
    }
    if (search && search.trim()) {
      const escaped = escapeRegex(search.trim());
      const regex = new RegExp(escaped, 'i');
      query.$or = [
        { name: regex },
        { email: regex },
        { organization: regex }
      ];
    }

    const skip = (page - 1) * limit;
    const [users, total] = await Promise.all([
      User.find(query).sort({ createdAt: -1 }).skip(skip).limit(limit),
      User.countDocuments(query)
    ]);

    return {
      users,
      pagination: {
        page: parseInt(page, 10),
        limit: parseInt(limit, 10),
        total,
        totalPages: Math.ceil(total / limit)
      }
    };
  }

  async getUserById(id, actor = null) {
    const user = await User.findById(id);
    if (!user) {
      const error = new Error('User not found');
      error.statusCode = 404;
      throw error;
    }
    if (actor) {
      assertWorkspaceAccess(actor, user, 'user');
    }
    return user;
  }

  async updateUserRole(id, newRole, actor = null) {
    if (!ALL_ROLES.includes(newRole)) {
      const error = new Error('Invalid user role specified');
      error.statusCode = 400;
      throw error;
    }

    if (actor) {
      const actorId = (actor._id || actor.id || '').toString();
      if (actorId && actorId === id.toString()) {
        const error = new Error('You cannot change your own account role');
        error.statusCode = 400;
        throw error;
      }
      const target = await User.findById(id);
      if (!target) {
        const error = new Error('User not found');
        error.statusCode = 404;
        throw error;
      }
      assertWorkspaceAccess(actor, target, 'user');
    }

    const ownsOrg = await Organization.exists({ ownerId: id });
    if (ownsOrg) {
      const error = new Error('Cannot change the role of an organization owner. Transfer ownership first.');
      error.statusCode = 400;
      throw error;
    }

    const user = await User.findByIdAndUpdate(
      id,
      { role: newRole },
      { new: true, runValidators: true }
    );
    if (!user) {
      const error = new Error('User not found');
      error.statusCode = 404;
      throw error;
    }
    return user;
  }

  async updateUserStatus(id, newStatus, actor = null) {
    const validStatuses = ['ACTIVE', 'SUSPENDED', 'PENDING'];
    if (!validStatuses.includes(newStatus)) {
      const error = new Error('Invalid account status. Must be ACTIVE, SUSPENDED, or PENDING');
      error.statusCode = 400;
      throw error;
    }

    if (actor) {
      const target = await User.findById(id);
      if (!target) {
        const error = new Error('User not found');
        error.statusCode = 404;
        throw error;
      }
      assertWorkspaceAccess(actor, target, 'user');
    }

    const user = await User.findByIdAndUpdate(
      id,
      { accountStatus: newStatus },
      { new: true, runValidators: true }
    );
    if (!user) {
      const error = new Error('User not found');
      error.statusCode = 404;
      throw error;
    }
    return user;
  }
}

module.exports = new UserService();
