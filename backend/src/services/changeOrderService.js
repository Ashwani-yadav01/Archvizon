const crypto = require('crypto');
const mongoose = require('mongoose');
const ChangeOrder = require('../models/ChangeOrder');
const RevisionRequest = require('../models/RevisionRequest');
const Project = require('../models/Project');
const Assignment = require('../models/Assignment');
const ActivityLog = require('../models/ActivityLog');
const { ROLES } = require('../constants/roles');
const notificationService = require('./notificationService');
const emailService = require('./emailService');
const realtimeService = require('./realtimeService');
const User = require('../models/User');
const config = require('../config/env');
const { assertWorkspaceAccess } = require('../utils/workspaceAccess');
const { computeCommercialSummary } = require('../utils/commercialSummary');
const { normalizeChangeOrderDecision } = require('../utils/revisionHelpers');

class ChangeOrderService {
  async getProjectChangeOrders(user, projectId) {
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

    if (user.role === ROLES.VISUALIZATION_ARTIST) {
      const error = new Error('Access denied: Commercial change orders are visible only to studio managers and clients');
      error.statusCode = 403;
      throw error;
    }

    const userId = (user._id || user.id).toString();
    const isOwner = project.ownerId.toString() === userId;
    const isSameOrg = Boolean(
      user.organizationId && project.organizationId && project.organizationId.toString() === user.organizationId.toString()
    );
    if (user.role === ROLES.FIRM_OWNER && !isOwner && !isSameOrg) {
      const error = new Error('Access denied: You do not have permission to view change orders for this project');
      error.statusCode = 403;
      throw error;
    }

    const [changeOrders, revisions] = await Promise.all([
      ChangeOrder.find({ projectId: project._id })
        .populate('createdBy', 'name email role')
        .populate('respondedBy', 'name email role')
        .populate('revisionRequestIds', 'description pinNumber pin assessment additionalCost')
        .sort({ createdAt: -1 })
        .lean(),
      RevisionRequest.find({ projectId: project._id }).lean()
    ]);

    const commercialSummary = computeCommercialSummary(project, revisions, changeOrders);

    return { changeOrders, commercialSummary };
  }

  async createChangeOrder(user, projectId, { title, reason = '', revisionRequestIds = [], additionalAmount, deadlineImpactDays }) {
    if (![ROLES.PROJECT_MANAGER, ROLES.ADMIN].includes(user.role)) {
      const error = new Error('Access denied: Only Project Managers or Admins can create Change Orders');
      error.statusCode = 403;
      throw error;
    }

    if (!mongoose.Types.ObjectId.isValid(projectId)) {
      const error = new Error('Invalid project ID format');
      error.statusCode = 400;
      throw error;
    }

    if (!title || !String(title).trim()) {
      const error = new Error('Change Order title is required');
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

    const validRevisionIds = (Array.isArray(revisionRequestIds) ? revisionRequestIds : []).filter((id) =>
      mongoose.Types.ObjectId.isValid(id)
    );

    let linkedRevisions = [];
    if (validRevisionIds.length > 0) {
      linkedRevisions = await RevisionRequest.find({
        _id: { $in: validRevisionIds },
        projectId: project._id
      });
    }

    const computedAdditionalAmount =
      additionalAmount !== undefined && additionalAmount !== null && additionalAmount !== ''
        ? Number(additionalAmount)
        : linkedRevisions.reduce((sum, rev) => sum + Number(rev.additionalCost || 0), 0);

    if (Number.isNaN(computedAdditionalAmount) || computedAdditionalAmount < 0) {
      const error = new Error('Additional amount must be a non-negative number');
      error.statusCode = 400;
      throw error;
    }

    const computedDeadlineImpact =
      deadlineImpactDays !== undefined && deadlineImpactDays !== null && deadlineImpactDays !== ''
        ? Number(deadlineImpactDays)
        : linkedRevisions.reduce((sum, rev) => sum + Number(rev.deadlineImpactDays || 0), 0);

    if (Number.isNaN(computedDeadlineImpact) || computedDeadlineImpact < 0) {
      const error = new Error('Deadline impact days must be a non-negative number');
      error.statusCode = 400;
      throw error;
    }

    const existingApproved = await ChangeOrder.find({
      projectId: project._id,
      status: 'APPROVED'
    }).select('additionalAmount');

    const priorApprovedSum = (existingApproved || []).reduce(
      (sum, co) => sum + Number(co.additionalAmount || 0),
      0
    );

    const originalProjectPrice = Number(project.agreement?.budget || 0) + priorApprovedSum;
    const revisedProjectPrice = originalProjectPrice + computedAdditionalAmount;
    const currency = project.agreement?.currency || 'INR';

    const changeOrder = new ChangeOrder({
      workspaceId: project.workspaceId || user.workspaceId || null,
      projectId: project._id,
      revisionRequestIds: linkedRevisions.map((r) => r._id),
      title: String(title).trim(),
      reason: String(reason || '').trim(),
      currency,
      originalProjectPrice,
      additionalAmount: computedAdditionalAmount,
      revisedProjectPrice,
      deadlineImpactDays: computedDeadlineImpact,
      status: 'AWAITING_APPROVAL',
      createdBy: user._id || user.id
    });

    await changeOrder.save();

    if (linkedRevisions.length > 0) {
      await RevisionRequest.updateMany(
        { _id: { $in: linkedRevisions.map((r) => r._id) } },
        { $set: { changeOrderId: changeOrder._id } }
      );
    }

    if (project.ownerId) {
      await notificationService.createNotification({
        recipientId: project.ownerId,
        type: 'CHANGE_ORDER_CREATED',
        title: `Additional Work Proposal: ${changeOrder.title}`,
        message: `A Change Order for ${currency} ${computedAdditionalAmount} is awaiting your approval on ${project.name}.`,
        relatedProjectId: project._id
      });

      if (mongoose.connection.readyState === 1) {
        try {
          const ownerUser = await User.findById(project.ownerId).select('email name');
          if (ownerUser?.email) {
            const primaryOrigin = (config.clientUrl || 'http://localhost:3000').split(',')[0].trim().replace(/\/$/, '');
            const reviewUrl = project.reviewToken && project.reviewLinkEnabled ? `${primaryOrigin}/review/${project.reviewToken}` : '';
            await emailService.sendChangeOrderCreatedEmail({
              to: ownerUser.email,
              clientName: project.agreement?.clientName || ownerUser.name,
              projectName: project.name,
              title: changeOrder.title,
              currency,
              originalPrice: originalProjectPrice,
              additionalAmount: computedAdditionalAmount,
              revisedPrice: revisedProjectPrice,
              reviewUrl
            });
          }
        } catch (err) {
          // Non-blocking email dispatch
        }
      }
    }

    await ActivityLog.create({
      actorId: user._id || user.id,
      actorName: user.name || '',
      projectId: project._id,
      workspaceId: project.workspaceId || user.workspaceId || null,
      action: 'CHANGE_ORDER_CREATED',
      entityType: 'CHANGE_ORDER',
      entityId: changeOrder._id,
      metadata: {
        title: changeOrder.title,
        originalProjectPrice,
        additionalAmount: computedAdditionalAmount,
        revisedProjectPrice,
        revisionCount: linkedRevisions.length
      }
    });

    return changeOrder.populate([
      { path: 'createdBy', select: 'name email role' },
      { path: 'revisionRequestIds', select: 'description pinNumber assessment additionalCost' }
    ]);
  }

  async respondToChangeOrder(user, changeOrderId, { decision, responseNotes = '', respondedByName = '' }) {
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

    const changeOrder = await ChangeOrder.findById(changeOrderId).populate('projectId');
    if (!changeOrder) {
      const error = new Error('Change Order not found');
      error.statusCode = 404;
      throw error;
    }

    const project = changeOrder.projectId;
    assertWorkspaceAccess(user, project, 'project');

    const userId = (user._id || user.id).toString();
    const isOwner = project.ownerId.toString() === userId;
    const isSameOrg = Boolean(
      user.organizationId && project.organizationId && project.organizationId.toString() === user.organizationId.toString()
    );
    if (!isOwner && !isSameOrg && user.role !== ROLES.ADMIN) {
      const error = new Error('Access denied: Only the client owner or admin can approve or decline a Change Order');
      error.statusCode = 403;
      throw error;
    }

    if (changeOrder.status !== 'AWAITING_APPROVAL') {
      const error = new Error(`Change Order has already been ${changeOrder.status.toLowerCase()}`);
      error.statusCode = 400;
      throw error;
    }

    changeOrder.status = normalizedDecision;
    changeOrder.respondedBy = user._id || user.id;
    changeOrder.respondedByName = String(respondedByName || user.name || 'Client').trim();
    changeOrder.respondedAt = new Date();
    changeOrder.responseNotes = String(responseNotes || '').trim();
    await changeOrder.save();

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
      message: `${changeOrder.respondedByName} marked "${changeOrder.title}" as ${normalizedDecision}.`,
      relatedProjectId: project._id,
      workspaceId: project.workspaceId || user.workspaceId || null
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
            respondedByName: changeOrder.respondedByName,
            currency: changeOrder.currency || 'INR',
            revisedPrice: changeOrder.revisedProjectPrice
          });
        }
      } catch (err) {
        // Non-blocking email dispatch
      }
    }

    await ActivityLog.create({
      actorId: user._id || user.id,
      actorName: changeOrder.respondedByName,
      projectId: project._id,
      workspaceId: project.workspaceId || user.workspaceId || null,
      action: normalizedDecision === 'APPROVED' ? 'CHANGE_ORDER_APPROVED' : 'CHANGE_ORDER_REJECTED',
      entityType: 'CHANGE_ORDER',
      entityId: changeOrder._id,
      metadata: {
        title: changeOrder.title,
        additionalAmount: changeOrder.additionalAmount,
        revisedProjectPrice: changeOrder.revisedProjectPrice,
        decision: normalizedDecision,
        responseNotes: changeOrder.responseNotes,
        ...(newDeadline ? { previousDeadline, newDeadline, deadlineImpactDays: impactDays, deadlineInitializedFromApproval } : {})
      }
    });

    return changeOrder.populate([
      { path: 'createdBy', select: 'name email role' },
      { path: 'respondedBy', select: 'name email role' },
      { path: 'revisionRequestIds', select: 'description pinNumber assessment additionalCost' }
    ]);
  }

  async recordPayment(user, changeOrderId, { paymentStatus = 'PAID', paymentMethod = 'BANK_TRANSFER', paymentReference = '' } = {}) {
    if (![ROLES.ADMIN, ROLES.PROJECT_MANAGER].includes(user.role)) {
      const error = new Error('Access denied: Only Project Managers or Admins can update payment status');
      error.statusCode = 403;
      throw error;
    }
    if (!mongoose.Types.ObjectId.isValid(changeOrderId)) {
      const error = new Error('Invalid change order ID format');
      error.statusCode = 400;
      throw error;
    }
    const validStatuses = ['UNPAID', 'PENDING', 'PAID', 'WAIVED'];
    const normalizedStatus = String(paymentStatus).trim().toUpperCase();
    if (!validStatuses.includes(normalizedStatus)) {
      const error = new Error(`Invalid paymentStatus. Must be one of: ${validStatuses.join(', ')}`);
      error.statusCode = 400;
      throw error;
    }

    const changeOrder = await ChangeOrder.findById(changeOrderId).populate('projectId');
    if (!changeOrder) {
      const error = new Error('Change Order not found');
      error.statusCode = 404;
      throw error;
    }

    const project = changeOrder.projectId;
    assertWorkspaceAccess(user, project, 'project');

    changeOrder.paymentStatus = normalizedStatus;
    changeOrder.paymentMethod = String(paymentMethod || '').trim();
    changeOrder.paymentReference = String(paymentReference || '').trim();
    changeOrder.paidAt = normalizedStatus === 'PAID' ? new Date() : null;
    if (!changeOrder.invoiceNumber && normalizedStatus === 'PAID') {
      changeOrder.invoiceNumber = `INV-${project.projectCode || 'AV'}-${String(changeOrder._id).slice(-5).toUpperCase()}`;
    }
    await changeOrder.save();

    realtimeService.emitToProject(project._id, 'change_order', {
      changeOrderId: changeOrder._id,
      paymentStatus: changeOrder.paymentStatus
    });

    await ActivityLog.create({
      actorId: user._id || user.id,
      actorName: user.name || '',
      projectId: project._id,
      workspaceId: project.workspaceId || user.workspaceId || null,
      action: 'CHANGE_ORDER_PAYMENT_UPDATED',
      entityType: 'CHANGE_ORDER',
      entityId: changeOrder._id,
      metadata: {
        paymentStatus: changeOrder.paymentStatus,
        paymentMethod: changeOrder.paymentMethod,
        paymentReference: changeOrder.paymentReference
      }
    });

    return changeOrder;
  }

  async createStripeCheckoutSession(user, changeOrderId, { successUrl = '', cancelUrl = '' } = {}) {
    if (!config.stripe?.secretKey) {
      const error = new Error('Online Stripe checkout is not configured on this server (STRIPE_SECRET_KEY missing). Use manual invoice payment tracking instead.');
      error.statusCode = 501;
      throw error;
    }
    if (!mongoose.Types.ObjectId.isValid(changeOrderId)) {
      const error = new Error('Invalid change order ID format');
      error.statusCode = 400;
      throw error;
    }

    const changeOrder = await ChangeOrder.findById(changeOrderId).populate('projectId');
    if (!changeOrder) {
      const error = new Error('Change Order not found');
      error.statusCode = 404;
      throw error;
    }

    const project = changeOrder.projectId;
    assertWorkspaceAccess(user, project, 'project');

    if (changeOrder.status !== 'APPROVED') {
      const error = new Error('Change Order must be approved before initiating payment');
      error.statusCode = 400;
      throw error;
    }

    const primaryOrigin = (config.clientUrl || 'http://localhost:3000').split(',')[0].trim().replace(/\/$/, '');
    const resolvedSuccess = successUrl || `${primaryOrigin}/projects/${project._id}?payment=success`;
    const resolvedCancel = cancelUrl || `${primaryOrigin}/projects/${project._id}?payment=cancelled`;
    const amountMinor = Math.round(Number(changeOrder.additionalAmount || 0) * 100);

    const params = new URLSearchParams();
    params.set('mode', 'payment');
    params.set('success_url', resolvedSuccess);
    params.set('cancel_url', resolvedCancel);
    params.set('line_items[0][price_data][currency]', String(changeOrder.currency || 'INR').toLowerCase());
    params.set('line_items[0][price_data][product_data][name]', `${project.projectCode} — ${changeOrder.title}`);
    params.set('line_items[0][price_data][unit_amount]', String(amountMinor));
    params.set('line_items[0][quantity]', '1');
    params.set('metadata[changeOrderId]', changeOrder._id.toString());
    params.set('metadata[projectId]', project._id.toString());

    const stripeRes = await fetch('https://api.stripe.com/v1/checkout/sessions', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${config.stripe.secretKey}`,
        'Content-Type': 'application/x-www-form-urlencoded'
      },
      body: params.toString()
    });
    const session = await stripeRes.json();
    if (!stripeRes.ok) {
      const error = new Error(session?.error?.message || 'Stripe checkout initialization failed');
      error.statusCode = 502;
      throw error;
    }

    changeOrder.paymentStatus = 'PENDING';
    changeOrder.stripeSessionId = session.id;
    await changeOrder.save();

    return {
      sessionId: session.id,
      checkoutUrl: session.url
    };
  }

  async handleStripeWebhook(rawBody, signatureHeader) {
    if (!config.stripe?.webhookSecret) {
      const error = new Error('Stripe webhook secret is not configured');
      error.statusCode = 501;
      throw error;
    }
    if (!rawBody || !signatureHeader) {
      const error = new Error('Missing webhook payload or Stripe-Signature header');
      error.statusCode = 400;
      throw error;
    }

    const parts = Object.fromEntries(
      String(signatureHeader)
        .split(',')
        .map((pair) => pair.split('='))
        .filter((p) => p.length === 2)
    );
    const timestamp = parts.t;
    const expectedSig = parts.v1;
    if (!timestamp || !expectedSig) {
      const error = new Error('Invalid Stripe-Signature header format');
      error.statusCode = 400;
      throw error;
    }

    const payloadString = Buffer.isBuffer(rawBody) ? rawBody.toString('utf8') : String(rawBody);
    const computed = crypto
      .createHmac('sha256', config.stripe.webhookSecret)
      .update(`${timestamp}.${payloadString}`)
      .digest('hex');

    const computedBuf = Buffer.from(computed, 'utf8');
    const expectedBuf = Buffer.from(expectedSig, 'utf8');
    if (computedBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(computedBuf, expectedBuf)) {
      const error = new Error('Invalid Stripe webhook signature');
      error.statusCode = 400;
      throw error;
    }

    const event = JSON.parse(payloadString);
    if (event.type === 'checkout.session.completed') {
      const session = event.data?.object || {};
      const coId = session.metadata?.changeOrderId;
      if (coId && mongoose.Types.ObjectId.isValid(coId)) {
        const co = await ChangeOrder.findById(coId);
        if (co) {
          co.paymentStatus = 'PAID';
          co.paymentMethod = 'STRIPE';
          co.paymentReference = session.payment_intent || session.id || '';
          co.paidAt = new Date();
          await co.save();
          realtimeService.emitToProject(co.projectId, 'change_order', {
            changeOrderId: co._id,
            paymentStatus: 'PAID'
          });
        }
      }
    }

    return { received: true, type: event.type };
  }
}

module.exports = new ChangeOrderService();
