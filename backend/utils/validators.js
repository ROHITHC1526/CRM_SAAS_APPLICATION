const { body, validationResult } = require('express-validator');

/**
 * Middleware that checks validation results and triggers error handler response
 */
const validateResults = (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    const errorMessage = errors.array().map((err) => err.msg).join('; ');
    return res.status(400).json({
      success: false,
      error: errorMessage,
    });
  }
  next();
};

/**
 * Registration request body validators
 */
const registerValidator = [
  body('name')
    .trim()
    .notEmpty()
    .withMessage('Name is required')
    .isLength({ max: 60 })
    .withMessage('Name cannot exceed 60 characters'),
  body('email')
    .trim()
    .notEmpty()
    .withMessage('Email is required')
    .isEmail()
    .withMessage('Please enter a valid email address')
    .normalizeEmail(),
  body('password')
    .notEmpty()
    .withMessage('Password is required')
    .isLength({ min: 6 })
    .withMessage('Password must be at least 6 characters long'),
  validateResults,
];

/**
 * Login request body validators
 */
const loginValidator = [
  body('email')
    .trim()
    .notEmpty()
    .withMessage('Email is required')
    .isEmail()
    .withMessage('Please enter a valid email address')
    .normalizeEmail(),
  body('password')
    .notEmpty()
    .withMessage('Password is required'),
  validateResults,
];

/**
 * Lead creation and update validators
 */
const leadValidator = [
  body('name')
    .trim()
    .notEmpty()
    .withMessage('Lead contact name is required'),
  body('email')
    .trim()
    .notEmpty()
    .withMessage('Lead contact email is required')
    .isEmail()
    .withMessage('Please enter a valid lead email')
    .normalizeEmail(),
  body('phone')
    .optional({ checkFalsy: true })
    .trim(),
  body('company')
    .optional({ checkFalsy: true })
    .trim(),
  body('website')
    .optional({ checkFalsy: true })
    .trim()
    .isURL()
    .withMessage('Please enter a valid website URL (include http/https)'),
  body('source')
    .optional({ checkFalsy: true })
    .isIn(['Website', 'Referral', 'Social Media', 'Cold Call', 'Email Campaign', 'Event', 'Other'])
    .withMessage('Invalid lead source selection'),
  body('status')
    .optional({ checkFalsy: true })
    .isIn(['New', 'Contacted', 'Interested', 'Negotiation', 'Converted', 'Closed'])
    .withMessage('Invalid lead status selection'),
  body('priority')
    .optional({ checkFalsy: true })
    .isIn(['Low', 'Medium', 'High'])
    .withMessage('Invalid lead priority selection'),
  body('value')
    .optional()
    .isNumeric()
    .withMessage('Value must be a numeric deal size')
    .custom((val) => val >= 0)
    .withMessage('Value must be a non-negative number'),
  body('followUpDate')
    .optional({ checkFalsy: true })
    .isISO8601()
    .withMessage('Follow up date must be a valid date formats'),
  body('tags')
    .optional()
    .isArray()
    .withMessage('Tags must be an array of strings'),
  validateResults,
];

/**
 * User Profile update validators
 */
const profileValidator = [
  body('name')
    .optional()
    .trim()
    .isLength({ max: 60 })
    .withMessage('Name cannot exceed 60 characters'),
  body('phone')
    .optional({ checkFalsy: true })
    .trim(),
  body('department')
    .optional({ checkFalsy: true })
    .trim(),
  body('password')
    .optional({ checkFalsy: true })
    .isLength({ min: 6 })
    .withMessage('New password must be at least 6 characters long'),
  validateResults,
];

module.exports = {
  registerValidator,
  loginValidator,
  leadValidator,
  profileValidator,
};
