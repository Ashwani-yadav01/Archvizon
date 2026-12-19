const reviewService = require('../services/reviewService');
const realtimeService = require('../services/realtimeService');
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

      if (fileDetails.presignedUrl) {
        if (req.query.format === 'json') {
          return sendSuccess(res, 200, 'Presigned preview URL generated', {
            url: fileDetails.presignedUrl,
            originalName: fileDetails.originalName
          });
        }
        return res.redirect(302, fileDetails.presignedUrl);
      }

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

      if (fileDetails.presignedUrl) {
        if (req.query.format === 'json') {
          return sendSuccess(res, 200, 'Presigned download URL generated', {
            url: fileDetails.presignedUrl,
            originalName: fileDetails.originalName
          });
        }
        return res.redirect(302, fileDetails.presignedUrl);
      }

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

      if (fileDetails.presignedUrl) {
        if (req.query.format === 'json') {
          return sendSuccess(res, 200, 'Presigned attachment URL generated', {
            url: fileDetails.presignedUrl,
            originalName: fileDetails.originalName
          });
        }
        return res.redirect(302, fileDetails.presignedUrl);
      }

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

      if (fileDetails.presignedUrl) {
        if (req.query.format === 'json') {
          return sendSuccess(res, 200, 'Presigned original URL generated', {
            url: fileDetails.presignedUrl,
            originalName: fileDetails.originalName
          });
        }
        return res.redirect(302, fileDetails.presignedUrl);
      }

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

  async streamReviewEvents(req, res, next) {
    try {
      const project = await reviewService._getAuthorizedProjectByToken(req.params.token);

      res.setHeader('Content-Type', 'text/event-stream');
      res.setHeader('Cache-Control', 'no-cache, no-transform');
      res.setHeader('Connection', 'keep-alive');
      res.setHeader('X-Accel-Buffering', 'no');
      if (typeof res.flushHeaders === 'function') {
        res.flushHeaders();
      }
      res.write(': connected\n\n');

      const sendEvent = (payload) => {
        try {
          res.write(`event: ${payload.event}\n`);
          res.write(`data: ${JSON.stringify(payload)}\n\n`);
        } catch {
          // Connection closed
        }
      };

      const unsub = realtimeService.subscribeProject(project._id.toString(), sendEvent);
      const heartbeat = setInterval(() => {
        try {
          res.write(': ping\n\n');
        } catch {
          // Connection closed
        }
      }, 25000);
      if (heartbeat.unref) heartbeat.unref();

      req.on('close', () => {
        clearInterval(heartbeat);
        unsub();
      });
    } catch (error) {
      next(error);
    }
  }

  async downloadInvoice(req, res, next) {
    try {
      const { buffer, filename } = await reviewService.getReviewInvoicePdf(req.params.token);
      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
      res.setHeader('Content-Length', buffer.length);
      return res.send(buffer);
    } catch (error) {
      next(error);
    }
  }
}

module.exports = new ReviewController();
