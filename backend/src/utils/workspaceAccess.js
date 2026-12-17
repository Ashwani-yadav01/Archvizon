const { ROLES } = require('../constants/roles');

/**
 * Safely extract string workspaceId from a user, request, or domain document.
 */
function getWorkspaceId(entity) {
  if (!entity) return null;
  const raw = entity.workspaceId?._id || entity.workspaceId;
  return raw ? raw.toString() : null;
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
  assertWorkspaceAccess,
  scopeFilterByWorkspace
};
