const express = require('express');
const router = express.Router();
const config = require('../config/env');
const projectController = require('../controllers/projectController');
const sceneController = require('../controllers/sceneController');
const serviceRequestController = require('../controllers/serviceRequestController');
const assetController = require('../controllers/assetController');
const assignmentController = require('../controllers/assignmentController');
const deliverableController = require('../controllers/deliverableController');
const revisionController = require('../controllers/revisionController');
const changeOrderController = require('../controllers/changeOrderController');
const commentController = require('../controllers/commentController');
const { authenticate } = require('../middleware/auth');
const { authorize, authorizeFirmLeadership } = require('../middleware/rbac');
const { ROLES } = require('../constants/roles');
const { validate } = require('../middleware/validate');
const {
  validateCreateProject,
  validateUpdateProject,
  validateServiceRequest
} = require('../validators/projectValidator');
const upload = require('../middleware/upload');

// Apply authentication to all project routes
router.use(authenticate);

// --- Core Project Routes ---
router
  .route('/')
  .get(projectController.getProjects)
  .post(authorize(ROLES.FIRM_OWNER, ROLES.ADMIN), validateCreateProject, validate, projectController.createProject);

router
  .route('/:id')
  .get(projectController.getProjectById)
  .put(validateUpdateProject, validate, projectController.updateProject)
  .delete(projectController.deleteProject);

// Submit project workflow
router.post('/:id/submit', projectController.submitProject);
router.post('/:id/duplicate', projectController.duplicateProject);
router.patch('/:id/thumbnail', projectController.updateThumbnail);
router.post('/:id/agreement/lock', projectController.lockAgreement);
router.post('/:id/client-invites', authorizeFirmLeadership, projectController.inviteClient);
router.get('/:id/invoice', projectController.downloadInvoice);

// Private client review link management
router
  .route('/:id/review-link')
  .post(projectController.generateReviewLink)
  .delete(projectController.revokeReviewLink);
router.post('/:id/review-link/send', projectController.sendReviewLinkEmail);

// 3D Scene Route (legacy de-scoped module gated behind ENABLE_LEGACY_STUDIO)
if (config.enableLegacyStudio) {
  router.get('/:projectId/scene', sceneController.getSceneByProject);
}

// Status transition & clarification workflow
router.patch('/:id/status', projectController.updateProjectStatus);
router.post('/:id/clarification/respond', projectController.respondToClarification);

// --- Nested Team Assignments Routes ---
router
  .route('/:projectId/assignments')
  .get(assignmentController.getProjectAssignments)
  .post(authorizeFirmLeadership, assignmentController.assignTeamMember);

router.delete(
  '/:projectId/assignments/:assignmentId',
  authorizeFirmLeadership,
  assignmentController.removeAssignment
);

// --- Nested Service Requests Routes ---
router
  .route('/:projectId/service-requests')
  .get(serviceRequestController.getServiceRequests)
  .post(validateServiceRequest, validate, serviceRequestController.addServiceRequest);

router
  .route('/:projectId/service-requests/:serviceId')
  .put(serviceRequestController.updateServiceRequest)
  .delete(serviceRequestController.deleteServiceRequest);

// --- Nested Project Assets Routes ---
router.post('/:projectId/assets/presign', assetController.presignAssetUpload);
router.post('/:projectId/assets/confirm', assetController.confirmAssetUpload);
router
  .route('/:projectId/assets')
  .get(assetController.getProjectAssets)
  .post(upload.single('file'), assetController.uploadAsset);

router.delete('/:projectId/assets/:assetId', assetController.deleteAsset);

// --- Nested Project Deliverables Routes (Phase 4) ---
router.post('/:projectId/deliverables/presign', deliverableController.presignDeliverableUpload);
router.post('/:projectId/deliverables/confirm', deliverableController.confirmDeliverableUpload);
router
  .route('/:projectId/deliverables')
  .get(deliverableController.getProjectDeliverables)
  .post(upload.single('file'), deliverableController.uploadDeliverable);

// --- Review, Revisions & Comments (Phase 5) ---
router.get('/:projectId/revisions', revisionController.getProjectRevisions);
router
  .route('/:projectId/change-orders')
  .get(changeOrderController.getProjectChangeOrders)
  .post(changeOrderController.createChangeOrder);
router.post(
  '/:projectId/complete',
  authorizeFirmLeadership,
  revisionController.completeProject
);

router
  .route('/:projectId/comments')
  .get(commentController.getProjectComments)
  .post(commentController.addComment);

router.delete('/:projectId/comments/:commentId', commentController.deleteComment);

module.exports = router;
