const express = require('express');
const router = express.Router();
const userController = require('../controllers/userController');
const { authenticate } = require('../middleware/auth');
const { authorize, authorizeFirmLeadership } = require('../middleware/rbac');
const { ROLES } = require('../constants/roles');

router.use(authenticate);

// Admin / PM / Firm Owner listing of users (for team assignment)
router.get('/', authorizeFirmLeadership, (req, res, next) =>
  userController.listUsers(req, res, next)
);

// Get specific user
router.get('/:id', authorizeFirmLeadership, (req, res, next) =>
  userController.getUserById(req, res, next)
);

// Admin-only role update
router.patch('/:id/role', authorize(ROLES.ADMIN), (req, res, next) =>
  userController.updateUserRole(req, res, next)
);

// Admin-only status update (ACTIVE, SUSPENDED, PENDING)
router.patch('/:id/status', authorize(ROLES.ADMIN), (req, res, next) =>
  userController.updateUserStatus(req, res, next)
);

module.exports = router;
