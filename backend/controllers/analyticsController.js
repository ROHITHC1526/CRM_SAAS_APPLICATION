const Lead = require('../models/Lead');
const User = require('../models/User');
const ActivityLog = require('../models/ActivityLog');

/**
 * Helper to build lead matching conditions based on user role and date ranges.
 */
const getLeadMatchCriteria = (req) => {
  const match = {};

  // Role scoping: normal users only see their own metrics
  if (req.user.role !== 'admin') {
    match.$or = [
      { createdBy: req.user._id },
      { assignedTo: req.user._id },
    ];
  }

  // Support date range filtering across all analytics widgets
  if (req.query.startDate || req.query.endDate) {
    match.createdAt = {};
    if (req.query.startDate) {
      match.createdAt.$gte = new Date(req.query.startDate);
    }
    if (req.query.endDate) {
      const endDate = new Date(req.query.endDate);
      endDate.setHours(23, 59, 59, 999);
      match.createdAt.$lte = endDate;
    }
  }

  return match;
};

/**
 * @desc    Get dashboard metrics cards summary
 * @route   GET /api/analytics/summary
 * @access  Private
 */
const getSummary = async (req, res, next) => {
  try {
    const match = getLeadMatchCriteria(req);

    // 1. Core lead count tallies
    const totalLeads = await Lead.countDocuments(match);
    const convertedLeads = await Lead.countDocuments({ ...match, status: 'Converted' });
    const pendingLeads = await Lead.countDocuments({ ...match, status: { $nin: ['Converted', 'Closed'] } });
    
    // Total active system users
    const totalUsers = await User.countDocuments({ isActive: true });

    // 2. Revenue aggregation (Estimated Revenue = sum of deal value on Converted leads)
    const revenueGroup = await Lead.aggregate([
      { $match: { ...match, status: 'Converted' } },
      { $group: { _id: null, total: { $sum: '$value' } } },
    ]);
    const estimatedRevenue = revenueGroup.length > 0 ? revenueGroup[0].total : 0;

    // 3. Conversion Rate %
    const conversionRate = totalLeads > 0 ? Math.round((convertedLeads / totalLeads) * 100) : 0;

    // 4. Fetch recent activity (Last 5 events) - Admin sees all, user sees own
    const activityQuery = req.user.role === 'admin' ? {} : { user: req.user._id };
    const recentActivity = await ActivityLog.find(activityQuery)
      .populate('user', 'name email avatar')
      .sort({ createdAt: -1 })
      .limit(10);

    res.status(200).json({
      success: true,
      message: 'Summary analytics compiled',
      data: {
        totalLeads,
        convertedLeads,
        pendingLeads,
        totalUsers,
        estimatedRevenue,
        conversionRate,
        recentActivity,
      },
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Leads count grouped by Status
 * @route   GET /api/analytics/leads-by-status
 * @access  Private
 */
const getLeadsByStatus = async (req, res, next) => {
  try {
    const match = getLeadMatchCriteria(req);

    const stats = await Lead.aggregate([
      { $match: match },
      { $group: { _id: '$status', count: { $sum: 1 } } },
    ]);

    // Format list as standard key-value map for ease of Chart.js parsing
    const result = {
      New: 0,
      Contacted: 0,
      Interested: 0,
      Negotiation: 0,
      Converted: 0,
      Closed: 0,
    };

    stats.forEach((item) => {
      if (result[item._id] !== undefined) {
        result[item._id] = item.count;
      }
    });

    res.status(200).json({
      success: true,
      message: 'Leads by status aggregated',
      data: result,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Leads count grouped by Month (Last 12 Months timeline)
 * @route   GET /api/analytics/leads-by-month
 * @access  Private
 */
const getLeadsByMonth = async (req, res, next) => {
  try {
    const match = getLeadMatchCriteria(req);

    // Limit query strictly to last 12 months for volume charts
    const twelveMonthsAgo = new Date();
    twelveMonthsAgo.setMonth(twelveMonthsAgo.getMonth() - 11);
    twelveMonthsAgo.setDate(1);
    twelveMonthsAgo.setHours(0, 0, 0, 0);

    if (!match.createdAt) {
      match.createdAt = { $gte: twelveMonthsAgo };
    } else if (!match.createdAt.$gte) {
      match.createdAt.$gte = twelveMonthsAgo;
    }

    const stats = await Lead.aggregate([
      { $match: match },
      {
        $group: {
          _id: {
            year: { $year: '$createdAt' },
            month: { $month: '$createdAt' },
          },
          count: { $sum: 1 },
        },
      },
      { $sort: { '_id.year': 1, '_id.month': 1 } },
    ]);

    // Build absolute linear timeline of last 12 months to backfill empty months
    const result = [];
    const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    
    for (let i = 11; i >= 0; i--) {
      const d = new Date();
      d.setMonth(d.getMonth() - i);
      const year = d.getFullYear();
      const month = d.getMonth() + 1; // 1-indexed for matching aggregation

      const monthLabel = `${monthNames[month - 1]} ${year}`;
      const foundMatch = stats.find(
        (s) => s._id.year === year && s._id.month === month
      );

      result.push({
        label: monthLabel,
        count: foundMatch ? foundMatch.count : 0,
      });
    }

    res.status(200).json({
      success: true,
      message: 'Monthly lead distributions aggregated',
      data: result,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Leads count grouped by marketing Source
 * @route   GET /api/analytics/leads-by-source
 * @access  Private
 */
const getLeadsBySource = async (req, res, next) => {
  try {
    const match = getLeadMatchCriteria(req);

    const stats = await Lead.aggregate([
      { $match: match },
      { $group: { _id: '$source', count: { $sum: 1 } } },
    ]);

    const result = {
      Website: 0,
      Referral: 0,
      'Social Media': 0,
      'Cold Call': 0,
      'Email Campaign': 0,
      Event: 0,
      Other: 0,
    };

    stats.forEach((item) => {
      if (result[item._id] !== undefined) {
        result[item._id] = item.count;
      }
    });

    res.status(200).json({
      success: true,
      message: 'Leads by source aggregated',
      data: result,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Conversion Rate Trend over time (monthly conversion rates)
 * @route   GET /api/analytics/conversion-rate
 * @access  Private
 */
const getConversionRateTrend = async (req, res, next) => {
  try {
    const match = getLeadMatchCriteria(req);

    const twelveMonthsAgo = new Date();
    twelveMonthsAgo.setMonth(twelveMonthsAgo.getMonth() - 11);
    twelveMonthsAgo.setDate(1);
    twelveMonthsAgo.setHours(0, 0, 0, 0);

    if (!match.createdAt) {
      match.createdAt = { $gte: twelveMonthsAgo };
    } else if (!match.createdAt.$gte) {
      match.createdAt.$gte = twelveMonthsAgo;
    }

    const stats = await Lead.aggregate([
      { $match: match },
      {
        $group: {
          _id: {
            year: { $year: '$createdAt' },
            month: { $month: '$createdAt' },
          },
          total: { $sum: 1 },
          converted: {
            $sum: {
              $cond: [{ $eq: ['$status', 'Converted'] }, 1, 0],
            },
          },
        },
      },
      { $sort: { '_id.year': 1, '_id.month': 1 } },
    ]);

    // Backfill timeline structure
    const result = [];
    const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

    for (let i = 11; i >= 0; i--) {
      const d = new Date();
      d.setMonth(d.getMonth() - i);
      const year = d.getFullYear();
      const month = d.getMonth() + 1;

      const monthLabel = `${monthNames[month - 1]} ${year}`;
      const foundMatch = stats.find(
        (s) => s._id.year === year && s._id.month === month
      );

      let rate = 0;
      if (foundMatch && foundMatch.total > 0) {
        rate = Math.round((foundMatch.converted / foundMatch.total) * 100);
      }

      result.push({
        label: monthLabel,
        rate,
        total: foundMatch ? foundMatch.total : 0,
        converted: foundMatch ? foundMatch.converted : 0,
      });
    }

    res.status(200).json({
      success: true,
      message: 'Conversion rate trend aggregated',
      data: result,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Top Performing Users based on Converted leads count and values (Admin Only)
 * @route   GET /api/analytics/top-users
 * @access  Private/Admin
 */
const getTopUsers = async (req, res, next) => {
  try {
    // Only Admin can see system-wide user leaderboard
    const stats = await Lead.aggregate([
      { $match: { status: 'Converted' } },
      {
        $group: {
          _id: '$assignedTo',
          totalRevenue: { $sum: '$value' },
          leadsConverted: { $sum: 1 },
        },
      },
      { $sort: { totalRevenue: -1 } },
      { $limit: 10 },
    ]);

    // Populate user profile info for the returned leaderboard IDs
    const populated = await User.populate(stats, {
      path: '_id',
      select: 'name email avatar department phone',
    });

    // Filter out potential deleted or unassigned null IDs
    const leaderboard = populated.filter((item) => item._id !== null);

    res.status(200).json({
      success: true,
      message: 'Sales leaderboard generated',
      data: leaderboard,
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getSummary,
  getLeadsByStatus,
  getLeadsByMonth,
  getLeadsBySource,
  getConversionRateTrend,
  getTopUsers,
};
