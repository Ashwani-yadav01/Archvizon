const mongoose = require('mongoose');
const { verifyToken } = require('../utils/token');
const { sendError } = require('../utils/response');
const User = require('../models/User');
const Workspace = require('../models/Workspace');

const AUTH_COOKIE_NAME = 'archvizon_token';

function parseCookies(cookieHeader) {
  const cookies = {};
  if (!cookieHeader || typeof cookieHeader !== 'string') return cookies;
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    if (!key) continue;
    try {
      cookies[key] = decodeURIComponent(val);
    } catch {
      cookies[key] = val;
    }
  }
  return cookies;
}

const authenticate = async (req, res, next) => {
  try {
    let token = null;
    const authHeader = req.headers.authorization;

    if (authHeader && authHeader.startsWith('Bearer ')) {
      token = authHeader.split(' ')[1];
    } else if (req.cookies && req.cookies[AUTH_COOKIE_NAME]) {
      token = req.cookies[AUTH_COOKIE_NAME];
    } else if (req.headers && req.headers.cookie) {
      const parsed = parseCookies(req.headers.cookie);
      if (parsed[AUTH_COOKIE_NAME]) {
        token = parsed[AUTH_COOKIE_NAME];
      }
    }

    if (!token) {
      return sendError(res, 401, 'Authentication token missing or invalid format');
    }

    const decoded = verifyToken(token);

    if (!decoded || !decoded.userId) {
      return sendError(res, 401, 'Invalid or expired authentication token');
    }

    const user = await User.findById(decoded.userId);
    if (!user) {
      return sendError(res, 401, 'User account associated with this token no longer exists');
    }

    if (user.accountStatus !== 'ACTIVE') {
      return sendError(res, 403, `Account is ${user.accountStatus.toLowerCase()}. Please contact support.`);
    }

    const resolvedWorkspaceId = user.workspaceId || decoded.workspaceId || null;
    if (resolvedWorkspaceId && mongoose.connection.readyState === 1) {
      const workspace = await Workspace.findById(resolvedWorkspaceId).select('status').lean();
      if (workspace && workspace.status === 'SUSPENDED') {
        return sendError(res, 403, 'Studio workspace is currently suspended. Please contact support.');
      }
    }

    if (!user.workspaceId && resolvedWorkspaceId) {
      user.workspaceId = resolvedWorkspaceId;
    }

    // Attach user and workspace context to request object
    req.user = user;
    req.workspaceId = resolvedWorkspaceId ? resolvedWorkspaceId.toString() : null;
    next();
  } catch (error) {
    return sendError(res, 500, 'Authentication error', error.message);
  }
};

module.exports = {
  authenticate
};
