const { body, param } = require('express-validator');
const { ALL_STATUSES } = require('../constants/projectStatuses');

const agreementValidationRules = [
  body('agreement')
    .optional()
    .isObject()
    .withMessage('Agreement must be an object'),
  body('agreement.budget')
    .optional({ checkFalsy: false })
    .isFloat({ min: 0 })
    .withMessage('Agreement budget must be a non-negative number'),
  body('agreement.currency')
    .optional()
    .isIn(['INR', 'USD', 'EUR', 'GBP', 'AED'])
    .withMessage('Agreement currency must be one of INR, USD, EUR, GBP, AED'),
  body('agreement.agreedDeliverablesSummary')
    .optional()
    .isString()
    .trim(),
  body('agreement.includedRevisionRounds')
    .optional({ checkFalsy: false })
    .isInt({ min: 0 })
    .withMessage('Included revision rounds must be a non-negative integer'),
  body('agreement.extraCameraAnglePrice')
    .optional({ checkFalsy: false })
    .isFloat({ min: 0 })
    .withMessage('Extra camera angle price must be a non-negative number'),
  body('agreement.majorChangePolicy')
    .optional()
    .isString()
    .trim(),
  body('agreement.clientName')
    .optional()
    .isString()
    .trim(),
  body('agreement.scopeRules')
    .optional()
    .custom((val) => Array.isArray(val) || typeof val === 'string')
    .withMessage('Scope rules must be an array of strings or newline-separated text')
];

const validateCreateProject = [
  body('name')
    .trim()
    .notEmpty()
    .withMessage('Project name is required')
    .isLength({ min: 2, max: 150 })
    .withMessage('Project name must be between 2 and 150 characters'),
  body('propertyType')
    .optional()
    .isIn(['RESIDENTIAL', 'COMMERCIAL', 'MIXED_USE', 'HOSPITALITY', 'INDUSTRIAL', 'OTHER'])
    .withMessage('Invalid property type'),
  body('description')
    .optional()
    .isString()
    .trim(),
  body('deadline')
    .optional({ checkFalsy: true })
    .isISO8601()
    .toDate()
    .withMessage('Deadline must be a valid ISO8601 date'),
  body('services')
    .optional()
    .isArray()
    .withMessage('Services must be an array of service requests'),
  ...agreementValidationRules
];

const validateUpdateProject = [
  param('id')
    .isMongoId()
    .withMessage('Invalid project ID'),
  body('name')
    .optional()
    .trim()
    .isLength({ min: 2, max: 150 })
    .withMessage('Project name must be between 2 and 150 characters'),
  body('propertyType')
    .optional()
    .isIn(['RESIDENTIAL', 'COMMERCIAL', 'MIXED_USE', 'HOSPITALITY', 'INDUSTRIAL', 'OTHER'])
    .withMessage('Invalid property type'),
  body('status')
    .optional()
    .isIn(ALL_STATUSES)
    .withMessage('Invalid project status'),
  body('deadline')
    .optional({ checkFalsy: true })
    .isISO8601()
    .toDate()
    .withMessage('Deadline must be a valid ISO8601 date'),
  ...agreementValidationRules
];

const validateServiceRequest = [
  body('serviceType')
    .notEmpty()
    .withMessage('Service type is required')
    .isIn(['CGI_RENDERING', 'VIRTUAL_STAGING', 'VIRTUAL_WALKTHROUGH'])
    .withMessage('Invalid service type')
];

module.exports = {
  validateCreateProject,
  validateUpdateProject,
  validateServiceRequest
};
