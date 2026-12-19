const fs = require('fs');
const path = require('path');
const mongoose = require('mongoose');
const Deliverable = require('../models/Deliverable');
const Asset = require('../models/Asset');
const Project = require('../models/Project');
const Assignment = require('../models/Assignment');
const ActivityLog = require('../models/ActivityLog');
const { ROLES } = require('../constants/roles');
const { PROJECT_STATUSES, isValidTransition } = require('../constants/projectStatuses');
const storageService = require('./storageService');
const imageProcessingService = require('./imageProcessingService');
const notificationService = require('./notificationService');
const config = require('../config/env');
const { assertWorkspaceAccess } = require('../utils/workspaceAccess');
const { assertWorkspacePlanQuota } = require('../utils/planQuota');
const { validateUploadMetadata, validateFileHeaderBuffer } = require('../utils/fileValidation');
const realtimeService = require('./realtimeService');

class DeliverableService {
  /**
   * Internal helper to verify access and upload authorization
   */
  async _verifyProjectAccess(user, projectId, requireUploadPermission = false) {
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

    if (user.accountType === 'EXTERNAL_CLIENT' && !isInvitedClient && !isOwner) {
      const error = new Error('Access denied: You were not invited to this project');
      error.statusCode = 403;
      throw error;
    }

    if (requireUploadPermission === 'MANAGE') {
      if (user.role === ROLES.FIRM_OWNER) {
        const error = new Error('Firm owners cannot release internal drafts; a Project Manager must release deliverables');
        error.statusCode = 403;
        throw error;
      }

      if (user.role === ROLES.VISUALIZATION_ARTIST) {
        const isAssigned = await Assignment.exists({ projectId: project._id, assignedTo: userId });
        if (!isAssigned) {
          const error = new Error('Access denied: You must be assigned to this project');
          error.statusCode = 403;
          throw error;
        }
      }
    } else if (requireUploadPermission) {
      if (user.role === ROLES.FIRM_OWNER || user.role === ROLES.PROJECT_MANAGER) {
        const error = new Error('Only assigned Visualization Artists can upload project deliverables');
        error.statusCode = 403;
        throw error;
      }

      if (user.role === ROLES.VISUALIZATION_ARTIST) {
        const isAssigned = await Assignment.exists({ projectId: project._id, assignedTo: userId });
        if (!isAssigned) {
          const error = new Error('Access denied: You must be assigned to this project to upload deliverables');
          error.statusCode = 403;
          throw error;
        }
      }
    } else {
      // General view access
      if (user.role === ROLES.FIRM_OWNER && !isOwner && !isSameOrg) {
        const error = new Error('Access denied: You do not have permission to view deliverables for this project');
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
      }
    }

    return project;
  }

  /**
   * Get deliverables for a project (role-scoped)
   */
  async getProjectDeliverables(user, projectId, query = {}) {
    const project = await this._verifyProjectAccess(user, projectId, false);

    const filter = { projectId: project._id };

    // If firm owner is viewing, hide internal draft deliverables
    if (user.role === ROLES.FIRM_OWNER) {
      filter.reviewStatus = { $ne: 'PENDING_INTERNAL_REVIEW' };
    }

    if (query.serviceRequestId && mongoose.Types.ObjectId.isValid(query.serviceRequestId)) {
      filter.serviceRequestId = query.serviceRequestId;
    }

    if (query.deliverableType) {
      filter.deliverableType = query.deliverableType;
    }

    const deliverables = await Deliverable.find(filter)
      .populate('assetId')
      .populate('uploadedBy', 'name email role')
      .populate('approvedBy', 'name email role')
      .populate('serviceRequestId', 'serviceType status')
      .sort({ createdAt: -1 })
      .lean();

    return deliverables;
  }

  /**
   * Get single deliverable details and its version history
   */
  async getDeliverableById(user, deliverableId) {
    if (!mongoose.Types.ObjectId.isValid(deliverableId)) {
      const error = new Error('Invalid deliverable ID format');
      error.statusCode = 400;
      throw error;
    }

    const deliverable = await Deliverable.findById(deliverableId)
      .populate('assetId')
      .populate('originalAssetId')
      .populate('uploadedBy', 'name email role')
      .populate('approvedBy', 'name email role')
      .populate('serviceRequestId', 'serviceType status');

    if (!deliverable) {
      const error = new Error('Deliverable not found');
      error.statusCode = 404;
      throw error;
    }

    await this._verifyProjectAccess(user, deliverable.projectId, false);

    // Firm Owner restriction: Cannot view internal draft deliverable
    if (user.role === ROLES.FIRM_OWNER && deliverable.reviewStatus === 'PENDING_INTERNAL_REVIEW') {
      const error = new Error('This deliverable is currently undergoing internal quality review');
      error.statusCode = 403;
      throw error;
    }

    // Determine root identifier to query all versions of this deliverable track
    const rootId = deliverable.parentDeliverableId || deliverable._id;

    const versionFilter = {
      $or: [{ _id: rootId }, { parentDeliverableId: rootId }]
    };

    if (user.role === ROLES.FIRM_OWNER) {
      versionFilter.reviewStatus = { $ne: 'PENDING_INTERNAL_REVIEW' };
    }

    const versions = await Deliverable.find(versionFilter)
      .populate('assetId')
      .populate('originalAssetId')
      .populate('uploadedBy', 'name email role')
      .populate('approvedBy', 'name email role')
      .sort({ version: -1 })
      .lean();

    return {
      deliverable,
      versions
    };
  }

  /**
   * Upload a new initial deliverable (version 1)
   */
  async uploadDeliverable(user, projectId, file, metadata = {}) {
    try {
      const project = await this._verifyProjectAccess(user, projectId, true);

      if (!file) {
        const error = new Error('No deliverable file provided for upload');
        error.statusCode = 400;
        throw error;
      }

      await assertWorkspacePlanQuota(project.workspaceId || user.workspaceId || null, 'storage', file.size);

      const deliverableType = metadata.deliverableType || 'IMAGE_RENDER';
      const validTypes = ['IMAGE_RENDER', 'STAGED_IMAGE', 'WALKTHROUGH_VIDEO', 'PANORAMA_360', 'MODEL_3D'];
      if (!validTypes.includes(deliverableType)) {
        const error = new Error(`Invalid deliverable type '${deliverableType}'. Valid types: ${validTypes.join(', ')}`);
        error.statusCode = 400;
        throw error;
      }

      const isOwnerReady = metadata.reviewStatus === 'READY_FOR_OWNER';
      const relativePath = path.relative(config.uploadDir, file.path).replace(/\\/g, '/');
      const variants = await imageProcessingService.generateFromFilePath(
        file.path,
        relativePath,
        file.mimetype,
        file.originalname,
        project.projectCode
      );
      await storageService.saveUploadedFile(file.path, relativePath, file.mimetype);

      // Create underlying Asset document
      const asset = new Asset({
        projectId: project._id,
        workspaceId: project.workspaceId || user.workspaceId || null,
        serviceRequestId: metadata.serviceRequestId && mongoose.Types.ObjectId.isValid(metadata.serviceRequestId) ? metadata.serviceRequestId : null,
        uploadedBy: user._id || user.id,
        storageKey: relativePath,
        ...(variants.thumbnailStorageKey ? { thumbnailStorageKey: variants.thumbnailStorageKey, thumbnailMimeType: variants.thumbnailMimeType } : {}),
        ...(variants.watermarkedStorageKey ? { watermarkedStorageKey: variants.watermarkedStorageKey, watermarkedMimeType: variants.watermarkedMimeType } : {}),
        originalName: file.originalname,
        mimeType: file.mimetype,
        size: file.size,
        category: metadata.isFinal === 'true' || metadata.isFinal === true ? 'FINAL_DELIVERABLE' : 'PREVIEW',
        visibility: isOwnerReady ? 'OWNER_VISIBLE' : 'INTERNAL',
        version: 1
      });

      await asset.save();

      let deliverableMeta = {};
      if (metadata.metadata) {
        try {
          deliverableMeta = typeof metadata.metadata === 'string' ? JSON.parse(metadata.metadata) : metadata.metadata;
        } catch (e) {
          deliverableMeta = {};
        }
      }

      const hostedTourUrl = metadata.hostedTourUrl?.trim() || '';
      const originalAssetId = metadata.originalAssetId && mongoose.Types.ObjectId.isValid(metadata.originalAssetId)
        ? metadata.originalAssetId
        : null;

      // Create Deliverable document
      const deliverable = new Deliverable({
        projectId: project._id,
        workspaceId: project.workspaceId || user.workspaceId || null,
        serviceRequestId: metadata.serviceRequestId && mongoose.Types.ObjectId.isValid(metadata.serviceRequestId) ? metadata.serviceRequestId : null,
        assetId: asset._id,
        deliverableType,
        version: 1,
        parentDeliverableId: null,
        title: metadata.title?.trim() || file.originalname,
        notes: metadata.notes || '',
        hostedTourUrl,
        originalAssetId,
        metadata: deliverableMeta,
        uploadedBy: user._id || user.id,
        reviewStatus: isOwnerReady ? 'READY_FOR_OWNER' : 'PENDING_INTERNAL_REVIEW'
      });

      await deliverable.save();
      realtimeService.emitToProject(project._id, 'deliverable', {
        deliverableId: deliverable._id,
        version: deliverable.version
      });

      // If owner-ready, notify firm owner and update project status to OWNER_REVIEW if currently IN_PROGRESS
      if (isOwnerReady) {
        await notificationService.createNotification({
          recipientId: project.ownerId,
          type: 'DELIVERABLE_UPLOADED',
          title: `Deliverable Ready for Review: ${deliverable.title}`,
          message: `A new ${deliverableType.replace(/_/g, ' ')} (v1) has been uploaded for your review.`,
          relatedProjectId: project._id
        });

        if (['IN_PROGRESS', 'INTERNAL_REVIEW'].includes(project.status) && isValidTransition(project.status, PROJECT_STATUSES.OWNER_REVIEW)) {
          project.status = PROJECT_STATUSES.OWNER_REVIEW;
          await project.save();
        }
      } else {
        // Notify project manager / staff of new internal draft
        await notificationService.notifyStaff({
          type: 'DELIVERABLE_UPLOADED',
          title: `Draft Uploaded: ${deliverable.title}`,
          message: `Artist uploaded v1 for internal review on project ${project.projectCode}.`,
          relatedProjectId: project._id,
          workspaceId: project.workspaceId || user.workspaceId || null
        });
      }

      await ActivityLog.create({
        actorId: user._id || user.id,
        projectId: project._id,
        workspaceId: project.workspaceId || user.workspaceId || null,
        action: 'DELIVERABLE_UPLOADED',
        entityType: 'DELIVERABLE',
        entityId: deliverable._id,
        metadata: {
          title: deliverable.title,
          version: 1,
          deliverableType,
          reviewStatus: deliverable.reviewStatus
        }
      });

      return deliverable.populate([
        { path: 'assetId' },
        { path: 'originalAssetId' },
        { path: 'uploadedBy', select: 'name email role' },
        { path: 'serviceRequestId', select: 'serviceType status' }
      ]);
    } catch (error) {
      if (file?.path && fs.existsSync(file.path)) {
        await fs.promises.unlink(file.path).catch(() => {});
      }
      throw error;
    }
  }

  /**
   * Upload a subsequent version for an existing deliverable track
   */
  async uploadNewVersion(user, deliverableId, file, metadata = {}) {
    try {
      if (!mongoose.Types.ObjectId.isValid(deliverableId)) {
        const error = new Error('Invalid deliverable ID format');
        error.statusCode = 400;
        throw error;
      }

      const previousDeliverable = await Deliverable.findById(deliverableId);
      if (!previousDeliverable) {
        const error = new Error('Deliverable track not found');
        error.statusCode = 404;
        throw error;
      }

      const project = await this._verifyProjectAccess(user, previousDeliverable.projectId, true);

      if (!file) {
        const error = new Error('No deliverable file provided for upload');
        error.statusCode = 400;
        throw error;
      }

      await assertWorkspacePlanQuota(project.workspaceId || user.workspaceId || null, 'storage', file.size);

      const rootId = previousDeliverable.parentDeliverableId || previousDeliverable._id;

      // Determine highest existing version in this track
      const highestVersionDoc = await Deliverable.findOne({
        $or: [{ _id: rootId }, { parentDeliverableId: rootId }]
      })
        .sort({ version: -1 })
        .select('version');

      const nextVersion = (highestVersionDoc?.version || 1) + 1;
      const isOwnerReady = metadata.reviewStatus === 'READY_FOR_OWNER';
      const relativePath = path.relative(config.uploadDir, file.path).replace(/\\/g, '/');
      const variants = await imageProcessingService.generateFromFilePath(
        file.path,
        relativePath,
        file.mimetype,
        file.originalname,
        project.projectCode
      );
      await storageService.saveUploadedFile(file.path, relativePath, file.mimetype);

      // Create new Asset document preserving version history
      const asset = new Asset({
        projectId: project._id,
        workspaceId: project.workspaceId || user.workspaceId || null,
        serviceRequestId: previousDeliverable.serviceRequestId,
        uploadedBy: user._id || user.id,
        storageKey: relativePath,
        ...(variants.thumbnailStorageKey ? { thumbnailStorageKey: variants.thumbnailStorageKey, thumbnailMimeType: variants.thumbnailMimeType } : {}),
        ...(variants.watermarkedStorageKey ? { watermarkedStorageKey: variants.watermarkedStorageKey, watermarkedMimeType: variants.watermarkedMimeType } : {}),
        originalName: file.originalname,
        mimeType: file.mimetype,
        size: file.size,
        category: metadata.isFinal === 'true' || metadata.isFinal === true ? 'FINAL_DELIVERABLE' : 'PREVIEW',
        visibility: isOwnerReady ? 'OWNER_VISIBLE' : 'INTERNAL',
        version: nextVersion
      });

      await asset.save();

      let deliverableMeta = {};
      if (metadata.metadata) {
        try {
          deliverableMeta = typeof metadata.metadata === 'string' ? JSON.parse(metadata.metadata) : metadata.metadata;
        } catch (e) {
          deliverableMeta = previousDeliverable.metadata || {};
        }
      } else {
        deliverableMeta = previousDeliverable.metadata || {};
      }

      const hostedTourUrl = metadata.hostedTourUrl !== undefined
        ? metadata.hostedTourUrl.trim()
        : (previousDeliverable.hostedTourUrl || '');

      const originalAssetId = metadata.originalAssetId && mongoose.Types.ObjectId.isValid(metadata.originalAssetId)
        ? metadata.originalAssetId
        : previousDeliverable.originalAssetId;

      const deliverable = new Deliverable({
        projectId: project._id,
        workspaceId: project.workspaceId || user.workspaceId || null,
        serviceRequestId: previousDeliverable.serviceRequestId,
        assetId: asset._id,
        deliverableType: previousDeliverable.deliverableType,
        version: nextVersion,
        parentDeliverableId: rootId,
        title: metadata.title?.trim() || previousDeliverable.title,
        notes: metadata.notes || '',
        hostedTourUrl,
        originalAssetId,
        metadata: deliverableMeta,
        uploadedBy: user._id || user.id,
        reviewStatus: isOwnerReady ? 'READY_FOR_OWNER' : 'PENDING_INTERNAL_REVIEW'
      });

      await deliverable.save();
      realtimeService.emitToProject(project._id, 'deliverable', {
        deliverableId: deliverable._id,
        version: deliverable.version
      });

      if (isOwnerReady) {
        await notificationService.createNotification({
          recipientId: project.ownerId,
          type: 'DELIVERABLE_UPLOADED',
          title: `New Version Ready: ${deliverable.title} (v${nextVersion})`,
          message: `Version ${nextVersion} has been uploaded for your review.`,
          relatedProjectId: project._id
        });

        if (['IN_PROGRESS', 'INTERNAL_REVIEW', 'REVISION_REQUESTED'].includes(project.status) && isValidTransition(project.status, PROJECT_STATUSES.OWNER_REVIEW)) {
          project.status = PROJECT_STATUSES.OWNER_REVIEW;
          await project.save();
        }
      } else {
        await notificationService.notifyStaff({
          type: 'DELIVERABLE_UPLOADED',
          title: `Draft v${nextVersion} Uploaded: ${deliverable.title}`,
          message: `Artist uploaded iteration v${nextVersion} for internal review.`,
          relatedProjectId: project._id,
          workspaceId: project.workspaceId || user.workspaceId || null
        });
      }

      await ActivityLog.create({
        actorId: user._id || user.id,
        projectId: project._id,
        workspaceId: project.workspaceId || user.workspaceId || null,
        action: 'DELIVERABLE_VERSION_UPLOADED',
        entityType: 'DELIVERABLE',
        entityId: deliverable._id,
        metadata: {
          title: deliverable.title,
          version: nextVersion,
          reviewStatus: deliverable.reviewStatus
        }
      });

      return deliverable.populate([
        { path: 'assetId' },
        { path: 'originalAssetId' },
        { path: 'uploadedBy', select: 'name email role' },
        { path: 'serviceRequestId', select: 'serviceType status' }
      ]);
    } catch (error) {
      if (file?.path && fs.existsSync(file.path)) {
        await fs.promises.unlink(file.path).catch(() => {});
      }
      throw error;
    }
  }

  /**
   * Update review status of a deliverable (e.g. from PENDING_INTERNAL_REVIEW to READY_FOR_OWNER)
   */
  async updateDeliverableStatus(user, deliverableId, { reviewStatus, notes = '' }) {
    if (!mongoose.Types.ObjectId.isValid(deliverableId)) {
      const error = new Error('Invalid deliverable ID format');
      error.statusCode = 400;
      throw error;
    }

    const deliverable = await Deliverable.findById(deliverableId).populate('projectId');
    if (!deliverable) {
      const error = new Error('Deliverable not found');
      error.statusCode = 404;
      throw error;
    }

    const project = deliverable.projectId;
    await this._verifyProjectAccess(user, project._id, 'MANAGE');

    const validStatuses = ['PENDING_INTERNAL_REVIEW', 'READY_FOR_OWNER', 'REVISION_REQUESTED', 'APPROVED'];
    if (!validStatuses.includes(reviewStatus)) {
      const error = new Error(`Invalid review status '${reviewStatus}'`);
      error.statusCode = 400;
      throw error;
    }

    const previousStatus = deliverable.reviewStatus;
    deliverable.reviewStatus = reviewStatus;
    if (notes) {
      deliverable.notes = notes;
    }

    // Update asset visibility
    if (reviewStatus === 'READY_FOR_OWNER' || reviewStatus === 'APPROVED') {
      await Asset.findByIdAndUpdate(deliverable.assetId, { visibility: 'OWNER_VISIBLE' });

      // Notify Firm Owner
      await notificationService.createNotification({
        recipientId: project.ownerId,
        type: 'DELIVERABLE_UPLOADED',
        title: `Deliverable Released for Review: ${deliverable.title}`,
        message: `Version ${deliverable.version} has been reviewed by the Project Manager and is ready in your portal.`,
        relatedProjectId: project._id
      });

      if (['IN_PROGRESS', 'INTERNAL_REVIEW'].includes(project.status) && isValidTransition(project.status, PROJECT_STATUSES.OWNER_REVIEW)) {
        project.status = PROJECT_STATUSES.OWNER_REVIEW;
        await project.save();
      }
    }

    await deliverable.save();

    await ActivityLog.create({
      actorId: user._id || user.id,
      projectId: project._id,
      workspaceId: project.workspaceId || user.workspaceId || null,
      action: 'DELIVERABLE_STATUS_UPDATED',
      entityType: 'DELIVERABLE',
      entityId: deliverable._id,
      metadata: {
        from: previousStatus,
        to: reviewStatus,
        version: deliverable.version
      }
    });

    return deliverable;
  }

  /**
   * Secure stream authorization for download or inline preview (supports thumb and watermarked variants)
   */
  async getDeliverableStreamDetails(user, deliverableId, isPreview = false, options = {}) {
    if (!mongoose.Types.ObjectId.isValid(deliverableId)) {
      const error = new Error('Invalid deliverable ID format');
      error.statusCode = 400;
      throw error;
    }

    const deliverable = await Deliverable.findById(deliverableId).populate('assetId');
    if (!deliverable || !deliverable.assetId) {
      const error = new Error('Deliverable asset not found');
      error.statusCode = 404;
      throw error;
    }

    const project = await this._verifyProjectAccess(user, deliverable.projectId, false);

    // Firm Owner restriction: Cannot access files under internal review
    if (user.role === ROLES.FIRM_OWNER && deliverable.reviewStatus === 'PENDING_INTERNAL_REVIEW') {
      const error = new Error('Access denied: Deliverable file is currently in internal quality review');
      error.statusCode = 403;
      throw error;
    }

    const asset = deliverable.assetId;
    const variant = String(options?.variant || '').trim().toLowerCase();
    const isStaff = [ROLES.ADMIN, ROLES.PROJECT_MANAGER, ROLES.VISUALIZATION_ARTIST].includes(user.role);
    const isApproved = deliverable.reviewStatus === 'APPROVED';

    let targetKey = asset.storageKey;
    let targetMime = asset.mimeType;
    let targetName = asset.originalName;
    let targetSize = asset.size;

    const isImage = imageProcessingService.isImageAsset(asset.mimeType, asset.originalName);
    const shouldThumb = isPreview && variant === 'thumb' && isImage;
    const shouldWatermark =
      isImage &&
      deliverable.deliverableType !== 'PANORAMA_360' &&
      !shouldThumb &&
      (variant === 'watermark' ||
        (isPreview && !(variant === 'clean' && (isStaff || isApproved)) && !isApproved) ||
        (!isPreview && user.role === ROLES.FIRM_OWNER && !isApproved));

    if (shouldThumb || shouldWatermark) {
      const variants = await imageProcessingService.ensureVariantsForAsset(asset, project?.projectCode || '');
      if (shouldThumb && variants?.thumbnailStorageKey) {
        targetKey = variants.thumbnailStorageKey;
        targetMime = variants.thumbnailMimeType || 'image/webp';
        targetName = `thumb_${asset.originalName}`;
        targetSize = null;
      } else if (shouldWatermark && variants?.watermarkedStorageKey) {
        targetKey = variants.watermarkedStorageKey;
        targetMime = variants.watermarkedMimeType || asset.mimeType;
        targetName = `preview_${asset.originalName}`;
        targetSize = null;
      }
    }

    const resolved = await storageService.resolveDownloadOrStream(targetKey, {
      originalName: targetName,
      disposition: isPreview ? 'inline' : 'attachment',
      mimeType: targetMime,
      missingMessage: 'Underlying deliverable file is missing from storage'
    });

    return {
      filePath: resolved.filePath,
      stream: resolved.stream,
      presignedUrl: resolved.presignedUrl || null,
      mimeType: targetMime,
      originalName: targetName,
      size: resolved.size !== null && resolved.size !== undefined ? resolved.size : targetSize,
      version: deliverable.version,
      title: deliverable.title
    };
  }

  async presignDeliverableUpload(user, projectId, { originalName, mimeType, size }) {
    const project = await this._verifyProjectAccess(user, projectId, true);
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

  async confirmDeliverableUpload(user, projectId, payload = {}) {
    const project = await this._verifyProjectAccess(user, projectId, true);
    const { storageKey, originalName, mimeType, size } = payload;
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

    const deliverableType = payload.deliverableType || 'IMAGE_RENDER';
    const validTypes = ['IMAGE_RENDER', 'STAGED_IMAGE', 'WALKTHROUGH_VIDEO', 'PANORAMA_360', 'MODEL_3D'];
    if (!validTypes.includes(deliverableType)) {
      const error = new Error(`Invalid deliverable type '${deliverableType}'. Valid types: ${validTypes.join(', ')}`);
      error.statusCode = 400;
      throw error;
    }

    const head = await storageService.headObject(storageKey);
    if (!head.exists) {
      const error = new Error('Uploaded deliverable file not found in object storage');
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

    const isOwnerReady = payload.reviewStatus === 'READY_FOR_OWNER';
    const asset = new Asset({
      projectId: project._id,
      workspaceId: project.workspaceId || user.workspaceId || null,
      serviceRequestId: payload.serviceRequestId && mongoose.Types.ObjectId.isValid(payload.serviceRequestId) ? payload.serviceRequestId : null,
      uploadedBy: user._id || user.id,
      storageKey,
      originalName,
      mimeType: validated.mime,
      size: actualSize,
      category: payload.isFinal === 'true' || payload.isFinal === true ? 'FINAL_DELIVERABLE' : 'PREVIEW',
      visibility: isOwnerReady ? 'OWNER_VISIBLE' : 'INTERNAL',
      version: 1
    });
    await asset.save();

    if (imageProcessingService.isImageAsset(validated.mime, originalName) && actualSize <= 25 * 1024 * 1024) {
      await imageProcessingService.ensureVariantsForAsset(asset, project.projectCode).catch(() => {});
    }

    let deliverableMeta = {};
    if (payload.metadata) {
      try {
        deliverableMeta = typeof payload.metadata === 'string' ? JSON.parse(payload.metadata) : payload.metadata;
      } catch {
        deliverableMeta = {};
      }
    }

    const deliverable = new Deliverable({
      projectId: project._id,
      workspaceId: project.workspaceId || user.workspaceId || null,
      serviceRequestId: payload.serviceRequestId && mongoose.Types.ObjectId.isValid(payload.serviceRequestId) ? payload.serviceRequestId : null,
      assetId: asset._id,
      deliverableType,
      version: 1,
      parentDeliverableId: null,
      title: payload.title?.trim() || originalName,
      notes: payload.notes || '',
      hostedTourUrl: payload.hostedTourUrl ? payload.hostedTourUrl.trim() : '',
      originalAssetId: payload.originalAssetId && mongoose.Types.ObjectId.isValid(payload.originalAssetId) ? payload.originalAssetId : null,
      metadata: deliverableMeta,
      uploadedBy: user._id || user.id,
      reviewStatus: isOwnerReady ? 'READY_FOR_OWNER' : 'PENDING_INTERNAL_REVIEW'
    });
    await deliverable.save();

    realtimeService.emitToProject(project._id, 'deliverable', {
      deliverableId: deliverable._id,
      version: deliverable.version
    });

    if (isOwnerReady) {
      await notificationService.createNotification({
        recipientId: project.ownerId,
        type: 'DELIVERABLE_UPLOADED',
        title: `Deliverable Ready for Review: ${deliverable.title}`,
        message: `A new ${deliverableType.replace(/_/g, ' ')} (v1) has been uploaded for your review.`,
        relatedProjectId: project._id
      });
      if (['IN_PROGRESS', 'INTERNAL_REVIEW'].includes(project.status) && isValidTransition(project.status, PROJECT_STATUSES.OWNER_REVIEW)) {
        project.status = PROJECT_STATUSES.OWNER_REVIEW;
        await project.save();
      }
    } else {
      await notificationService.notifyStaff({
        type: 'DELIVERABLE_UPLOADED',
        title: `Draft Uploaded: ${deliverable.title}`,
        message: `Artist uploaded v1 for internal review on project ${project.projectCode}.`,
        relatedProjectId: project._id,
        workspaceId: project.workspaceId || user.workspaceId || null
      });
    }

    await ActivityLog.create({
      actorId: user._id || user.id,
      projectId: project._id,
      workspaceId: project.workspaceId || user.workspaceId || null,
      action: 'DELIVERABLE_UPLOADED',
      entityType: 'DELIVERABLE',
      entityId: deliverable._id,
      metadata: {
        title: deliverable.title,
        version: 1,
        deliverableType,
        reviewStatus: deliverable.reviewStatus,
        directUpload: true
      }
    });

    return deliverable.populate([
      { path: 'assetId' },
      { path: 'originalAssetId' },
      { path: 'uploadedBy', select: 'name email role' },
      { path: 'serviceRequestId', select: 'serviceType status' }
    ]);
  }

  async presignVersionUpload(user, deliverableId, { originalName, mimeType, size }) {
    if (!mongoose.Types.ObjectId.isValid(deliverableId)) {
      const error = new Error('Invalid deliverable ID format');
      error.statusCode = 400;
      throw error;
    }
    const previousDeliverable = await Deliverable.findById(deliverableId);
    if (!previousDeliverable) {
      const error = new Error('Deliverable track not found');
      error.statusCode = 404;
      throw error;
    }
    return this.presignDeliverableUpload(user, previousDeliverable.projectId, { originalName, mimeType, size });
  }

  async confirmVersionUpload(user, deliverableId, payload = {}) {
    if (!mongoose.Types.ObjectId.isValid(deliverableId)) {
      const error = new Error('Invalid deliverable ID format');
      error.statusCode = 400;
      throw error;
    }
    const previousDeliverable = await Deliverable.findById(deliverableId);
    if (!previousDeliverable) {
      const error = new Error('Deliverable track not found');
      error.statusCode = 404;
      throw error;
    }

    const project = await this._verifyProjectAccess(user, previousDeliverable.projectId, true);
    const { storageKey, originalName, mimeType, size } = payload;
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
      const error = new Error('Uploaded deliverable file not found in object storage');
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

    const rootId = previousDeliverable.parentDeliverableId || previousDeliverable._id;
    const highestVersionDoc = await Deliverable.findOne({
      $or: [{ _id: rootId }, { parentDeliverableId: rootId }]
    })
      .sort({ version: -1 })
      .select('version');

    const nextVersion = (highestVersionDoc?.version || 1) + 1;
    const isOwnerReady = payload.reviewStatus === 'READY_FOR_OWNER';

    const asset = new Asset({
      projectId: project._id,
      workspaceId: project.workspaceId || user.workspaceId || null,
      serviceRequestId: previousDeliverable.serviceRequestId,
      uploadedBy: user._id || user.id,
      storageKey,
      originalName,
      mimeType: validated.mime,
      size: actualSize,
      category: payload.isFinal === 'true' || payload.isFinal === true ? 'FINAL_DELIVERABLE' : 'PREVIEW',
      visibility: isOwnerReady ? 'OWNER_VISIBLE' : 'INTERNAL',
      version: nextVersion
    });
    await asset.save();

    if (imageProcessingService.isImageAsset(validated.mime, originalName) && actualSize <= 25 * 1024 * 1024) {
      await imageProcessingService.ensureVariantsForAsset(asset, project.projectCode).catch(() => {});
    }

    let deliverableMeta = previousDeliverable.metadata || {};
    if (payload.metadata) {
      try {
        deliverableMeta = typeof payload.metadata === 'string' ? JSON.parse(payload.metadata) : payload.metadata;
      } catch {
        deliverableMeta = previousDeliverable.metadata || {};
      }
    }

    const deliverable = new Deliverable({
      projectId: project._id,
      workspaceId: project.workspaceId || user.workspaceId || null,
      serviceRequestId: previousDeliverable.serviceRequestId,
      assetId: asset._id,
      deliverableType: previousDeliverable.deliverableType,
      version: nextVersion,
      parentDeliverableId: rootId,
      title: payload.title?.trim() || previousDeliverable.title,
      notes: payload.notes || '',
      hostedTourUrl: payload.hostedTourUrl !== undefined ? payload.hostedTourUrl.trim() : (previousDeliverable.hostedTourUrl || ''),
      originalAssetId: payload.originalAssetId && mongoose.Types.ObjectId.isValid(payload.originalAssetId) ? payload.originalAssetId : previousDeliverable.originalAssetId,
      metadata: deliverableMeta,
      uploadedBy: user._id || user.id,
      reviewStatus: isOwnerReady ? 'READY_FOR_OWNER' : 'PENDING_INTERNAL_REVIEW'
    });
    await deliverable.save();

    realtimeService.emitToProject(project._id, 'deliverable', {
      deliverableId: deliverable._id,
      version: deliverable.version
    });

    if (isOwnerReady) {
      await notificationService.createNotification({
        recipientId: project.ownerId,
        type: 'DELIVERABLE_UPLOADED',
        title: `New Version Ready: ${deliverable.title} (v${nextVersion})`,
        message: `Version ${nextVersion} has been uploaded for your review.`,
        relatedProjectId: project._id
      });
      if (['IN_PROGRESS', 'INTERNAL_REVIEW', 'REVISION_REQUESTED'].includes(project.status) && isValidTransition(project.status, PROJECT_STATUSES.OWNER_REVIEW)) {
        project.status = PROJECT_STATUSES.OWNER_REVIEW;
        await project.save();
      }
    } else {
      await notificationService.notifyStaff({
        type: 'DELIVERABLE_UPLOADED',
        title: `Draft v${nextVersion} Uploaded: ${deliverable.title}`,
        message: `Artist uploaded iteration v${nextVersion} for internal review.`,
        relatedProjectId: project._id,
        workspaceId: project.workspaceId || user.workspaceId || null
      });
    }

    await ActivityLog.create({
      actorId: user._id || user.id,
      projectId: project._id,
      workspaceId: project.workspaceId || user.workspaceId || null,
      action: 'DELIVERABLE_VERSION_UPLOADED',
      entityType: 'DELIVERABLE',
      entityId: deliverable._id,
      metadata: {
        title: deliverable.title,
        version: nextVersion,
        reviewStatus: deliverable.reviewStatus,
        directUpload: true
      }
    });

    return deliverable.populate([
      { path: 'assetId' },
      { path: 'originalAssetId' },
      { path: 'uploadedBy', select: 'name email role' },
      { path: 'serviceRequestId', select: 'serviceType status' }
    ]);
  }
}

module.exports = new DeliverableService();
