/**
 * Computes commercial pricing and revision round usage for a project.
 */
function computeCommercialSummary(project, revisions = [], changeOrders = []) {
  const agreement = project?.agreement || {};
  const originalPrice = Number(agreement.budget || 0);
  const currency = agreement.currency || 'INR';
  const includedRevisionRounds = Number(agreement.includedRevisionRounds ?? 2);
  const extraCameraAnglePrice = Number(agreement.extraCameraAnglePrice || 0);

  const safeRevisions = Array.isArray(revisions) ? revisions : [];
  const safeChangeOrders = Array.isArray(changeOrders) ? changeOrders : [];

  // Multiple pins on the same deliverable version constitute one revision round.
  const roundKeys = new Set();
  let includedRevisionRequestsCount = 0;
  let pendingAssessmentCount = 0;
  let studioCorrectionCount = 0;
  let additionalWorkCount = 0;

  for (const rev of safeRevisions) {
    const assessment = rev.assessment || 'PENDING';
    if (assessment === 'STUDIO_CORRECTION') {
      studioCorrectionCount += 1;
      continue;
    }
    if (assessment === 'ADDITIONAL_WORK') {
      additionalWorkCount += 1;
      continue;
    }
    if (assessment === 'INCLUDED') {
      includedRevisionRequestsCount += 1;
    } else {
      pendingAssessmentCount += 1;
    }

    const delivKey = (rev.deliverableId?._id || rev.deliverableId || rev._id).toString();
    roundKeys.add(delivKey);
  }

  const usedRevisionRounds = roundKeys.size;
  const remainingRevisionRounds = Math.max(0, includedRevisionRounds - usedRevisionRounds);

  let approvedAdditionalAmount = 0;
  let pendingAdditionalAmount = 0;
  let totalDeadlineImpactDays = 0;

  for (const co of safeChangeOrders) {
    const amt = Number(co.additionalAmount || 0);
    if (co.status === 'APPROVED') {
      approvedAdditionalAmount += amt;
      totalDeadlineImpactDays += Number(co.deadlineImpactDays || 0);
    } else if (co.status === 'AWAITING_APPROVAL') {
      pendingAdditionalAmount += amt;
    }
  }

  const revisedPrice = originalPrice + approvedAdditionalAmount;

  return {
    currency,
    originalPrice,
    approvedAdditionalAmount,
    pendingAdditionalAmount,
    revisedPrice,
    includedRevisionRounds,
    usedRevisionRounds,
    remainingRevisionRounds,
    extraCameraAnglePrice,
    totalDeadlineImpactDays,
    counts: {
      included: includedRevisionRequestsCount,
      pending: pendingAssessmentCount,
      studioCorrection: studioCorrectionCount,
      additionalWork: additionalWorkCount
    }
  };
}

module.exports = {
  computeCommercialSummary
};
