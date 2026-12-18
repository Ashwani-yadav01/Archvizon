const RevisionRequest = require('../models/RevisionRequest');
const { computeCommercialSummary } = require('./commercialSummary');

/**
 * Validate and normalize optional pin coordinates (0-100%) and assign sequential pinNumber.
 */
async function resolveRevisionPin(deliverableId, rawPin) {
  let pinObj = rawPin;
  if (typeof pinObj === 'string') {
    try {
      pinObj = JSON.parse(pinObj);
    } catch (e) {
      pinObj = null;
    }
  }

  if (
    !pinObj ||
    typeof pinObj !== 'object' ||
    pinObj.x === undefined ||
    pinObj.x === null ||
    pinObj.y === undefined ||
    pinObj.y === null
  ) {
    return { normalizedPin: undefined, pinNumber: null };
  }

  const px = Number(pinObj.x);
  const py = Number(pinObj.y);
  if (Number.isNaN(px) || Number.isNaN(py) || px < 0 || px > 100 || py < 0 || py > 100) {
    const error = new Error('Pin coordinates (x, y) must be percentages between 0 and 100');
    error.statusCode = 400;
    throw error;
  }

  const normalizedPin = {
    x: Math.round(px * 100) / 100,
    y: Math.round(py * 100) / 100,
    locationLabel: pinObj.locationLabel ? String(pinObj.locationLabel).trim() : ''
  };

  const existingPinCount = await RevisionRequest.countDocuments({
    deliverableId,
    'pin.x': { $ne: null }
  });

  return { normalizedPin, pinNumber: existingPinCount + 1 };
}

/**
 * Given a list of deliverable documents (potentially spanning multiple versions on each track),
 * return only the latest deliverable document per track (parentDeliverableId || _id).
 */
function getLatestDeliverablePerTrack(deliverables = []) {
  if (!Array.isArray(deliverables) || deliverables.length === 0) return [];
  const trackMap = new Map();

  deliverables.forEach((doc, idx) => {
    const trackKey = doc?.parentDeliverableId
      ? doc.parentDeliverableId.toString()
      : doc?._id
        ? doc._id.toString()
        : `__idx_${idx}`;
    const existing = trackMap.get(trackKey);
    const docVersion = Number(doc?.version || 1);
    const existingVersion = existing ? Number(existing?.version || 1) : -1;

    if (!existing || docVersion > existingVersion) {
      trackMap.set(trackKey, doc);
    } else if (docVersion === existingVersion && doc?.createdAt && existing?.createdAt) {
      if (new Date(doc.createdAt).getTime() > new Date(existing.createdAt).getTime()) {
        trackMap.set(trackKey, doc);
      }
    }
  });

  return Array.from(trackMap.values());
}

/**
 * Normalize a Change Order decision string to 'APPROVED', 'REJECTED', or null.
 */
function normalizeChangeOrderDecision(decision) {
  const raw = String(decision || '').trim().toUpperCase();
  if (raw === 'APPROVE' || raw === 'APPROVED') return 'APPROVED';
  if (raw === 'REJECT' || raw === 'REJECTED' || raw === 'DECLINE' || raw === 'DECLINED') return 'REJECTED';
  return null;
}

/**
 * Check whether creating a revision on `deliverableId` exceeds project's includedRevisionRounds.
 */
async function evaluateRevisionRoundLimit(project, deliverableId) {
  const rawIncluded = project?.agreement?.includedRevisionRounds;
  if (rawIncluded === undefined || rawIncluded === null) {
    return {
      exceededIncludedRounds: false,
      assessment: 'PENDING',
      additionalCost: 0,
      assessmentReason: ''
    };
  }

  let existingRevisions = [];
  try {
    const query = RevisionRequest.find({ projectId: project._id });
    if (query && typeof query.select === 'function') {
      const selected = query.select('deliverableId assessment');
      existingRevisions = typeof selected?.lean === 'function' ? await selected.lean() : await selected;
    } else if (query && typeof query.then === 'function') {
      existingRevisions = await query;
    }
  } catch (e) {
    existingRevisions = [];
  }

  const summary = computeCommercialSummary(project, existingRevisions || [], []);
  const targetId = deliverableId.toString();
  const alreadyUsedSameDeliverable = (existingRevisions || []).some((rev) => {
    const revDeliv = (rev.deliverableId?._id || rev.deliverableId || '').toString();
    const assess = rev.assessment || 'PENDING';
    return revDeliv === targetId && assess !== 'STUDIO_CORRECTION' && assess !== 'ADDITIONAL_WORK';
  });

  const exceeded =
    !alreadyUsedSameDeliverable &&
    summary.includedRevisionRounds >= 0 &&
    summary.usedRevisionRounds >= summary.includedRevisionRounds;

  if (!exceeded) {
    return {
      exceededIncludedRounds: false,
      assessment: 'PENDING',
      additionalCost: 0,
      assessmentReason: ''
    };
  }

  return {
    exceededIncludedRounds: true,
    assessment: 'ADDITIONAL_WORK',
    additionalCost: Number(project.agreement.extraCameraAnglePrice || 0),
    assessmentReason: `Included revision rounds limit (${summary.includedRevisionRounds}) reached; automatically classified as Additional Work.`
  };
}

module.exports = {
  resolveRevisionPin,
  normalizeChangeOrderDecision,
  getLatestDeliverablePerTrack,
  evaluateRevisionRoundLimit
};
