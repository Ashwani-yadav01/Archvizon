const mongoose = require('mongoose');
const RevisionRequest = require('../models/RevisionRequest');
const Deliverable = require('../models/Deliverable');
const Project = require('../models/Project');
const Assignment = require('../models/Assignment');
const ActivityLog = require('../models/ActivityLog');
const ChangeOrder = require('../models/ChangeOrder');
const User = require('../models/User');
const { ROLES } = require('../constants/roles');
const { PROJECT_STATUSES, isValidTransition } = require('../constants/projectStatuses');
const notificationService = require('./notificationService');
const emailService = require('./emailService');
const realtimeService = require('./realtimeService');
const { assertWorkspaceAccess } = require('../utils/workspaceAccess');
const { resolveRevisionPin, getLatestDeliverablePerTrack, evaluateRevisionRoundLimit } = require('../utils/revisionHelpers');

class RevisionService {
  /**
   * Helper to verify project access
   */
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
    const isStaff = user.role === ROLES.ADMIN || user.role === ROLES.PROJECT_MANAGER;

    if (user.accountType === 'EXTERNAL_CLIENT' && !isInvitedClient && !isOwner) {
      const error = new Error('Access denied: You were not invited to this project');
      error.statusCode = 403;
      throw error;
    }

    if (user.role === ROLES.FIRM_OWNER && !isOwner && !isSameOrg && !isInvitedClient) {
      const error = new Error('Access denied: You do not have permission to access this project');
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

    return project;
  }

  /**
   * Firm Owner or PM requests revisions on a specific deliverable (supports optional pin coordinates)
   */
  async requestRevision(user, deliverableId, { description, pin = null }) {
    if (!mongoose.Types.ObjectId.isValid(deliverableId)) {
      const error = new Error('Invalid deliverable ID format');
      error.statusCode = 400;
      throw error;
    }

    if (!description || !description.trim()) {
      const error = new Error('Revision description explaining required changes is required');
      error.statusCode = 400;
      throw error;
    }

    const { normalizedPin, pinNumber } = await resolveRevisionPin(deliverableId, pin);

    const deliverable = await Deliverable.findById(deliverableId).populate('projectId');
    if (!deliverable) {
      const error = new Error('Deliverable not found');
      error.statusCode = 404;
      throw error;
    }

    const project = deliverable.projectId;
    assertWorkspaceAccess(user, project, 'project');
    const userId = (user._id || user.id).toString();
    const isOwner = project.ownerId.toString() === userId;
    const isSameOrg = Boolean(
      user.organizationId && project.organizationId && project.organizationId.toString() === user.organizationId.toString()
    );

    if (!isOwner && !isSameOrg && user.role !== ROLES.ADMIN && user.role !== ROLES.PROJECT_MANAGER) {
      const error = new Error('Access denied: Only the firm owner or project manager can request revisions');
      error.statusCode = 403;
      throw error;
    }

    if (deliverable.reviewStatus === 'PENDING_INTERNAL_REVIEW' && user.role === ROLES.FIRM_OWNER) {
      const error = new Error('Cannot request revision on internal quality draft');
      error.statusCode = 400;
      throw error;
    }

    // Evaluate included revision rounds limit
    const limitResult = await evaluateRevisionRoundLimit(project, deliverable._id);

    // Create RevisionRequest
    const revision = new RevisionRequest({
      deliverableId: deliverable._id,
      projectId: project._id,
      workspaceId: project.workspaceId || user.workspaceId || null,
      requestedBy: user._id || user.id,
      requestedByName: user.name || '',
      description: description.trim(),
      ...(normalizedPin ? { pin: normalizedPin, pinNumber } : {}),
      assessment: limitResult.assessment,
      additionalCost: limitResult.additionalCost,
      assessmentReason: limitResult.assessmentReason,
      exceededIncludedRounds: limitResult.exceededIncludedRounds,
      status: 'OPEN'
    });

    await revision.save();
    realtimeService.emitToProject(project._id, 'revision', {
      revisionId: revision._id,
      deliverableId: deliverable._id
    });

    // Update deliverable status to REVISION_REQUESTED
    deliverable.reviewStatus = 'REVISION_REQUESTED';
    await deliverable.save();

    // If project is in OWNER_REVIEW, advance status to REVISION_REQUESTED
    if (project.status === PROJECT_STATUSES.OWNER_REVIEW && isValidTransition(project.status, PROJECT_STATUSES.REVISION_REQUESTED)) {
      project.status = PROJECT_STATUSES.REVISION_REQUESTED;
      await project.save();
    }

    // Notify Project Managers & Admins ONLY (PM must assess scope before notifying artists)
    await notificationService.notifyStaff({
      type: 'REVISION_REQUESTED',
      title: `Revision Request (PM Review Needed): ${project.name}`,
      message: `${user.name || 'Client'} requested changes on ${deliverable.title} (v${deliverable.version}): "${description.trim().slice(0, 100)}"`,
      relatedProjectId: project._id,
      workspaceId: project.workspaceId || user.workspaceId || null
    });

    if (mongoose.connection.readyState === 1 && emailService.isConfigured()) {
      try {
        const pmFilter = { role: { $in: [ROLES.PROJECT_MANAGER, ROLES.ADMIN] }, accountStatus: 'ACTIVE' };
        if (project.workspaceId || user.workspaceId) {
          pmFilter.workspaceId = project.workspaceId || user.workspaceId;
        }
        const staff = await User.find(pmFilter).select('email name').lean();
        for (const member of staff || []) {
          if (member.email) {
            await emailService.sendRevisionSubmittedToPmEmail({
              to: member.email,
              pmName: member.name,
              clientName: user.name || 'Client',
              clientEmail: user.email || '',
              projectName: project.name,
              projectCode: project.projectCode,
              deliverableTitle: deliverable.title,
              version: deliverable.version,
              description: description.trim(),
              pinLabel: normalizedPin?.locationLabel || '',
              viaReviewLink: false
            });
          }
        }
      } catch (err) {
        // Non-blocking email dispatch
      }
    }

    await ActivityLog.create({
      actorId: user._id || user.id,
      actorName: user.name || '',
      projectId: project._id,
      workspaceId: project.workspaceId || user.workspaceId || null,
      action: 'REVISION_REQUESTED',
      entityType: 'REVISION',
      entityId: revision._id,
      metadata: {
        deliverableId: deliverable._id,
        deliverableTitle: deliverable.title,
        version: deliverable.version,
        description: description.trim(),
        ...(normalizedPin ? { pin: normalizedPin, pinNumber } : {})
      }
    });

    return revision.populate([
      { path: 'deliverableId', select: 'title version deliverableType' },
      { path: 'requestedBy', select: 'name email role' }
    ]);
  }

  /**
   * Get revisions for a deliverable
   */
  async getDeliverableRevisions(user, deliverableId) {
    if (!mongoose.Types.ObjectId.isValid(deliverableId)) {
      const error = new Error('Invalid deliverable ID format');
      error.statusCode = 400;
      throw error;
    }

    const deliverable = await Deliverable.findById(deliverableId);
    if (!deliverable) {
      const error = new Error('Deliverable not found');
      error.statusCode = 404;
      throw error;
    }

    await this._verifyProjectAccess(user, deliverable.projectId);

    const revisions = await RevisionRequest.find({ deliverableId })
      .populate('requestedBy', 'name email role')
      .populate('assessedBy', 'name email role')
      .populate('changeOrderId', 'title status additionalAmount')
      .populate('response.respondedBy', 'name email role')
      .sort({ createdAt: -1 })
      .lean();

    if (user.role === ROLES.VISUALIZATION_ARTIST) {
      return revisions.filter((rev) => {
        if (rev.assessment === 'PENDING') return false;
        if (rev.assessment === 'ADDITIONAL_WORK') {
          return rev.changeOrderId?.status === 'APPROVED';
        }
        return true;
      });
    }

    return revisions;
  }

  /**
   * Get all revisions for a project
   */
  async getProjectRevisions(user, projectId) {
    await this._verifyProjectAccess(user, projectId);

    const revisions = await RevisionRequest.find({ projectId })
      .populate('deliverableId', 'title version deliverableType')
      .populate('requestedBy', 'name email role')
      .populate('assessedBy', 'name email role')
      .populate('changeOrderId', 'title status additionalAmount')
      .populate('response.respondedBy', 'name email role')
      .sort({ createdAt: -1 })
      .lean();

    if (user.role === ROLES.VISUALIZATION_ARTIST) {
      return revisions.filter((rev) => {
        if (rev.assessment === 'PENDING') return false;
        if (rev.assessment === 'ADDITIONAL_WORK') {
          return rev.changeOrderId?.status === 'APPROVED';
        }
        return true;
      });
    }

    return revisions;
  }

  /**
   * Studio PM / Admin classifies a revision request against project scope
   */
  async assessRevision(user, revisionId, { assessment, additionalCost = 0, deadlineImpactDays = 0, assessmentReason = '' }) {
    if (![ROLES.PROJECT_MANAGER, ROLES.ADMIN].includes(user.role)) {
      const error = new Error('Access denied: Only Project Managers or Admins can classify revision requests');
      error.statusCode = 403;
      throw error;
    }

    if (!mongoose.Types.ObjectId.isValid(revisionId)) {
      const error = new Error('Invalid revision ID format');
      error.statusCode = 400;
      throw error;
    }

    const validAssessments = ['INCLUDED', 'ADDITIONAL_WORK', 'STUDIO_CORRECTION'];
    if (!validAssessments.includes(assessment)) {
      const error = new Error(`Invalid assessment '${assessment}'. Must be one of: ${validAssessments.join(', ')}`);
      error.statusCode = 400;
      throw error;
    }

    const parsedCost = Number(additionalCost || 0);
    const parsedDays = Number(deadlineImpactDays || 0);
    if (Number.isNaN(parsedCost) || parsedCost < 0) {
      const error = new Error('Additional cost must be a non-negative number');
      error.statusCode = 400;
      throw error;
    }
    if (Number.isNaN(parsedDays) || parsedDays < 0) {
      const error = new Error('Deadline impact days must be a non-negative number');
      error.statusCode = 400;
      throw error;
    }

    const revision = await RevisionRequest.findById(revisionId).populate('projectId deliverableId');
    if (!revision) {
      const error = new Error('Revision request not found');
      error.statusCode = 404;
      throw error;
    }

    const project = revision.projectId;
    assertWorkspaceAccess(user, project, 'project');

    revision.assessment = assessment;
    revision.additionalCost = assessment === 'ADDITIONAL_WORK' ? parsedCost : 0;
    revision.deadlineImpactDays = parsedDays;
    revision.assessedBy = user._id || user.id;
    revision.assessedAt = new Date();
    revision.assessmentReason = String(assessmentReason || '').trim();

    await revision.save();
    realtimeService.emitToProject(project._id, 'revision', {
      revisionId: revision._id,
      deliverableId: revision.deliverableId?._id || revision.deliverableId || null
    });

    if (project.ownerId) {
      await notificationService.createNotification({
        recipientId: project.ownerId,
        type: 'REVISION_ASSESSED',
        title: `Revision Scope Assessed: ${project.name}`,
        message: `Revision on ${revision.deliverableId?.title || 'deliverable'} classified as ${assessment.replace(/_/g, ' ')}.`,
        relatedProjectId: project._id
      });
    }

    // Notify assigned artists ONLY when revision is approved as in-scope (INCLUDED or STUDIO_CORRECTION)
    if (['INCLUDED', 'STUDIO_CORRECTION'].includes(assessment)) {
      const assignments = await Assignment.find({ projectId: project._id }).select('assignedTo');
      for (const assign of assignments || []) {
        await notificationService.createNotification({
          recipientId: assign.assignedTo,
          type: 'REVISION_REQUESTED',
          title: `Approved Revision Task: ${revision.deliverableId?.title || project.name}`,
          message: `PM approved a ${assessment.replace(/_/g, ' ').toLowerCase()} revision: "${(revision.description || '').slice(0, 100)}"`,
          relatedProjectId: project._id
        });
      }
    }

    await ActivityLog.create({
      actorId: user._id || user.id,
      actorName: user.name || '',
      projectId: project._id,
      workspaceId: project.workspaceId || user.workspaceId || null,
      action: 'REVISION_ASSESSED',
      entityType: 'REVISION',
      entityId: revision._id,
      metadata: {
        assessment,
        additionalCost: revision.additionalCost,
        deadlineImpactDays: revision.deadlineImpactDays,
        assessmentReason: revision.assessmentReason
      }
    });

    return revision.populate([
      { path: 'deliverableId', select: 'title version deliverableType' },
      { path: 'requestedBy', select: 'name email role' },
      { path: 'assessedBy', select: 'name email role' },
      { path: 'response.respondedBy', select: 'name email role' }
    ]);
  }

  /**
   * Staff or Artist responds to revision request
   */
  async respondToRevision(user, revisionId, { responseMessage, status = 'RESOLVED' }) {
    if (!mongoose.Types.ObjectId.isValid(revisionId)) {
      const error = new Error('Invalid revision ID format');
      error.statusCode = 400;
      throw error;
    }

    if (!responseMessage || !responseMessage.trim()) {
      const error = new Error('Response message is required');
      error.statusCode = 400;
      throw error;
    }

    const revision = await RevisionRequest.findById(revisionId).populate('projectId deliverableId');
    if (!revision) {
      const error = new Error('Revision request not found');
      error.statusCode = 404;
      throw error;
    }

    const project = revision.projectId;
    assertWorkspaceAccess(user, project, 'project');
    const userId = (user._id || user.id).toString();
    const isStaff = user.role === ROLES.ADMIN || user.role === ROLES.PROJECT_MANAGER;

    if (!isStaff) {
      const isAssigned = await Assignment.exists({ projectId: project._id, assignedTo: userId });
      if (!isAssigned) {
        const error = new Error('Access denied: You must be assigned to this project to respond to revisions');
        error.statusCode = 403;
        throw error;
      }

      if (revision.assessment === 'PENDING') {
        const error = new Error('Access denied: Revision request must be assessed by a Project Manager before artist execution');
        error.statusCode = 403;
        throw error;
      }

      if (revision.assessment === 'ADDITIONAL_WORK') {
        const co = revision.changeOrderId ? await ChangeOrder.findById(revision.changeOrderId).select('status') : null;
        if (!co || co.status !== 'APPROVED') {
          const error = new Error('Access denied: Additional work requests cannot be executed until the client approves the Change Order');
          error.statusCode = 403;
          throw error;
        }
      }
    }

    revision.response = {
      message: responseMessage.trim(),
      respondedBy: user._id || user.id,
      respondedAt: new Date()
    };
    revision.status = status || 'RESOLVED';

    await revision.save();
    realtimeService.emitToProject(project._id, 'revision', {
      revisionId: revision._id,
      deliverableId: revision.deliverableId?._id || revision.deliverableId || null
    });

    // Notify firm owner of response
    await notificationService.createNotification({
      recipientId: project.ownerId,
      type: 'REVISION_RESPONDED',
      title: `Revision Responded: ${revision.deliverableId?.title || 'Deliverable'}`,
      message: `The visualization team addressed your revision: "${responseMessage.trim().slice(0, 100)}..."`,
      relatedProjectId: project._id
    });

    await ActivityLog.create({
      actorId: user._id || user.id,
      projectId: project._id,
      workspaceId: project.workspaceId || user.workspaceId || null,
      action: 'REVISION_RESPONDED',
      entityType: 'REVISION',
      entityId: revision._id,
      metadata: {
        deliverableId: revision.deliverableId?._id,
        status: revision.status,
        response: responseMessage.trim()
      }
    });

    return revision.populate([
      { path: 'deliverableId', select: 'title version deliverableType' },
      { path: 'requestedBy', select: 'name email role' },
      { path: 'response.respondedBy', select: 'name email role' }
    ]);
  }

  /**
   * Firm Owner approves a deliverable
   */
  async approveDeliverable(user, deliverableId) {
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
    assertWorkspaceAccess(user, project, 'project');
    const userId = (user._id || user.id).toString();
    const isOwner = project.ownerId.toString() === userId;
    const isSameOrg = Boolean(
      user.organizationId && project.organizationId && project.organizationId.toString() === user.organizationId.toString()
    );

    if (!isOwner && !isSameOrg && user.role !== ROLES.ADMIN) {
      const error = new Error('Access denied: Only the firm owner can approve deliverables');
      error.statusCode = 403;
      throw error;
    }

    if (deliverable.reviewStatus === 'PENDING_INTERNAL_REVIEW') {
      const error = new Error('Cannot approve deliverable while under internal quality review');
      error.statusCode = 400;
      throw error;
    }

    deliverable.reviewStatus = 'APPROVED';
    deliverable.approvedBy = user._id || user.id;
    deliverable.approvedAt = new Date();
    await deliverable.save();

    // Check if all latest deliverable tracks for this project are now approved
    const allDeliverables = await Deliverable.find({
      projectId: project._id,
      reviewStatus: { $ne: 'PENDING_INTERNAL_REVIEW' }
    }).select('parentDeliverableId version reviewStatus createdAt');

    const latestTracks = getLatestDeliverablePerTrack(allDeliverables);
    const allApproved = latestTracks.length > 0 && latestTracks.every((d) => d.reviewStatus === 'APPROVED');

    if (allApproved && project.status === PROJECT_STATUSES.OWNER_REVIEW && isValidTransition(project.status, PROJECT_STATUSES.APPROVED)) {
      project.status = PROJECT_STATUSES.APPROVED;
      await project.save();
    }

    // Notify assigned artists
    const assignments = await Assignment.find({ projectId: project._id }).select('assignedTo');
    for (const assign of assignments) {
      await notificationService.createNotification({
        recipientId: assign.assignedTo,
        type: 'DELIVERABLE_APPROVED',
        title: `Deliverable Approved: ${deliverable.title}`,
        message: `Firm Owner approved version ${deliverable.version} of ${deliverable.title}!`,
        relatedProjectId: project._id
      });
    }

    // Notify PMs
    await notificationService.notifyStaff({
      type: 'DELIVERABLE_APPROVED',
      title: `Owner Approval: ${project.name}`,
      message: `${deliverable.title} (v${deliverable.version}) has been officially approved.`,
      relatedProjectId: project._id,
      workspaceId: project.workspaceId || user.workspaceId || null
    });

    await ActivityLog.create({
      actorId: user._id || user.id,
      projectId: project._id,
      workspaceId: project.workspaceId || user.workspaceId || null,
      action: 'DELIVERABLE_APPROVED',
      entityType: 'DELIVERABLE',
      entityId: deliverable._id,
      metadata: {
        title: deliverable.title,
        version: deliverable.version,
        approvedAt: deliverable.approvedAt
      }
    });

    return deliverable.populate([
      { path: 'assetId' },
      { path: 'uploadedBy', select: 'name email role' },
      { path: 'approvedBy', select: 'name email role' }
    ]);
  }

  /**
   * Project Manager marks project as COMPLETED
   * Business rule: "Do not mark a project complete while required deliverables remain unapproved or undelivered."
   */
  async completeProject(user, projectId) {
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

    const isFirmOwner =
      user.role === ROLES.FIRM_OWNER &&
      (project.ownerId?.toString() === (user._id || user.id).toString() ||
        (user.organizationId && project.organizationId && project.organizationId.toString() === user.organizationId.toString()));

    if (user.role !== ROLES.ADMIN && user.role !== ROLES.PROJECT_MANAGER && !isFirmOwner) {
      const error = new Error('Access denied: Only project managers, firm owners, or admins can complete projects');
      error.statusCode = 403;
      throw error;
    }

    // Validation: project must have at least 1 deliverable
    const deliverables = await Deliverable.find({ projectId: project._id });
    if (deliverables.length === 0) {
      const error = new Error('Cannot complete project: No deliverables have been uploaded or produced');
      error.statusCode = 400;
      throw error;
    }

    // Validation: All latest deliverable tracks must be approved
    const latestTracks = getLatestDeliverablePerTrack(deliverables);
    const unapproved = latestTracks.filter((d) => d.reviewStatus !== 'APPROVED');
    if (unapproved.length > 0) {
      const error = new Error(`Cannot complete project: ${unapproved.length} deliverable(s) remain unapproved`);
      error.statusCode = 400;
      throw error;
    }

    if (!isValidTransition(project.status, PROJECT_STATUSES.COMPLETED)) {
      const error = new Error(`Invalid status transition from '${project.status}' to 'COMPLETED'`);
      error.statusCode = 400;
      throw error;
    }

    project.status = PROJECT_STATUSES.COMPLETED;
    await project.save();

    // Notify firm owner of final completion
    await notificationService.createNotification({
      recipientId: project.ownerId,
      type: 'STATUS_CHANGED',
      title: `Project Completed: ${project.name}`,
      message: `All deliverables have been approved and the project is officially marked complete. High-resolution files are available in your portal.`,
      relatedProjectId: project._id
    });

    await ActivityLog.create({
      actorId: user._id || user.id,
      projectId: project._id,
      workspaceId: project.workspaceId || user.workspaceId || null,
      action: 'PROJECT_COMPLETED',
      entityType: 'PROJECT',
      entityId: project._id,
      metadata: {
        totalDeliverables: deliverables.length
      }
    });

    return project;
  }
}

module.exports = new RevisionService();
