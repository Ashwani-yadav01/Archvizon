const express = require('express');
const router = express.Router();
const reviewController = require('../controllers/reviewController');
const reviewService = require('../services/reviewService');
const { reviewLimiter } = require('../middleware/rateLimiter');
const upload = require('../middleware/upload');
const { validate } = require('../middleware/validate');
const {
  validateSubmitRevision,
  validateApproveDeliverable,
  validateRespondToChangeOrder,
  validateAcceptAgreement
} = require('../validators/reviewValidator');

const maybeUpload = async (req, res, next) => {
  if (req.is('multipart/form-data')) {
    try {
      const project = await reviewService._getAuthorizedProjectByToken(req.params.token);
      req.resolvedProjectId = project._id.toString();
    } catch (err) {
      return next(err);
    }
    return upload.single('file')(req, res, next);
  }
  return next();
};

// Public-scoped, private-token-validated client review portal endpoints
router.use(reviewLimiter);
router.get('/:token', reviewController.getReviewPortal);
router.get('/:token/events', reviewController.streamReviewEvents);
router.get('/:token/invoice', reviewController.downloadInvoice);
router.get('/:token/deliverables/:deliverableId/preview', reviewController.previewDeliverable);
router.get('/:token/deliverables/:deliverableId/original', reviewController.streamOriginalDeliverable);
router.get('/:token/deliverables/:deliverableId/download', reviewController.downloadDeliverable);
router.post(
  '/:token/deliverables/:deliverableId/revisions',
  maybeUpload,
  validateSubmitRevision,
  validate,
  reviewController.submitRevision
);
router.get('/:token/revisions/:revisionId/attachment', reviewController.downloadRevisionAttachment);
router.post(
  '/:token/deliverables/:deliverableId/approve',
  validateApproveDeliverable,
  validate,
  reviewController.approveDeliverable
);
router.post(
  '/:token/change-orders/:changeOrderId/respond',
  validateRespondToChangeOrder,
  validate,
  reviewController.respondToChangeOrder
);
router.post(
  '/:token/agreement/accept',
  validateAcceptAgreement,
  validate,
  reviewController.acceptAgreement
);

module.exports = router;
