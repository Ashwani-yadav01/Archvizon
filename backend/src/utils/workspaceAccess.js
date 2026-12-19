const mongoose = require('mongoose');
const { ROLES } = require('../constants/roles');
const Organization = require('../models/Organization');
const Workspace = require('../models/Workspace');

/**
 * Safely extract string workspaceId from a user, request, or domain document.
 */
function getWorkspaceId(entity) {
  if (!entity) return null;
  const raw = entity.workspaceId?._id || entity.workspaceId;
  return raw ? raw.toString() : null;
}

/**
 * Determine whether a FIRM_OWNER user is the primary/first owner of the resource's organization or workspace.
 */
async function isFirstFirmOwner(user, resource = null) {
  if (!user || user.role !== ROLES.FIRM_OWNER) return false;
  const userId = (user._id || user.id || '').toString();
  if (!userId) return false;

  const orgId = resource
    ? (resource.organizationId?._id || resource.organizationId || null)
    : (user.organizationId?._id || user.organizationId || null);
  if (orgId && (mongoose.connection.readyState === 1 || Boolean(Organization.exists?.mock))) {
    const ownsOrg = await Organization.exists({ _id: orgId, ownerId: userId });
    if (ownsOrg) return true;
  }

  const wsId = resource
    ? (resource.workspaceId?._id || resource.workspaceId || null)
    : (user.workspaceId?._id || user.workspaceId || null);
  if (wsId && (mongoose.connection.readyState === 1 || Boolean(Workspace.exists?.mock))) {
    const ownsWs = await Workspace.exists({ _id: wsId, ownerId: userId });
    if (ownsWs) return true;
  }

  return false;
}

/**
 * Enforce multi-tenant workspace isolation between an authenticated user and a resource.
 * Preserves compatibility when neither side carries a workspaceId (e.g., isolated unit tests).
 */
function assertWorkspaceAccess(user, resource, resourceLabel = 'resource') {
  const userWs = getWorkspaceId(user);
  const resWs = getWorkspaceId(resource);

  if (userWs && (!resWs || userWs !== resWs)) {
    const error = new Error(`Access denied: This ${resourceLabel} belongs to another studio workspace`);
    error.statusCode = 403;
    throw error;
  }

  if (!userWs && resWs && user?.role !== ROLES.ADMIN) {
    const error = new Error(`Access denied: This ${resourceLabel} belongs to a restricted studio workspace`);
    error.statusCode = 403;
    throw error;
  }
}

/**
 * Append workspaceId constraint to a query filter when the user belongs to a workspace.
 */
function scopeFilterByWorkspace(user, filter = {}) {
  const userWs = getWorkspaceId(user);
  if (userWs) {
    return { ...filter, workspaceId: user.workspaceId };
  }
  return filter;
}

module.exports = {
  getWorkspaceId,
  isFirstFirmOwner,
  assertWorkspaceAccess,
  scopeFilterByWorkspace
};
