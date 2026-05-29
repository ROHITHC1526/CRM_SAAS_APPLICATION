const express = require('express');
const {
  getSummary,
  getLeadsByStatus,
  getLeadsByMonth,
  getLeadsBySource,
  getConversionRateTrend,
  getTopUsers,
} = require('../controllers/analyticsController');
const { protect } = require('../middleware/authMiddleware');
const { admin } = require('../middleware/adminMiddleware');

const router = express.Router();

// Apply JWT protection across all charts queries
router.use(protect);

router.get('/summary', getSummary);
router.get('/leads-by-status', getLeadsByStatus);
router.get('/leads-by-month', getLeadsByMonth);
router.get('/leads-by-source', getLeadsBySource);
router.get('/conversion-rate', getConversionRateTrend);

// Sales leaderboards is restricted to administrative logins
router.get('/top-users', admin, getTopUsers);

module.exports = router;
