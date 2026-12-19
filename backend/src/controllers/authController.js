const authService = require('../services/authService');
const config = require('../config/env');
const { sendSuccess } = require('../utils/response');

const AUTH_COOKIE_NAME = 'archvizon_token';

function getAuthCookieOptions() {
  const isProd = config.env === 'production';
  return {
    httpOnly: true,
    secure: isProd,
    sameSite: isProd ? 'none' : 'lax',
    path: '/',
    maxAge: 7 * 24 * 60 * 60 * 1000
  };
}

function setAuthCookie(res, token) {
  if (!token || typeof res.cookie !== 'function') return;
  res.cookie(AUTH_COOKIE_NAME, token, getAuthCookieOptions());
}

function clearAuthCookie(res) {
  if (typeof res.clearCookie !== 'function') return;
  const { maxAge, ...clearOpts } = getAuthCookieOptions();
  res.clearCookie(AUTH_COOKIE_NAME, clearOpts);
}

class AuthController {
  async registerFirm(req, res, next) {
    try {
      const { firmName, organizationType, name, email, password, phone, city, country, accountRole } = req.body;
      const result = await authService.registerFirm({
        firmName,
        organizationType,
        name,
        email,
        password,
        phone,
        city,
        country,
        accountRole
      });

      setAuthCookie(res, result.token);
      return sendSuccess(res, 201, 'Firm and administrative owner registered successfully', result);
    } catch (error) {
      next(error);
    }
  }

  async login(req, res, next) {
    try {
      const { email, password } = req.body;
      const result = await authService.login({ email, password });

      setAuthCookie(res, result.token);
      return sendSuccess(res, 200, 'Login successful', result);
    } catch (error) {
      next(error);
    }
  }

  async logout(req, res, next) {
    try {
      clearAuthCookie(res);
      return sendSuccess(res, 200, 'Logged out successfully');
    } catch (error) {
      next(error);
    }
  }

  async getCurrentUser(req, res, next) {
    try {
      const user = await authService.getProfile(req.user._id);
      return sendSuccess(res, 200, 'User profile retrieved successfully', { user });
    } catch (error) {
      next(error);
    }
  }

  async forgotPassword(req, res, next) {
    try {
      const { email } = req.body;
      const result = await authService.forgotPassword(email);
      return sendSuccess(res, 200, result.message, result);
    } catch (error) {
      next(error);
    }
  }

  async resetPassword(req, res, next) {
    try {
      const { token, newPassword } = req.body;
      const result = await authService.resetPassword({ token, newPassword });
      return sendSuccess(res, 200, result.message);
    } catch (error) {
      next(error);
    }
  }

  async updateProfile(req, res, next) {
    try {
      const user = await authService.updateProfile(req.user._id, req.body);
      return sendSuccess(res, 200, 'Profile updated successfully', { user });
    } catch (error) {
      next(error);
    }
  }

  async verifyEmail(req, res, next) {
    try {
      const token = req.body?.token || req.query?.token;
      const result = await authService.verifyEmail(token);
      return sendSuccess(res, 200, result.message, { user: result.user });
    } catch (error) {
      next(error);
    }
  }

  async resendVerification(req, res, next) {
    try {
      const result = await authService.resendVerificationEmail(req.user._id);
      return sendSuccess(res, 200, result.message, result);
    } catch (error) {
      next(error);
    }
  }

  async acceptClientInvite(req, res, next) {
    try {
      const { token, name, password } = req.body;
      const result = await authService.acceptClientInvite({ token, name, password });
      setAuthCookie(res, result.token);
      return sendSuccess(res, 200, 'Client invitation accepted successfully', result);
    } catch (error) {
      next(error);
    }
  }
}

module.exports = new AuthController();
