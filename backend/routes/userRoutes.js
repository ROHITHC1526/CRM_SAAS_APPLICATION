const express = require('express');
const {
  getUsers,
  getUserById,
  updateUser,
  deleteUser,
  getActivityLogs,
} = require('../controllers/userController');
const { protect } = require('../middleware/authMiddleware');
const { admin } = require('../middleware/adminMiddleware');

const router = express.Router();

// Apply JWT protection across all routes
router.use(protect);

// Helper middleware: permits admins, or standard users performing self-deletions
const adminOrSelf = (req, res, next) => {
  if (req.user.role === 'admin' || req.params.id === req.user._id.toString()) {
    next();
  } else {
    res.status(403).json({
      success: false,
      error: 'Access denied: Admin role or self-removal required',
    });
  }
};

// Users management operations (Admin only)
router.get('/', admin, getUsers);

// Retrieve audit activities ledger (Admin only)
router.get('/activity', admin, getActivityLogs);

// Individual user meta controls
router.get('/:id', admin, getUserById);
router.put('/:id', admin, updateUser);

// Delete user account (Admin or Self-Deletion)
router.delete('/:id', adminOrSelf, deleteUser);

module.exports = router;
