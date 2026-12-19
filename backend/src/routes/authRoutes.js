const express = require('express');
const router = express.Router();
const authController = require('../controllers/authController');
const { loginValidator, registerFirmValidator, resetPasswordValidator } = require('../validators/authValidator');
const { validate } = require('../middleware/validate');
const { authenticate } = require('../middleware/auth');
const { authLimiter } = require('../middleware/rateLimiter');

router.post('/register-firm', authLimiter, registerFirmValidator, validate, (req, res, next) =>
  authController.registerFirm(req, res, next)
);

router.post('/login', authLimiter, loginValidator, validate, (req, res, next) =>
  authController.login(req, res, next)
);

router.post('/logout', (req, res, next) =>
  authController.logout(req, res, next)
);

router.get('/me', authenticate, (req, res, next) =>
  authController.getCurrentUser(req, res, next)
);

router.post('/forgot-password', authLimiter, (req, res, next) =>
  authController.forgotPassword(req, res, next)
);

router.post('/reset-password', authLimiter, resetPasswordValidator, validate, (req, res, next) =>
  authController.resetPassword(req, res, next)
);

router.put('/profile', authenticate, (req, res, next) =>
  authController.updateProfile(req, res, next)
);

router.post('/verify-email', authLimiter, (req, res, next) =>
  authController.verifyEmail(req, res, next)
);

router.post('/resend-verification', authenticate, authLimiter, (req, res, next) =>
  authController.resendVerification(req, res, next)
);

router.post('/accept-client-invite', authLimiter, (req, res, next) =>
  authController.acceptClientInvite(req, res, next)
);

module.exports = router;
