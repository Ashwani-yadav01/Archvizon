const path = require('path');
const mongoose = require('mongoose');
const Project = require('../models/Project');
const Deliverable = require('../models/Deliverable');
const Asset = require('../models/Asset');
const RevisionRequest = require('../models/RevisionRequest');
const ChangeOrder = require('../models/ChangeOrder');
const Comment = require('../models/Comment');
const Assignment = require('../models/Assignment');
const ActivityLog = require('../models/ActivityLog');
const { PROJECT_STATUSES, isValidTransition } = require('../constants/projectStatuses');
const { ROLES } = require('../constants/roles');
const config = require('../config/env');
const storageService = require('./storageService');
const imageProcessingService = require('./imageProcessingService');
const notificationService = require('./notificationService');
const emailService = require('./emailService');
const realtimeService = require('./realtimeService');
const { generateProjectInvoicePdf } = require('./invoiceService');
const User = require('../models/User');
const { computeCommercialSummary } = require('../utils/commercialSummary');
const {
  resolveRevisionPin,
  normalizeChangeOrderDecision,
  getLatestDeliverablePerTrack,
  evaluateRevisionRoundLimit
} = require('../utils/revisionHelpers');

class ReviewService {
  async _getAuthorizedProjectByToken(token) {
    if (!token || typeof token !== 'string' || !token.trim()) {
      const error = new Error('Review link token is required');
      error.statusCode = 400;
      throw error;
    }

    const project = await Project.findOne({
      reviewToken: token.trim(),
      reviewLinkEnabled: true
    })
      .populate('workspaceId', 'name slug branding status')
      .populate('ownerId', 'name');

    if (!project) {
      const error = new Error('This private client review link is invalid or has been revoked');
      error.statusCode = 404;
      throw error;
    }

    if (project.workspaceId && project.workspaceId.status === 'SUSPENDED') {
      const error = new Error('Studio workspace is currently suspended. Please contact support.');
      error.statusCode = 403;
      throw error;
    }

    return project;
  }

  async getReviewPortalData(token) {
    const project = await this._getAuthorizedProjectByToken(token);

    const [deliverables, revisions, changeOrders, comments, recentActivity] = await Promise.all([
      Deliverable.find({
        projectId: project._id,
        reviewStatus: { $ne: 'PENDING_INTERNAL_REVIEW' }
      })
        .populate('assetId', 'originalName mimeType size category version')
        .populate('approvedBy', 'name')
        .sort({ version: -1, createdAt: -1 })
        .lean(),
      RevisionRequest.find({ projectId: project._id })
        .populate('deliverableId', 'title version deliverableType')
        .populate('requestedBy', 'name')
        .populate('assessedBy', 'name')
        .populate('response.respondedBy', 'name')
        .sort({ createdAt: -1 })
        .lean(),
      ChangeOrder.find({ projectId: project._id })
        .populate('createdBy', 'name')
        .populate('respondedBy', 'name')
        .populate('revisionRequestIds', 'description pinNumber pin assessment additionalCost')
        .sort({ createdAt: -1 })
        .lean(),
      Comment.find({ projectId: project._id, isInternal: false })
        .populate('authorId', 'name role')
        .sort({ createdAt: 1 })
        .lean(),
      ActivityLog.find({
        projectId: project._id,
        action: {
          $in: [
            'PROJECT_SUBMITTED',
            'DELIVERABLE_UPLOADED',
            'DELIVERABLE_VERSION_UPLOADED',
            'DELIVERABLE_STATUS_UPDATED',
            'REVISION_REQUESTED',
            'REVISION_ASSESSED',
            'REVISION_RESPONDED',
            'CHANGE_ORDER_CREATED',
            'CHANGE_ORDER_APPROVED',
            'CHANGE_ORDER_REJECTED',
            'AGREEMENT_LOCKED',
            'AGREEMENT_ACCEPTED',
            'DELIVERABLE_APPROVED',
            'PROJECT_COMPLETED'
          ]
        }
      })
        .select('action actorName entityType metadata timestamp')
        .sort({ timestamp: -1 })
        .limit(30)
        .lean()
    ]);

    const commercialSummary = computeCommercialSummary(project, revisions || [], changeOrders || []);

    const safeDeliverables = (deliverables || []).map((d) => ({
      _id: d._id,
      projectId: d.projectId,
      deliverableType: d.deliverableType,
      version: d.version,
      parentDeliverableId: d.parentDeliverableId || null,
      title: d.title,
      notes: d.notes,
      hostedTourUrl: d.hostedTourUrl || '',
      originalAssetId: d.originalAssetId || null,
      metadata: d.metadata || {},
      reviewStatus: d.reviewStatus,
      approvedBy: d.approvedBy ? { name: d.approvedBy.name } : null,
      approvedByName: d.approvedByName || '',
      approvedAt: d.approvedAt || null,
      createdAt: d.createdAt,
      asset: d.assetId
        ? {
            _id: d.assetId._id,
            originalName: d.assetId.originalName,
            mimeType: d.assetId.mimeType,
            size: d.assetId.size,
            category: d.assetId.category,
            version: d.assetId.version
          }
        : null
    }));

    const safeRevisions = (revisions || []).map((r) => ({
      _id: r._id,
      deliverableId: r.deliverableId,
      description: r.description,
      pin: r.pin || null,
      pinNumber: r.pinNumber || null,
      assessment: r.assessment || 'PENDING',
      additionalCost: r.additionalCost || 0,
      deadlineImpactDays: r.deadlineImpactDays || 0,
      assessmentReason: r.assessmentReason || '',
      changeOrderId: r.changeOrderId || null,
      status: r.status,
      requestedByName: r.requestedByName || r.requestedBy?.name || 'Client',
      attachmentAssetId: r.attachmentAssetId || null,
      attachmentName: r.attachmentName || '',
      response: r.response
        ? {
            message: r.response.message,
            respondedByName: r.response.respondedBy?.name || 'Studio Team',
            respondedAt: r.response.respondedAt
          }
        : null,
      createdAt: r.createdAt
    }));

    const workspace = project.workspaceId
      ? {
          name: project.workspaceId.name,
          slug: project.workspaceId.slug,
          branding: project.workspaceId.branding || {}
        }
      : null;

    return {
      workspace,
      project: {
        _id: project._id,
        projectCode: project.projectCode,
        name: project.name,
        description: project.description,
        propertyType: project.propertyType,
        location: project.location,
        status: project.status,
        deadline: project.deadline,
        agreement: project.agreement || {},
        ownerName: project.ownerId?.name || project.agreement?.clientName || 'Client'
      },
      commercialSummary,
      deliverables: safeDeliverables,
      revisions: safeRevisions,
      changeOrders: changeOrders || [],
      comments: comments || [],
      recentActivity: recentActivity || []
    };
  }

  async getReviewDeliverableStream(token, deliverableId, options = {}) {
    const project = await this._getAuthorizedProjectByToken(token);

    if (!mongoose.Types.ObjectId.isValid(deliverableId)) {
      const error = new Error('Invalid deliverable ID format');
      error.statusCode = 400;
      throw error;
    }

    const deliverable = await Deliverable.findOne({
      _id: deliverableId,
      projectId: project._id,
      reviewStatus: { $ne: 'PENDING_INTERNAL_REVIEW' }
    }).populate('assetId');

    if (!deliverable || !deliverable.assetId) {
      const error = new Error('Deliverable not found or not released for client review');
      error.statusCode = 404;
      throw error;
    }

    const asset = deliverable.assetId;
    const isPreview = Boolean(options?.isPreview);
    const variant = String(options?.variant || '').trim().toLowerCase();
    const isApproved = deliverable.reviewStatus === 'APPROVED';
    const isImage = imageProcessingService.isImageAsset(asset.mimeType, asset.originalName);

    let targetKey = asset.storageKey;
    let targetMime = asset.mimeType;
    let targetName = asset.originalName;
    let targetSize = asset.size;

    const shouldThumb = isPreview && variant === 'thumb' && isImage;
    const shouldWatermark =
      isImage &&
      deliverable.deliverableType !== 'PANORAMA_360' &&
      !shouldThumb &&
      (variant === 'watermark' || !isApproved);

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
      missingMessage: 'Deliverable file is missing from storage'
    });

    return {
      filePath: resolved.filePath,
      stream: resolved.stream,
      presignedUrl: resolved.presignedUrl || null,
      mimeType: targetMime,
      originalName: targetName,
      size: resolved.size !== null && resolved.size !== undefined ? resolved.size : targetSize
    };
  }

  async submitRevisionViaToken(token, deliverableId, body = {}, file = null) {
    const project = await this._getAuthorizedProjectByToken(token);
    const { description, clientName = '', clientEmail = '' } = body || {};

    let rawPin = body?.pin ?? null;
    if (!rawPin && body?.pinX !== undefined && body?.pinY !== undefined) {
      rawPin = {
        x: body.pinX,
        y: body.pinY,
        locationLabel: body.locationLabel || ''
      };
    }

    if (!mongoose.Types.ObjectId.isValid(deliverableId)) {
      const error = new Error('Invalid deliverable ID format');
      error.statusCode = 400;
      throw error;
    }

    if (!description || !String(description).trim()) {
      const error = new Error('Revision description explaining required changes is required');
      error.statusCode = 400;
      throw error;
    }

    const deliverable = await Deliverable.findOne({
      _id: deliverableId,
      projectId: project._id,
      reviewStatus: { $ne: 'PENDING_INTERNAL_REVIEW' }
    });

    if (!deliverable) {
      const error = new Error('Deliverable not found or not available for client review');
      error.statusCode = 404;
      throw error;
    }

    if (deliverable.reviewStatus === 'APPROVED') {
      const error = new Error('This deliverable has already been approved and cannot receive new revisions');
      error.statusCode = 400;
      throw error;
    }

    const { normalizedPin, pinNumber } = await resolveRevisionPin(deliverable._id, rawPin);

    const reviewerName = String(clientName || project.agreement?.clientName || 'Client Reviewer').trim();
    const reviewerEmail = String(clientEmail || '').trim();

    let attachmentAssetId = null;
    let attachmentName = '';
    if (file) {
      const relativePath = path.relative(config.uploadDir, file.path).replace(/\\/g, '/');
      await storageService.saveUploadedFile(file.path, relativePath, file.mimetype);
      const asset = new Asset({
        projectId: project._id,
        workspaceId: project.workspaceId?._id || project.workspaceId || null,
        uploadedBy: project.ownerId?._id || project.ownerId || null,
        storageKey: relativePath,
        originalName: file.originalname,
        mimeType: file.mimetype,
        size: file.size,
        category: 'REFERENCE_IMAGE',
        visibility: 'OWNER_VISIBLE',
        version: 1
      });
      await asset.save();
      attachmentAssetId = asset._id;
      attachmentName = file.originalname;
    }

    const limitResult = await evaluateRevisionRoundLimit(project, deliverable._id);

    const revision = new RevisionRequest({
      deliverableId: deliverable._id,
      projectId: project._id,
      workspaceId: project.workspaceId?._id || project.workspaceId || null,
      requestedBy: null,
      requestedByName: reviewerName,
      requestedByEmail: reviewerEmail,
      attachmentAssetId,
      attachmentName,
      description: String(description).trim(),
      ...(normalizedPin ? { pin: normalizedPin, pinNumber } : {}),
      assessment: limitResult.assessment,
      additionalCost: limitResult.additionalCost,
      assessmentReason: limitResult.assessmentReason,
      exceededIncludedRounds: limitResult.exceededIncludedRounds,
      status: 'OPEN'
    });

    await revision.save();

    deliverable.reviewStatus = 'REVISION_REQUESTED';
    await deliverable.save();

    if (project.status === PROJECT_STATUSES.OWNER_REVIEW && isValidTransition(project.status, PROJECT_STATUSES.REVISION_REQUESTED)) {
      project.status = PROJECT_STATUSES.REVISION_REQUESTED;
      await project.save();
    }

    // Route client revision request ONLY to Project Managers / Admins (NOT artists until PM assesses scope)
    await notificationService.notifyStaff({
      type: 'REVISION_REQUESTED',
      title: `Client Revision (PM Review Needed): ${project.name}`,
      message: `${reviewerName} submitted a revision request via the client review portal on ${deliverable.title} (v${deliverable.version}).`,
      relatedProjectId: project._id,
      workspaceId: project.workspaceId?._id || project.workspaceId || null
    });

    if (mongoose.connection.readyState === 1 && emailService.isConfigured()) {
      try {
        const wsId = project.workspaceId?._id || project.workspaceId || null;
        const pmFilter = { role: { $in: [ROLES.PROJECT_MANAGER, ROLES.ADMIN] }, accountStatus: 'ACTIVE' };
        if (wsId) pmFilter.workspaceId = wsId;
        const staff = await User.find(pmFilter).select('email name').lean();
        for (const member of staff || []) {
          if (member.email) {
            await emailService.sendRevisionSubmittedToPmEmail({
              to: member.email,
              pmName: member.name,
              clientName: reviewerName,
              clientEmail: reviewerEmail,
              projectName: project.name,
              projectCode: project.projectCode,
              deliverableTitle: deliverable.title,
              version: deliverable.version,
              description: String(description).trim(),
              pinLabel: normalizedPin?.locationLabel || '',
              viaReviewLink: true
            });
          }
        }
      } catch (err) {
        // Non-blocking email dispatch
      }
    }

    await ActivityLog.create({
      actorId: null,
      actorName: reviewerName,
      projectId: project._id,
      workspaceId: project.workspaceId?._id || project.workspaceId || null,
      action: 'REVISION_REQUESTED',
      entityType: 'REVISION',
      entityId: revision._id,
      metadata: {
        viaReviewLink: true,
        clientEmail: reviewerEmail,
        attachmentName,
        deliverableId: deliverable._id,
        deliverableTitle: deliverable.title,
        version: deliverable.version,
        description: String(description).trim(),
        ...(normalizedPin ? { pin: normalizedPin, pinNumber } : {})
      }
    });

    return revision.populate([{ path: 'deliverableId', select: 'title version deliverableType' }]);
  }

  async getRevisionAttachmentStream(token, revisionId) {
    const project = await this._getAuthorizedProjectByToken(token);

    if (!mongoose.Types.ObjectId.isValid(revisionId)) {
      const error = new Error('Invalid revision ID format');
      error.statusCode = 400;
      throw error;
    }

    const revision = await RevisionRequest.findOne({
      _id: revisionId,
      projectId: project._id
    }).populate('attachmentAssetId');

    if (!revision || !revision.attachmentAssetId) {
      const error = new Error('Revision attachment not found');
      error.statusCode = 404;
      throw error;
    }

    const asset = revision.attachmentAssetId;
    const resolved = await storageService.resolveDownloadOrStream(asset.storageKey, {
      originalName: asset.originalName,
      disposition: 'inline',
      mimeType: asset.mimeType,
      missingMessage: 'Attachment file is missing from storage'
    });

    return {
      filePath: resolved.filePath,
      stream: resolved.stream,
      presignedUrl: resolved.presignedUrl || null,
      mimeType: asset.mimeType,
      originalName: asset.originalName,
      size: resolved.size !== null && resolved.size !== undefined ? resolved.size : asset.size
    };
  }

  async respondToChangeOrderViaToken(token, changeOrderId, { decision, responseNotes = '', clientName = '' }) {
    const project = await this._getAuthorizedProjectByToken(token);

    if (!mongoose.Types.ObjectId.isValid(changeOrderId)) {
      const error = new Error('Invalid change order ID format');
      error.statusCode = 400;
      throw error;
    }

    const normalizedDecision = normalizeChangeOrderDecision(decision);

    if (!normalizedDecision) {
      const error = new Error("Decision must be either 'APPROVED' or 'REJECTED'");
      error.statusCode = 400;
      throw error;
    }

    const changeOrder = await ChangeOrder.findOne({
      _id: changeOrderId,
      projectId: project._id
    });

    if (!changeOrder) {
      const error = new Error('Change Order not found for this project');
      error.statusCode = 404;
      throw error;
    }

    if (changeOrder.status !== 'AWAITING_APPROVAL') {
      const error = new Error(`Change Order has already been ${changeOrder.status.toLowerCase()}`);
      error.statusCode = 400;
      throw error;
    }

    const reviewerName = String(clientName || project.agreement?.clientName || 'Client Reviewer').trim();

    changeOrder.status = normalizedDecision;
    changeOrder.respondedBy = null;
    changeOrder.respondedByName = reviewerName;
    changeOrder.respondedAt = new Date();
    changeOrder.responseNotes = String(responseNotes || '').trim();
    await changeOrder.save();
    realtimeService.emitToProject(project._id, 'change_order', {
      changeOrderId: changeOrder._id,
      status: changeOrder.status
    });

    let previousDeadline = null;
    let newDeadline = null;
    let deadlineInitializedFromApproval = false;
    const impactDays = Number(changeOrder.deadlineImpactDays || 0);
    if (normalizedDecision === 'APPROVED' && impactDays > 0 && typeof project.save === 'function') {
      if (project.deadline) {
        previousDeadline = new Date(project.deadline);
        newDeadline = new Date(previousDeadline.getTime() + impactDays * 86400000);
      } else {
        deadlineInitializedFromApproval = true;
        newDeadline = new Date(Date.now() + impactDays * 86400000);
      }
      project.deadline = newDeadline;
      await project.save();
    }

    await notificationService.notifyStaff({
      type: 'CHANGE_ORDER_RESPONDED',
      title: `Change Order ${normalizedDecision}: ${changeOrder.title}`,
      message: `${reviewerName} marked "${changeOrder.title}" as ${normalizedDecision} via client review link.`,
      relatedProjectId: project._id,
      workspaceId: project.workspaceId?._id || project.workspaceId || null
    });

    if (normalizedDecision === 'APPROVED') {
      const assignments = await Assignment.find({ projectId: project._id }).select('assignedTo');
      for (const assign of assignments || []) {
        await notificationService.createNotification({
          recipientId: assign.assignedTo,
          type: 'CHANGE_ORDER_RESPONDED',
          title: `Additional Work Approved: ${changeOrder.title}`,
          message: `Client approved "${changeOrder.title}". You may now execute the approved scope changes.`,
          relatedProjectId: project._id
        });
      }
    }

    if (mongoose.connection.readyState === 1 && changeOrder.createdBy) {
      try {
        const creator = await User.findById(changeOrder.createdBy).select('email name');
        if (creator?.email) {
          await emailService.sendChangeOrderDecisionEmail({
            to: creator.email,
            recipientName: creator.name,
            projectName: project.name,
            title: changeOrder.title,
            decision: normalizedDecision,
            respondedByName: reviewerName,
            currency: changeOrder.currency || 'INR',
            revisedPrice: changeOrder.revisedProjectPrice
          });
        }
      } catch (err) {
        // Non-blocking email dispatch
      }
    }

    await ActivityLog.create({
      actorId: null,
      actorName: reviewerName,
      projectId: project._id,
      workspaceId: project.workspaceId?._id || project.workspaceId || null,
      action: normalizedDecision === 'APPROVED' ? 'CHANGE_ORDER_APPROVED' : 'CHANGE_ORDER_REJECTED',
      entityType: 'CHANGE_ORDER',
      entityId: changeOrder._id,
      metadata: {
        viaReviewLink: true,
        title: changeOrder.title,
        additionalAmount: changeOrder.additionalAmount,
        revisedProjectPrice: changeOrder.revisedProjectPrice,
        decision: normalizedDecision,
        responseNotes: changeOrder.responseNotes,
        ...(newDeadline ? { previousDeadline, newDeadline, deadlineImpactDays: impactDays, deadlineInitializedFromApproval } : {})
      }
    });

    return changeOrder;
  }

  async approveDeliverableViaToken(token, deliverableId, { clientName = '' } = {}) {
    const project = await this._getAuthorizedProjectByToken(token);

    if (!mongoose.Types.ObjectId.isValid(deliverableId)) {
      const error = new Error('Invalid deliverable ID format');
      error.statusCode = 400;
      throw error;
    }

    const deliverable = await Deliverable.findOne({
      _id: deliverableId,
      projectId: project._id,
      reviewStatus: { $ne: 'PENDING_INTERNAL_REVIEW' }
    });

    if (!deliverable) {
      const error = new Error('Deliverable not found or not available for client approval');
      error.statusCode = 404;
      throw error;
    }

    const reviewerName = String(clientName || project.agreement?.clientName || 'Client Reviewer').trim();

    deliverable.reviewStatus = 'APPROVED';
    deliverable.approvedBy = null;
    deliverable.approvedByName = reviewerName;
    deliverable.approvedAt = new Date();
    await deliverable.save();

    const allDeliverables = await Deliverable.find({
      projectId: project._id,
      reviewStatus: { $ne: 'PENDING_INTERNAL_REVIEW' }
    }).select('parentDeliverableId version reviewStatus createdAt');

    const latestTracks = getLatestDeliverablePerTrack(allDeliverables);
    const allApproved =
      latestTracks.length > 0 && latestTracks.every((d) => d.reviewStatus === 'APPROVED');

    if (
      allApproved &&
      project.status === PROJECT_STATUSES.OWNER_REVIEW &&
      isValidTransition(project.status, PROJECT_STATUSES.APPROVED)
    ) {
      project.status = PROJECT_STATUSES.APPROVED;
      await project.save();
    }

    const assignments = await Assignment.find({ projectId: project._id }).select('assignedTo');
    for (const assign of assignments || []) {
      await notificationService.createNotification({
        recipientId: assign.assignedTo,
        type: 'DELIVERABLE_APPROVED',
        title: `Deliverable Approved: ${deliverable.title}`,
        message: `${reviewerName} approved version ${deliverable.version} of ${deliverable.title}!`,
        relatedProjectId: project._id
      });
    }

    await notificationService.notifyStaff({
      type: 'DELIVERABLE_APPROVED',
      title: `Client Final Approval: ${project.name}`,
      message: `${reviewerName} approved ${deliverable.title} (v${deliverable.version}) via review portal.`,
      relatedProjectId: project._id,
      workspaceId: project.workspaceId?._id || project.workspaceId || null
    });

    await ActivityLog.create({
      actorId: null,
      actorName: reviewerName,
      projectId: project._id,
      workspaceId: project.workspaceId?._id || project.workspaceId || null,
      action: 'DELIVERABLE_APPROVED',
      entityType: 'DELIVERABLE',
      entityId: deliverable._id,
      metadata: {
        viaReviewLink: true,
        title: deliverable.title,
        version: deliverable.version,
        approvedByName: reviewerName,
        approvedAt: deliverable.approvedAt
      }
    });

    return deliverable;
  }

  async acceptAgreementViaToken(token, { clientName = '' } = {}) {
    const project = await this._getAuthorizedProjectByToken(token);
    const reviewerName = String(clientName || project.agreement?.clientName || 'Client Reviewer').trim();
    const now = new Date();
    const currentAgreement =
      project.agreement && typeof project.agreement.toObject === 'function'
        ? project.agreement.toObject()
        : { ...(project.agreement || {}) };
    const beforeAccepted = Boolean(currentAgreement.clientAccepted);

    project.agreement = {
      ...currentAgreement,
      agreedAt: currentAgreement.agreedAt || now,
      lockedAt: currentAgreement.lockedAt || now,
      lockedByName: currentAgreement.lockedByName || reviewerName,
      clientAccepted: true,
      clientAcceptedAt: now,
      clientAcceptedByName: reviewerName
    };
    await project.save();

    await notificationService.notifyStaff({
      type: 'STATUS_CHANGED',
      title: `Agreement Accepted: ${project.name}`,
      message: `${reviewerName} accepted and locked the commercial agreement via the client review portal.`,
      relatedProjectId: project._id,
      workspaceId: project.workspaceId?._id || project.workspaceId || null
    });

    await ActivityLog.create({
      actorId: null,
      actorName: reviewerName,
      projectId: project._id,
      workspaceId: project.workspaceId?._id || project.workspaceId || null,
      action: 'AGREEMENT_ACCEPTED',
      entityType: 'PROJECT',
      entityId: project._id,
      metadata: {
        viaReviewLink: true,
        diff: {
          clientAccepted: { before: beforeAccepted, after: true },
          lockedAt: { before: currentAgreement.lockedAt || null, after: project.agreement.lockedAt }
        },
        clientAcceptedByName: reviewerName
      }
    });

    return project.agreement;
  }

  async getOriginalAssetStream(token, deliverableId) {
    const project = await this._getAuthorizedProjectByToken(token);

    if (!mongoose.Types.ObjectId.isValid(deliverableId)) {
      const error = new Error('Invalid deliverable ID format');
      error.statusCode = 400;
      throw error;
    }

    const deliverable = await Deliverable.findOne({
      _id: deliverableId,
      projectId: project._id,
      reviewStatus: { $ne: 'PENDING_INTERNAL_REVIEW' }
    }).populate('originalAssetId');

    if (!deliverable || !deliverable.originalAssetId) {
      const error = new Error('Original source image not found for this staged deliverable');
      error.statusCode = 404;
      throw error;
    }

    const asset = deliverable.originalAssetId;
    const resolved = await storageService.resolveDownloadOrStream(asset.storageKey, {
      originalName: asset.originalName,
      disposition: 'inline',
      mimeType: asset.mimeType,
      missingMessage: 'Original source image is missing from storage'
    });

    return {
      filePath: resolved.filePath,
      stream: resolved.stream,
      presignedUrl: resolved.presignedUrl || null,
      mimeType: asset.mimeType,
      originalName: asset.originalName,
      size: resolved.size !== null && resolved.size !== undefined ? resolved.size : asset.size
    };
  }

  async getReviewInvoicePdf(token) {
    const project = await this._getAuthorizedProjectByToken(token);
    const changeOrders = await ChangeOrder.find({ projectId: project._id }).sort({ createdAt: -1 }).lean();
    const buffer = await generateProjectInvoicePdf({
      project,
      changeOrders,
      workspace: project.workspaceId || null
    });
    return {
      buffer,
      filename: `invoice-${project.projectCode || project._id}.pdf`
    };
  }
}

module.exports = new ReviewService();
