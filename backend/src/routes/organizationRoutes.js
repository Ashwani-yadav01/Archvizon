const express = require('express');
const router = express.Router();
const organizationController = require('../controllers/organizationController');
const { authenticate } = require('../middleware/auth');
const { authorize } = require('../middleware/rbac');
const { ROLES } = require('../constants/roles');

router.use(authenticate);

router.post('/', authorize(ROLES.FIRM_OWNER, ROLES.ADMIN), organizationController.createOrganization);
router.get('/me', organizationController.getMyOrganization);
router.put('/:id', authorize(ROLES.FIRM_OWNER, ROLES.ADMIN), organizationController.updateOrganization);
router.post('/:id/members', authorize(ROLES.FIRM_OWNER, ROLES.ADMIN), organizationController.addMember);
router.post('/:id/members/provision', authorize(ROLES.FIRM_OWNER, ROLES.ADMIN), organizationController.provisionMember);
router.patch('/:id/members/:userId/role', authorize(ROLES.FIRM_OWNER, ROLES.ADMIN), organizationController.updateMemberRole);
router.patch('/:id/members/:userId', authorize(ROLES.FIRM_OWNER, ROLES.ADMIN), organizationController.updateMember);
router.delete('/:id/members/:userId', authorize(ROLES.FIRM_OWNER, ROLES.ADMIN), organizationController.removeMember);

module.exports = router;
