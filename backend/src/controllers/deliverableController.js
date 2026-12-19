const deliverableService = require('../services/deliverableService');
const { sendSuccess } = require('../utils/response');
const { streamFileResponse } = require('../utils/streamResponse');

class DeliverableController {
  async getProjectDeliverables(req, res, next) {
    try {
      const deliverables = await deliverableService.getProjectDeliverables(
        req.user,
        req.params.projectId,
        req.query
      );
      return sendSuccess(res, 200, 'Project deliverables retrieved successfully', { deliverables });
    } catch (error) {
      next(error);
    }
  }

  async getDeliverableById(req, res, next) {
    try {
      const result = await deliverableService.getDeliverableById(req.user, req.params.id);
      return sendSuccess(res, 200, 'Deliverable details retrieved successfully', result);
    } catch (error) {
      next(error);
    }
  }

  async presignDeliverableUpload(req, res, next) {
    try {
      const result = await deliverableService.presignDeliverableUpload(req.user, req.params.projectId, req.body || {});
      return sendSuccess(res, 200, 'Deliverable upload URL generated', result);
    } catch (error) {
      next(error);
    }
  }

  async confirmDeliverableUpload(req, res, next) {
    try {
      const deliverable = await deliverableService.confirmDeliverableUpload(req.user, req.params.projectId, req.body || {});
      return sendSuccess(res, 201, 'Deliverable uploaded successfully', { deliverable });
    } catch (error) {
      next(error);
    }
  }

  async presignVersionUpload(req, res, next) {
    try {
      const result = await deliverableService.presignVersionUpload(req.user, req.params.id, req.body || {});
      return sendSuccess(res, 200, 'Deliverable version upload URL generated', result);
    } catch (error) {
      next(error);
    }
  }

  async confirmVersionUpload(req, res, next) {
    try {
      const deliverable = await deliverableService.confirmVersionUpload(req.user, req.params.id, req.body || {});
      return sendSuccess(res, 201, 'New deliverable version uploaded successfully', { deliverable });
    } catch (error) {
      next(error);
    }
  }

  async uploadDeliverable(req, res, next) {
    try {
      const deliverable = await deliverableService.uploadDeliverable(
        req.user,
        req.params.projectId,
        req.file,
        req.body
      );
      return sendSuccess(res, 201, 'Deliverable uploaded successfully', { deliverable });
    } catch (error) {
      next(error);
    }
  }

  async uploadNewVersion(req, res, next) {
    try {
      const deliverable = await deliverableService.uploadNewVersion(
        req.user,
        req.params.id,
        req.file,
        req.body
      );
      return sendSuccess(res, 201, 'New deliverable version uploaded successfully', { deliverable });
    } catch (error) {
      next(error);
    }
  }

  async updateDeliverableStatus(req, res, next) {
    try {
      const deliverable = await deliverableService.updateDeliverableStatus(
        req.user,
        req.params.id,
        req.body
      );
      return sendSuccess(res, 200, 'Deliverable status updated successfully', { deliverable });
    } catch (error) {
      next(error);
    }
  }

  async downloadDeliverable(req, res, next) {
    try {
      const fileDetails = await deliverableService.getDeliverableStreamDetails(
        req.user,
        req.params.id,
        false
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

  async previewDeliverable(req, res, next) {
    try {
      const fileDetails = await deliverableService.getDeliverableStreamDetails(
        req.user,
        req.params.id,
        true,
        { variant: req.query.variant }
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
}

module.exports = new DeliverableController();
