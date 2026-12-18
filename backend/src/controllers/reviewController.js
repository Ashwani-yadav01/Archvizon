const reviewService = require('../services/reviewService');
const { sendSuccess } = require('../utils/response');
const { streamFileResponse } = require('../utils/streamResponse');

class ReviewController {
  async getReviewPortal(req, res, next) {
    try {
      const data = await reviewService.getReviewPortalData(req.params.token);
      return sendSuccess(res, 200, 'Client review portal loaded successfully', data);
    } catch (error) {
      next(error);
    }
  }

  async previewDeliverable(req, res, next) {
    try {
      const fileDetails = await reviewService.getReviewDeliverableStream(
        req.params.token,
        req.params.deliverableId,
        { isPreview: true, variant: req.query.variant }
      );

      return streamFileResponse({
        res,
        next,
        filePath: fileDetails.filePath,
        stream: fileDetails.stream,
        mimeType: fileDetails.mimeType,
        disposition: 'inline',
        originalName: fileDetails.originalName,
        size: fileDetails.size,
        cacheControl: 'private, max-age=3600'
      });
    } catch (error) {
      next(error);
    }
  }

  async downloadDeliverable(req, res, next) {
    try {
      const fileDetails = await reviewService.getReviewDeliverableStream(
        req.params.token,
        req.params.deliverableId
      );

      return streamFileResponse({
        res,
        next,
        filePath: fileDetails.filePath,
        stream: fileDetails.stream,
        mimeType: fileDetails.mimeType,
        disposition: 'attachment',
        originalName: fileDetails.originalName,
        size: fileDetails.size
      });
    } catch (error) {
      next(error);
    }
  }

  async submitRevision(req, res, next) {
    try {
      const revision = await reviewService.submitRevisionViaToken(
        req.params.token,
        req.params.deliverableId,
        req.body,
        req.file || null
      );
      return sendSuccess(res, 201, 'Revision request submitted to Project Manager for review', { revision });
    } catch (error) {
      next(error);
    }
  }

  async downloadRevisionAttachment(req, res, next) {
    try {
      const fileDetails = await reviewService.getRevisionAttachmentStream(
        req.params.token,
        req.params.revisionId
      );

      return streamFileResponse({
        res,
        next,
        filePath: fileDetails.filePath,
        stream: fileDetails.stream,
        mimeType: fileDetails.mimeType,
        disposition: 'inline',
        originalName: fileDetails.originalName,
        size: fileDetails.size
      });
    } catch (error) {
      next(error);
    }
  }

  async respondToChangeOrder(req, res, next) {
    try {
      const changeOrder = await reviewService.respondToChangeOrderViaToken(
        req.params.token,
        req.params.changeOrderId,
        req.body
      );
      return sendSuccess(
        res,
        200,
        `Change Order ${changeOrder.status.toLowerCase()} successfully`,
        { changeOrder }
      );
    } catch (error) {
      next(error);
    }
  }

  async approveDeliverable(req, res, next) {
    try {
      const deliverable = await reviewService.approveDeliverableViaToken(
        req.params.token,
        req.params.deliverableId,
        req.body || {}
      );
      return sendSuccess(res, 200, 'Deliverable approved successfully', { deliverable });
    } catch (error) {
      next(error);
    }
  }

  async acceptAgreement(req, res, next) {
    try {
      const agreement = await reviewService.acceptAgreementViaToken(
        req.params.token,
        req.body || {}
      );
      return sendSuccess(res, 200, 'Project agreement accepted and locked', { agreement });
    } catch (error) {
      next(error);
    }
  }

  async streamOriginalDeliverable(req, res, next) {
    try {
      const fileDetails = await reviewService.getOriginalAssetStream(
        req.params.token,
        req.params.deliverableId
      );

      return streamFileResponse({
        res,
        next,
        filePath: fileDetails.filePath,
        stream: fileDetails.stream,
        mimeType: fileDetails.mimeType,
        disposition: 'inline',
        originalName: fileDetails.originalName,
        size: fileDetails.size,
        cacheControl: 'private, max-age=3600'
      });
    } catch (error) {
      next(error);
    }
  }
}

module.exports = new ReviewController();
