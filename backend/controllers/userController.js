const User = require('../models/User');
const ActivityLog = require('../models/ActivityLog');
const Lead = require('../models/Lead');
const logActivity = require('../utils/activityLogger');

/**
 * @desc    Get all users (excluding passwords)
 * @route   GET /api/users
 * @access  Private/Admin
 */
const getUsers = async (req, res, next) => {
  try {
    const users = await User.find({}).sort({ createdAt: -1 });

    res.status(200).json({
      success: true,
      message: 'Users list retrieved successfully',
      data: users,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Get user detail by ID
 * @route   GET /api/users/:id
 * @access  Private/Admin
 */
const getUserById = async (req, res, next) => {
  try {
    const user = await User.findById(req.params.id);

    if (!user) {
      return res.status(404).json({
        success: false,
        error: 'User not found',
      });
    }

    // Get stats: count leads assigned to user
    const leadsAssigned = await Lead.countDocuments({ assignedTo: user._id });
    const leadsConverted = await Lead.countDocuments({ assignedTo: user._id, status: 'Converted' });

    res.status(200).json({
      success: true,
      message: 'User details retrieved successfully',
      data: {
        user,
        stats: {
          leadsAssigned,
          leadsConverted,
        },
      },
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Update a user profile or active status (Admin Only)
 * @route   PUT /api/users/:id
 * @access  Private/Admin
 */
const updateUser = async (req, res, next) => {
  try {
    const user = await User.findById(req.params.id);

    if (!user) {
      return res.status(404).json({
        success: false,
        error: 'User not found',
      });
    }

    // Prevent administrators from deactivating themselves
    if (req.params.id === req.user._id.toString() && req.body.isActive === false) {
      return res.status(400).json({
        success: false,
        error: 'You cannot deactivate your own administrative account',
      });
    }

    // Fields allowed to be updated by admin
    if (req.body.name) user.name = req.body.name;
    if (req.body.role) user.role = req.body.role;
    if (req.body.department !== undefined) user.department = req.body.department;
    if (req.body.phone !== undefined) user.phone = req.body.phone;
    if (req.body.isActive !== undefined) user.isActive = req.body.isActive;

    await user.save();
    const updatedUser = await User.findById(user._id);

    // Audit log
    await logActivity(
      req.user._id,
      'Modified user account',
      'User',
      user._id,
      `Updated meta parameters for user "${user.name}". Role: ${user.role}, Active: ${user.isActive}`,
      req.ip
    );

    res.status(200).json({
      success: true,
      message: 'User profile updated successfully',
      data: updatedUser,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Delete user account (Admin Only)
 * @route   DELETE /api/users/:id
 * @access  Private/Admin
 */
const deleteUser = async (req, res, next) => {
  try {
    const user = await User.findById(req.params.id);

    if (!user) {
      return res.status(404).json({
        success: false,
        error: 'User not found',
      });
    }

    // Prevent administrators from deleting themselves
    if (req.params.id === req.user._id.toString()) {
      return res.status(400).json({
        success: false,
        error: 'You cannot delete your own administrative account',
      });
    }

    // Remove user profile
    await User.findByIdAndDelete(req.params.id);

    // Reassign user's leads back to the deletion initiator (admin) to protect pipeline integrity
    await Lead.updateMany({ assignedTo: user._id }, { assignedTo: req.user._id });

    // Audit log
    await logActivity(
      req.user._id,
      'Deleted user account',
      'User',
      user._id,
      `Permanently deleted user "${user.name}". Active leads reassigned to admin.`,
      req.ip
    );

    res.status(200).json({
      success: true,
      message: 'User permanently deleted. Active pipeline leads reassigned to admin.',
      data: {},
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Get all audit log activities
 * @route   GET /api/users/activity
 * @access  Private/Admin
 */
const getActivityLogs = async (req, res, next) => {
  try {
    const page = parseInt(req.query.page, 10) || 1;
    const limit = parseInt(req.query.limit, 10) || 30;
    const startIndex = (page - 1) * limit;

    const queryObj = {};
    if (req.query.targetType) {
      queryObj.targetType = req.query.targetType;
    }
    if (req.query.search) {
      const searchRegex = new RegExp(req.query.search, 'i');
      queryObj.action = searchRegex;
    }

    const totalLogs = await ActivityLog.countDocuments(queryObj);
    const totalPages = Math.ceil(totalLogs / limit);

    const logs = await ActivityLog.find(queryObj)
      .populate('user', 'name email avatar')
      .sort({ createdAt: -1 })
      .skip(startIndex)
      .limit(limit);

    res.status(200).json({
      success: true,
      message: 'Activity log retrieved successfully',
      pagination: {
        page,
        limit,
        totalPages,
        totalLogs,
      },
      data: logs,
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getUsers,
  getUserById,
  updateUser,
  deleteUser,
  getActivityLogs,
};
