const express = require('express');
const router = express.Router();
const reviewController = require('../controllers/reviewController');
const { reviewLimiter } = require('../middleware/rateLimiter');
const upload = require('../middleware/upload');

const maybeUpload = (req, res, next) => {
  if (req.is('multipart/form-data')) {
    return upload.single('file')(req, res, next);
  }
  return next();
};

// Public-scoped, private-token-validated client review portal endpoints
router.use(reviewLimiter);
router.get('/:token', reviewController.getReviewPortal);
router.get('/:token/deliverables/:deliverableId/preview', reviewController.previewDeliverable);
router.get('/:token/deliverables/:deliverableId/original', reviewController.streamOriginalDeliverable);
router.get('/:token/deliverables/:deliverableId/download', reviewController.downloadDeliverable);
router.post('/:token/deliverables/:deliverableId/revisions', maybeUpload, reviewController.submitRevision);
router.get('/:token/revisions/:revisionId/attachment', reviewController.downloadRevisionAttachment);
router.post('/:token/deliverables/:deliverableId/approve', reviewController.approveDeliverable);
router.post('/:token/change-orders/:changeOrderId/respond', reviewController.respondToChangeOrder);
router.post('/:token/agreement/accept', reviewController.acceptAgreement);

module.exports = router;
