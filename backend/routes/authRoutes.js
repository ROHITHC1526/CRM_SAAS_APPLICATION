const express = require('express');
const multer = require('multer');
const path = require('path');
const fs = require('fs');

const {
  registerUser,
  loginUser,
  getUserProfile,
  updateUserProfile,
} = require('../controllers/authController');
const { protect } = require('../middleware/authMiddleware');
const { authLimiter } = require('../middleware/rateLimitMiddleware');
const {
  registerValidator,
  loginValidator,
  profileValidator,
} = require('../utils/validators');

const router = express.Router();

// Ensure upload directory exists before setting up storage
const uploadDir = process.env.UPLOAD_PATH || './uploads';
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

// Multer storage engine configuration
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, uploadDir);
  },
  filename: (req, file, cb) => {
    const fileExt = path.extname(file.originalname).toLowerCase();
    cb(null, `${req.user ? req.user._id : 'avatar'}-${Date.now()}${fileExt}`);
  },
});

// Multer upload filter
const upload = multer({
  storage,
  limits: {
    fileSize: parseInt(process.env.MAX_FILE_SIZE, 10) || 5242880, // 5MB default
  },
  fileFilter: (req, file, cb) => {
    const filetypes = /jpeg|jpg|png|gif|webp/;
    const extname = filetypes.test(path.extname(file.originalname).toLowerCase());
    const mimetype = filetypes.test(file.mimetype);

    if (mimetype && extname) {
      return cb(null, true);
    } else {
      cb(new Error('Avatar upload must be a valid image (jpeg, jpg, png, gif, webp).'));
    }
  },
});

// Public endpoints
router.post('/register', registerValidator, registerUser);
router.post('/login', authLimiter, loginValidator, loginUser);

// Protected endpoints
router.get('/profile', protect, getUserProfile);

// Profile updates can accept multipart form-data for avatar files
router.put(
  '/profile',
  protect,
  upload.single('avatar'),
  (err, req, res, next) => {
    // Catch multer-specific errors and route cleanly
    if (err) {
      return res.status(400).json({ success: false, error: err.message });
    }
    next();
  },
  profileValidator,
  updateUserProfile
);

module.exports = router;
