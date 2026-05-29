/**
 * Middleware to restrict access to admin-only routes.
 * Must be used after the 'protect' middleware.
 */
const admin = (req, res, next) => {
  if (req.user && req.user.role === 'admin') {
    next();
  } else {
    res.status(403).json({
      success: false,
      error: 'Access denied: Admin role required',
    });
  }
};

module.exports = { admin };
