const { body } = require('express-validator');

const validateSubmitRevision = [
  body('description')
    .trim()
    .notEmpty()
    .withMessage('Revision description explaining required changes is required')
    .isLength({ max: 2000 })
    .withMessage('Revision description cannot exceed 2000 characters'),
  body('clientName')
    .optional({ values: 'falsy' })
    .trim()
    .isLength({ max: 120 })
    .withMessage('Client name cannot exceed 120 characters'),
  body('clientEmail')
    .optional({ values: 'falsy' })
    .trim()
    .isEmail()
    .withMessage('Please provide a valid client email address')
    .normalizeEmail(),
  body('pinX')
    .optional({ values: 'falsy' })
    .isFloat({ min: 0, max: 100 })
    .withMessage('pinX must be between 0 and 100'),
  body('pinY')
    .optional({ values: 'falsy' })
    .isFloat({ min: 0, max: 100 })
    .withMessage('pinY must be between 0 and 100'),
  body('locationLabel')
    .optional({ values: 'falsy' })
    .trim()
    .isLength({ max: 120 })
    .withMessage('Location label cannot exceed 120 characters')
];

const validateApproveDeliverable = [
  body('clientName')
    .optional({ values: 'falsy' })
    .trim()
    .isLength({ max: 120 })
    .withMessage('Client name cannot exceed 120 characters')
];

const validateRespondToChangeOrder = [
  body('decision')
    .trim()
    .notEmpty()
    .withMessage('Decision is required')
    .custom((val) => {
      const upper = String(val).trim().toUpperCase();
      return ['APPROVED', 'REJECTED', 'APPROVE', 'DECLINE', 'DECLINED', 'REJECT'].includes(upper);
    })
    .withMessage("Decision must be either 'APPROVED' or 'REJECTED'"),
  body('responseNotes')
    .optional({ values: 'falsy' })
    .trim()
    .isLength({ max: 2000 })
    .withMessage('Response notes cannot exceed 2000 characters'),
  body('clientName')
    .optional({ values: 'falsy' })
    .trim()
    .isLength({ max: 120 })
    .withMessage('Client name cannot exceed 120 characters')
];

const validateAcceptAgreement = [
  body('clientName')
    .optional({ values: 'falsy' })
    .trim()
    .isLength({ max: 120 })
    .withMessage('Client name cannot exceed 120 characters')
];

module.exports = {
  validateSubmitRevision,
  validateApproveDeliverable,
  validateRespondToChangeOrder,
  validateAcceptAgreement
};
