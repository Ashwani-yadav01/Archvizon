const projectService = require('../services/projectService');
const { sendSuccess } = require('../utils/response');

class ProjectController {
  async createProject(req, res, next) {
    try {
      const result = await projectService.createProject(req.user, req.body);
      return sendSuccess(res, 201, 'Project created successfully', result);
    } catch (error) {
      next(error);
    }
  }

  async getProjects(req, res, next) {
    try {
      const result = await projectService.getProjects(req.user, req.query);
      return sendSuccess(res, 200, 'Projects retrieved successfully', result);
    } catch (error) {
      next(error);
    }
  }

  async getProjectById(req, res, next) {
    try {
      const result = await projectService.getProjectById(req.user, req.params.id);
      return sendSuccess(res, 200, 'Project details retrieved successfully', result);
    } catch (error) {
      next(error);
    }
  }

  async updateProject(req, res, next) {
    try {
      const project = await projectService.updateProject(req.user, req.params.id, req.body);
      return sendSuccess(res, 200, 'Project updated successfully', project);
    } catch (error) {
      next(error);
    }
  }

  async submitProject(req, res, next) {
    try {
      const project = await projectService.submitProject(req.user, req.params.id);
      return sendSuccess(res, 200, 'Project submitted for production review successfully', project);
    } catch (error) {
      next(error);
    }
  }

  async deleteProject(req, res, next) {
    try {
      await projectService.deleteProject(req.user, req.params.id);
      return sendSuccess(res, 200, 'Project deleted successfully');
    } catch (error) {
      next(error);
    }
  }

  async updateProjectStatus(req, res, next) {
    try {
      const project = await projectService.updateProjectStatus(req.user, req.params.id, req.body);
      return sendSuccess(res, 200, 'Project status updated successfully', { project });
    } catch (error) {
      next(error);
    }
  }

  async respondToClarification(req, res, next) {
    try {
      const project = await projectService.respondToClarification(req.user, req.params.id, req.body);
      return sendSuccess(res, 200, 'Clarification submitted successfully', { project });
    } catch (error) {
      next(error);
    }
  }

  async duplicateProject(req, res, next) {
    try {
      const result = await projectService.duplicateProject(req.user, req.params.id);
      return sendSuccess(res, 201, 'Project duplicated successfully', result);
    } catch (error) {
      next(error);
    }
  }

  async updateThumbnail(req, res, next) {
    try {
      const { thumbnailUrl } = req.body;
      const project = await projectService.updateThumbnail(req.user, req.params.id, thumbnailUrl);
      return sendSuccess(res, 200, 'Project thumbnail updated', { project });
    } catch (error) {
      next(error);
    }
  }

  async generateReviewLink(req, res, next) {
    try {
      const reviewLink = await projectService.generateReviewLink(req.user, req.params.id);
      return sendSuccess(res, 200, 'Client review link generated successfully', { reviewLink });
    } catch (error) {
      next(error);
    }
  }

  async revokeReviewLink(req, res, next) {
    try {
      const reviewLink = await projectService.revokeReviewLink(req.user, req.params.id);
      return sendSuccess(res, 200, 'Client review link revoked successfully', { reviewLink });
    } catch (error) {
      next(error);
    }
  }

  async sendReviewLinkEmail(req, res, next) {
    try {
      const result = await projectService.sendReviewLinkEmail(req.user, req.params.id, req.body);
      return sendSuccess(res, 200, 'Client review link dispatched', result);
    } catch (error) {
      next(error);
    }
  }

  async lockAgreement(req, res, next) {
    try {
      const project = await projectService.lockAgreement(req.user, req.params.id);
      return sendSuccess(res, 200, 'Project agreement locked successfully', { project });
    } catch (error) {
      next(error);
    }
  }

  async inviteClient(req, res, next) {
    try {
      const result = await projectService.inviteExternalClient(req.user, req.params.id, req.body);
      return sendSuccess(res, 201, 'External client invitation sent', result);
    } catch (error) {
      next(error);
    }
  }

  async downloadInvoice(req, res, next) {
    try {
      const { buffer, filename } = await projectService.generateProjectInvoice(req.user, req.params.id);
      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
      res.setHeader('Content-Length', buffer.length);
      return res.send(buffer);
    } catch (error) {
      next(error);
    }
  }
}

module.exports = new ProjectController();
