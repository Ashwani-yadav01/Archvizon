const RevisionRequest = require('../models/RevisionRequest');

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
 * Normalize a Change Order decision string to 'APPROVED', 'REJECTED', or null.
 */
function normalizeChangeOrderDecision(decision) {
  const raw = String(decision || '').trim().toUpperCase();
  if (raw === 'APPROVE' || raw === 'APPROVED') return 'APPROVED';
  if (raw === 'REJECT' || raw === 'REJECTED' || raw === 'DECLINE' || raw === 'DECLINED') return 'REJECTED';
  return null;
}

module.exports = {
  resolveRevisionPin,
  normalizeChangeOrderDecision
};
