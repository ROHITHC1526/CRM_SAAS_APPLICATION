const ActivityLog = require('../models/ActivityLog');

/**
 * Utility to write logs into the ActivityLog collection.
 * Designed to execute in the background without blocking core API threads.
 * 
 * @param {string} userId - The MongoDB ID of the active User.
 * @param {string} action - Description of the completed action (e.g. 'Created Lead').
 * @param {string} targetType - Type of target: 'Lead' | 'User' | 'Auth' | 'System'.
 * @param {string} [targetId] - Optional MongoDB ObjectId of the affected entity.
 * @param {string} [details] - Detailed textual changes or context.
 * @param {string} [ip] - Source network IP of the caller.
 */
const logActivity = async (userId, action, targetType, targetId = null, details = '', ip = '') => {
  try {
    await ActivityLog.create({
      user: userId,
      action,
      targetType,
      targetId: targetId || undefined,
      details,
      ip,
    });
  } catch (error) {
    // Fail silently in terms of API response, but log inside server logs
    console.error(`Failed to write activity log for user ${userId}:`, error.message);
  }
};

module.exports = logActivity;
