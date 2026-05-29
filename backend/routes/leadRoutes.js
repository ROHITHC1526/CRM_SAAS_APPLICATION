const express = require('express');
const {
  getLeads,
  getLeadById,
  createLead,
  updateLead,
  deleteLead,
  addLeadNote,
  exportLeads,
} = require('../controllers/leadController');
const { protect } = require('../middleware/authMiddleware');
const { admin } = require('../middleware/adminMiddleware');
const { leadValidator } = require('../utils/validators');

const router = express.Router();

// Apply JWT protection on all lead routes
router.use(protect);

// Leads operations
router.get('/', getLeads);
router.post('/', leadValidator, createLead);

// CSV Export (Admin only). Note: Placed above ID fetch to avoid router parameter conflicts.
router.get('/export/csv', admin, exportLeads);

// Individual lead operations
router.get('/:id', getLeadById);
router.put('/:id', leadValidator, updateLead);
router.delete('/:id', admin, deleteLead);

// Lead comments sub-resource
router.post('/:id/notes', addLeadNote);

module.exports = router;
