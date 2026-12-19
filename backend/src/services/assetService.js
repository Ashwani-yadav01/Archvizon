const fs = require('fs');
const path = require('path');
const mongoose = require('mongoose');
const Asset = require('../models/Asset');
const Project = require('../models/Project');
const Assignment = require('../models/Assignment');
const ActivityLog = require('../models/ActivityLog');
const { ROLES } = require('../constants/roles');
const storageService = require('./storageService');
const config = require('../config/env');
const { assertWorkspaceAccess, isFirstFirmOwner } = require('../utils/workspaceAccess');
const { assertWorkspacePlanQuota } = require('../utils/planQuota');
const { validateUploadMetadata, validateFileHeaderBuffer } = require('../utils/fileValidation');

class AssetService {
  async _verifyProjectAccess(user, projectId) {
    if (!mongoose.Types.ObjectId.isValid(projectId)) {
      const error = new Error('Invalid project ID format');
      error.statusCode = 400;
      throw error;
    }

    const project = await Project.findById(projectId);
    if (!project) {
      const error = new Error('Project not found');
      error.statusCode = 404;
      throw error;
    }

    assertWorkspaceAccess(user, project, 'project');

    const userId = (user._id || user.id).toString();
    const isOwner = project.ownerId.toString() === userId;
    const isInvitedClient = (project.invitedClientIds || []).some((id) => id.toString() === userId);
    const isSameOrg = Boolean(
      user.organizationId && project.organizationId && project.organizationId.toString() === user.organizationId.toString()
    );
    const isFirstOwner = await isFirstFirmOwner(user, project);
    const isStaff = user.role === ROLES.ADMIN || user.role === ROLES.PROJECT_MANAGER;

    if (user.accountType === 'EXTERNAL_CLIENT' && !isInvitedClient && !isOwner) {
      const error = new Error('Access denied: You were not invited to this project');
      error.statusCode = 403;
      throw error;
    }

    if (user.role === ROLES.VISUALIZATION_ARTIST) {
      const isAssigned = await Assignment.exists({ projectId: project._id, assignedTo: userId });
      if (!isAssigned) {
        const error = new Error('Access denied: You are not assigned to this project');
        error.statusCode = 403;
        throw error;
      }
    } else if (!isOwner && !isSameOrg && !isFirstOwner && !isInvitedClient && !isStaff) {
      const error = new Error('Access denied: You do not have permission to access assets for this project');
      error.statusCode = 403;
      throw error;
    }

    return project;
  }

  async uploadAsset(user, projectId, file, metadata = {}) {
    try {
      const project = await this._verifyProjectAccess(user, projectId);

      if (!file) {
        const error = new Error('No file provided for upload');
        error.statusCode = 400;
        throw error;
      }

      await assertWorkspacePlanQuota(project.workspaceId || user.workspaceId || null, 'storage', file.size);

      // Relative storage key from base upload directory
      const relativePath = path.relative(config.uploadDir, file.path).replace(/\\/g, '/');
      await storageService.saveUploadedFile(file.path, relativePath, file.mimetype);

      const asset = new Asset({
        projectId: project._id,
        workspaceId: project.workspaceId || user.workspaceId || null,
        serviceRequestId: metadata.serviceRequestId && mongoose.Types.ObjectId.isValid(metadata.serviceRequestId) ? metadata.serviceRequestId : null,
        uploadedBy: user._id || user.id,
        storageKey: relativePath,
        originalName: file.originalname,
        mimeType: file.mimetype,
        size: file.size,
        category: metadata.category || 'SOURCE_FILE',
        visibility: metadata.visibility || 'OWNER_VISIBLE',
        version: 1
      });

      await asset.save();

      await ActivityLog.create({
        actorId: user._id || user.id,
        projectId: project._id,
        workspaceId: project.workspaceId || user.workspaceId || null,
        action: 'ASSET_UPLOADED',
        entityType: 'ASSET',
        entityId: asset._id,
        metadata: { originalName: asset.originalName, category: asset.category, size: asset.size }
      });

      return asset;
    } catch (error) {
      if (file?.path && fs.existsSync(file.path)) {
        await fs.promises.unlink(file.path).catch(() => {});
      }
      throw error;
    }
  }

  async getProjectAssets(user, projectId) {
    await this._verifyProjectAccess(user, projectId);
    return Asset.find({ projectId }).populate('uploadedBy', 'name email').sort({ createdAt: -1 }).lean();
  }

  async presignAssetUpload(user, projectId, { originalName, mimeType, size }) {
    const project = await this._verifyProjectAccess(user, projectId);
    const validated = validateUploadMetadata({
      originalName,
      mimeType,
      size,
      maxUploadSizeMb: config.maxUploadSizeMb
    });
    await assertWorkspacePlanQuota(project.workspaceId || user.workspaceId || null, 'storage', validated.size);

    if (!storageService.isS3Configured()) {
      return { mode: 'local' };
    }

    const storageKey = storageService.buildProjectStorageKey(project._id, originalName);
    const uploadUrl = await storageService.createPresignedUploadUrl(storageKey, {
      contentType: validated.mime,
      expiresIn: 600
    });

    return {
      mode: 's3',
      uploadUrl,
      storageKey,
      mimeType: validated.mime,
      expiresIn: 600
    };
  }

  async confirmAssetUpload(user, projectId, { storageKey, originalName, mimeType, size, category, visibility, serviceRequestId }) {
    const project = await this._verifyProjectAccess(user, projectId);
    const expectedPrefix = `projects/${project._id}/`;
    if (!storageKey || typeof storageKey !== 'string' || !storageKey.startsWith(expectedPrefix)) {
      const error = new Error('Invalid storageKey for this project');
      error.statusCode = 400;
      throw error;
    }
    storageService.getFilePath(storageKey);

    const validated = validateUploadMetadata({
      originalName,
      mimeType,
      size,
      maxUploadSizeMb: config.maxUploadSizeMb
    });

    const head = await storageService.headObject(storageKey);
    if (!head.exists) {
      const error = new Error('Uploaded file not found in object storage');
      error.statusCode = 404;
      throw error;
    }

    try {
      const headerBuf = await storageService.readRangeBuffer(storageKey, 0, 63);
      validateFileHeaderBuffer(headerBuf, validated.ext);
    } catch (err) {
      await storageService.deleteFile(storageKey);
      throw err;
    }

    const actualSize = head.contentLength !== null && head.contentLength !== undefined ? head.contentLength : validated.size;
    await assertWorkspacePlanQuota(project.workspaceId || user.workspaceId || null, 'storage', actualSize);

    const asset = new Asset({
      projectId: project._id,
      workspaceId: project.workspaceId || user.workspaceId || null,
      serviceRequestId: serviceRequestId && mongoose.Types.ObjectId.isValid(serviceRequestId) ? serviceRequestId : null,
      uploadedBy: user._id || user.id,
      storageKey,
      originalName,
      mimeType: validated.mime,
      size: actualSize,
      category: category || 'SOURCE_FILE',
      visibility: visibility || 'OWNER_VISIBLE',
      version: 1
    });

    await asset.save();

    await ActivityLog.create({
      actorId: user._id || user.id,
      projectId: project._id,
      workspaceId: project.workspaceId || user.workspaceId || null,
      action: 'ASSET_UPLOADED',
      entityType: 'ASSET',
      entityId: asset._id,
      metadata: { originalName: asset.originalName, category: asset.category, size: asset.size, directUpload: true }
    });

    return asset;
  }

  async getAssetForDownload(user, assetId) {
    if (!mongoose.Types.ObjectId.isValid(assetId)) {
      const error = new Error('Invalid asset ID format');
      error.statusCode = 400;
      throw error;
    }

    const asset = await Asset.findById(assetId);
    if (!asset) {
      const error = new Error('Asset not found');
      error.statusCode = 404;
      throw error;
    }

    // Verify user has access to the owning project
    await this._verifyProjectAccess(user, asset.projectId);

    const resolved = await storageService.resolveDownloadOrStream(asset.storageKey, {
      originalName: asset.originalName,
      disposition: 'attachment',
      mimeType: asset.mimeType,
      missingMessage: 'Asset file is missing from storage'
    });

    return { asset, filePath: resolved.filePath, stream: resolved.stream, presignedUrl: resolved.presignedUrl || null };
  }

  async deleteAsset(user, projectId, assetId) {
    const project = await this._verifyProjectAccess(user, projectId);

    if (!mongoose.Types.ObjectId.isValid(assetId)) {
      const error = new Error('Invalid asset ID format');
      error.statusCode = 400;
      throw error;
    }

    const asset = await Asset.findOne({ _id: assetId, projectId: project._id });
    if (!asset) {
      const error = new Error('Asset not found on this project');
      error.statusCode = 404;
      throw error;
    }

    const isFirstOwner = await isFirstFirmOwner(user, project);
    if (project.status !== 'DRAFT' && user.role !== ROLES.ADMIN && !isFirstOwner) {
      const error = new Error('Assets can only be deleted while the project is in DRAFT status');
      error.statusCode = 400;
      throw error;
    }

    // Delete file and any derived variants from storage
    await storageService.deleteFile(asset.storageKey);
    if (asset.thumbnailStorageKey) {
      await storageService.deleteFile(asset.thumbnailStorageKey);
    }
    if (asset.watermarkedStorageKey) {
      await storageService.deleteFile(asset.watermarkedStorageKey);
    }
    await Asset.findByIdAndDelete(asset._id);

    await ActivityLog.create({
      actorId: user._id || user.id,
      projectId: project._id,
      workspaceId: project.workspaceId || user.workspaceId || null,
      action: 'ASSET_DELETED',
      entityType: 'ASSET',
      entityId: asset._id,
      metadata: { originalName: asset.originalName }
    });

    return true;
  }
}

module.exports = new AssetService();
