const User = require('../models/User');
const generateToken = require('../utils/generateToken');
const logActivity = require('../utils/activityLogger');

/**
 * @desc    Register a new user
 * @route   POST /api/auth/register
 * @access  Public
 */
const registerUser = async (req, res, next) => {
  try {
    const { name, email, password, phone, department } = req.body;

    // Check if user already exists
    const userExists = await User.findOne({ email });
    if (userExists) {
      return res.status(400).json({
        success: false,
        error: 'A user with this email address already exists',
      });
    }

    // Auto-promote first user to Admin for easy initial setup
    const isFirstUser = (await User.countDocuments({})) === 0;
    const role = isFirstUser ? 'admin' : 'user';

    const user = await User.create({
      name,
      email,
      password,
      role,
      phone: phone || '',
      department: department || '',
    });

    const token = generateToken(user._id, user.role);

    // Fetch user details without password for response
    const safeUser = await User.findById(user._id).select('-password');

    // Audit log
    await logActivity(
      user._id,
      'Registered account',
      'Auth',
      user._id,
      `User registered successfully. Role auto-assigned: ${role}`,
      req.ip
    );

    res.status(201).json({
      success: true,
      message: 'Registration successful',
      data: {
        token,
        user: safeUser,
      },
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Login user & get token
 * @route   POST /api/auth/login
 * @access  Public
 */
const loginUser = async (req, res, next) => {
  try {
    const { email, password } = req.body;

    // Check for user
    const user = await User.findOne({ email }).select('+password');
    if (!user) {
      return res.status(401).json({
        success: false,
        error: 'Invalid credentials',
      });
    }

    // Check if user is active
    if (!user.isActive) {
      return res.status(403).json({
        success: false,
        error: 'Your account is deactivated. Please contact an admin.',
      });
    }

    // Check if password matches
    const isMatch = await user.matchPassword(password);
    if (!isMatch) {
      return res.status(401).json({
        success: false,
        error: 'Invalid credentials',
      });
    }

    // Update last login date
    user.lastLogin = Date.now();
    await user.save();

    const token = generateToken(user._id, user.role);
    const safeUser = await User.findById(user._id);

    // Audit log
    await logActivity(
      user._id,
      'Logged in',
      'Auth',
      user._id,
      'User logged in successfully',
      req.ip
    );

    res.status(200).json({
      success: true,
      message: 'Login successful',
      data: {
        token,
        user: safeUser,
      },
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Get current user profile
 * @route   GET /api/auth/profile
 * @access  Private
 */
const getUserProfile = async (req, res, next) => {
  try {
    const user = await User.findById(req.user._id);
    if (!user) {
      return res.status(404).json({
        success: false,
        error: 'User profile not found',
      });
    }

    res.status(200).json({
      success: true,
      message: 'Profile fetched successfully',
      data: user,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Update user profile
 * @route   PUT /api/auth/profile
 * @access  Private
 */
const updateUserProfile = async (req, res, next) => {
  try {
    const user = await User.findById(req.user._id).select('+password');

    if (!user) {
      return res.status(404).json({
        success: false,
        error: 'User profile not found',
      });
    }

    // Update simple fields
    if (req.body.name) user.name = req.body.name;
    if (req.body.phone !== undefined) user.phone = req.body.phone;
    if (req.body.department !== undefined) user.department = req.body.department;

    // Handle avatar file upload if provided
    if (req.file) {
      // Multer saves path in req.file.filename. Store relative url.
      user.avatar = `/uploads/${req.file.filename}`;
    }

    // Update password if provided
    if (req.body.password) {
      user.password = req.body.password;
    }

    await user.save();

    const updatedUser = await User.findById(user._id);

    // Audit log
    await logActivity(
      user._id,
      'Updated profile',
      'User',
      user._id,
      'User updated profile details',
      req.ip
    );

    res.status(200).json({
      success: true,
      message: 'Profile updated successfully',
      data: updatedUser,
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  registerUser,
  loginUser,
  getUserProfile,
  updateUserProfile,
};
