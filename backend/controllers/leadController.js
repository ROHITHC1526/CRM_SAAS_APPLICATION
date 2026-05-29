const Lead = require('../models/Lead');
const User = require('../models/User');
const { exportLeadsToCSV } = require('../utils/csvExporter');
const logActivity = require('../utils/activityLogger');

/**
 * Builds the database filter object based on request query parameters and user role.
 */
const buildLeadQueryObj = (req) => {
  const queryObj = {};

  // Role restriction: standard users only see leads they created or are assigned to
  if (req.user.role !== 'admin') {
    queryObj.$or = [
      { createdBy: req.user._id },
      { assignedTo: req.user._id },
    ];
  }

  // Live text search (matches name, email, company, or website)
  if (req.query.search) {
    const searchRegex = new RegExp(req.query.search, 'i');
    const searchCriteria = [
      { name: searchRegex },
      { email: searchRegex },
      { company: searchRegex },
    ];
    
    // Merge with role restriction if applicable
    if (queryObj.$or) {
      queryObj.$and = [
        { $or: queryObj.$or },
        { $or: searchCriteria }
      ];
      delete queryObj.$or;
    } else {
      queryObj.$or = searchCriteria;
    }
  }

  // Filters
  if (req.query.status) {
    queryObj.status = req.query.status;
  }
  if (req.query.priority) {
    queryObj.priority = req.query.priority;
  }
  if (req.query.source) {
    queryObj.source = req.query.source;
  }

  // Assigned filter
  if (req.query.assignedTo) {
    queryObj.assignedTo = req.query.assignedTo;
  }

  // Date range filters (based on lead creation date)
  if (req.query.startDate || req.query.endDate) {
    queryObj.createdAt = {};
    if (req.query.startDate) {
      queryObj.createdAt.$gte = new Date(req.query.startDate);
    }
    if (req.query.endDate) {
      // Set to end of the day for inclusive filters
      const endDate = new Date(req.query.endDate);
      endDate.setHours(23, 59, 59, 999);
      queryObj.createdAt.$lte = endDate;
    }
  }

  return queryObj;
};

/**
 * @desc    Get all leads with search, filtering, and pagination
 * @route   GET /api/leads
 * @access  Private
 */
const getLeads = async (req, res, next) => {
  try {
    const queryObj = buildLeadQueryObj(req);

    // Sorting parameters
    const sortBy = req.query.sortBy || 'createdAt';
    const sortOrder = req.query.sortOrder === 'asc' ? 1 : -1;
    const sort = { [sortBy]: sortOrder };

    // Pagination
    const page = parseInt(req.query.page, 10) || 1;
    const limit = parseInt(req.query.limit, 10) || 10;
    const startIndex = (page - 1) * limit;

    const totalLeads = await Lead.countDocuments(queryObj);
    const totalPages = Math.ceil(totalLeads / limit);

    const leads = await Lead.find(queryObj)
      .populate('assignedTo', 'name email avatar')
      .populate('createdBy', 'name email avatar')
      .sort(sort)
      .skip(startIndex)
      .limit(limit);

    res.status(200).json({
      success: true,
      message: 'Leads fetched successfully',
      pagination: {
        page,
        limit,
        totalPages,
        totalLeads,
      },
      data: leads,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Get a single lead by ID
 * @route   GET /api/leads/:id
 * @access  Private
 */
const getLeadById = async (req, res, next) => {
  try {
    const lead = await Lead.findById(req.params.id)
      .populate('assignedTo', 'name email avatar department phone')
      .populate('createdBy', 'name email avatar')
      .populate('notes.addedBy', 'name avatar');

    if (!lead) {
      return res.status(404).json({
        success: false,
        error: 'Lead not found',
      });
    }

    // Authorization: standard users can only read their owned/assigned leads
    if (
      req.user.role !== 'admin' &&
      lead.createdBy.toString() !== req.user._id.toString() &&
      lead.assignedTo?.toString() !== req.user._id.toString()
    ) {
      return res.status(403).json({
        success: false,
        error: 'Not authorized to view this lead details',
      });
    }

    res.status(200).json({
      success: true,
      message: 'Lead fetched successfully',
      data: lead,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Create a new lead
 * @route   POST /api/leads
 * @access  Private
 */
const createLead = async (req, res, next) => {
  try {
    const leadData = {
      ...req.body,
      createdBy: req.user._id,
    };

    // If unassigned in standard creation, default to creator
    if (!leadData.assignedTo) {
      leadData.assignedTo = req.user._id;
    }

    const lead = await Lead.create(leadData);

    // Audit log
    await logActivity(
      req.user._id,
      'Created lead',
      'Lead',
      lead._id,
      `Lead "${lead.name}" successfully created for company "${lead.company || 'N/A'}"`,
      req.ip
    );

    res.status(201).json({
      success: true,
      message: 'Lead created successfully',
      data: lead,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Update a lead
 * @route   PUT /api/leads/:id
 * @access  Private
 */
const updateLead = async (req, res, next) => {
  try {
    let lead = await Lead.findById(req.params.id);

    if (!lead) {
      return res.status(404).json({
        success: false,
        error: 'Lead not found',
      });
    }

    // Authorization: standard users can only edit their owned/assigned leads
    if (
      req.user.role !== 'admin' &&
      lead.createdBy.toString() !== req.user._id.toString() &&
      lead.assignedTo?.toString() !== req.user._id.toString()
    ) {
      return res.status(403).json({
        success: false,
        error: 'Not authorized to modify this lead information',
      });
    }

    // Record audit details before changing values
    const changedDetails = [];
    if (req.body.status && req.body.status !== lead.status) {
      changedDetails.push(`status shifted from "${lead.status}" to "${req.body.status}"`);
    }
    if (req.body.value && req.body.value !== lead.value) {
      changedDetails.push(`deal value updated from ${lead.value} to ${req.body.value}`);
    }

    // Update fields
    lead = await Lead.findByIdAndUpdate(req.params.id, req.body, {
      new: true,
      runValidators: true,
    });

    // Audit log
    await logActivity(
      req.user._id,
      'Updated lead',
      'Lead',
      lead._id,
      `Lead "${lead.name}" updated. ${changedDetails.join(', ')}`,
      req.ip
    );

    res.status(200).json({
      success: true,
      message: 'Lead updated successfully',
      data: lead,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Delete a lead (Admin Only)
 * @route   DELETE /api/leads/:id
 * @access  Private/Admin
 */
const deleteLead = async (req, res, next) => {
  try {
    const lead = await Lead.findById(req.params.id);

    if (!lead) {
      return res.status(404).json({
        success: false,
        error: 'Lead not found',
      });
    }

    await Lead.findByIdAndDelete(req.params.id);

    // Audit log
    await logActivity(
      req.user._id,
      'Deleted lead',
      'Lead',
      lead._id,
      `Lead "${lead.name}" from company "${lead.company || 'N/A'}" was permanently deleted`,
      req.ip
    );

    res.status(200).json({
      success: true,
      message: 'Lead permanently deleted',
      data: {},
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Add a note / comment to a lead
 * @route   POST /api/leads/:id/notes
 * @access  Private
 */
const addLeadNote = async (req, res, next) => {
  try {
    const lead = await Lead.findById(req.params.id);

    if (!lead) {
      return res.status(404).json({
        success: false,
        error: 'Lead not found',
      });
    }

    // Authorization: standard users can only comment on their owned/assigned leads
    if (
      req.user.role !== 'admin' &&
      lead.createdBy.toString() !== req.user._id.toString() &&
      lead.assignedTo?.toString() !== req.user._id.toString()
    ) {
      return res.status(403).json({
        success: false,
        error: 'Not authorized to add notes to this lead',
      });
    }

    if (!req.body.text || !req.body.text.trim()) {
      return res.status(400).json({
        success: false,
        error: 'Note content cannot be empty',
      });
    }

    const newNote = {
      text: req.body.text.trim(),
      addedBy: req.user._id,
      addedAt: new Date(),
    };

    lead.notes.push(newNote);
    await lead.save();

    // Fetch the updated note with user details for immediate client rendering
    const updatedLead = await Lead.findById(lead._id).populate('notes.addedBy', 'name avatar');
    const savedNote = updatedLead.notes[updatedLead.notes.length - 1];

    // Audit log
    await logActivity(
      req.user._id,
      'Added note to lead',
      'Lead',
      lead._id,
      `Added note to lead "${lead.name}": "${req.body.text.substring(0, 30)}..."`,
      req.ip
    );

    res.status(201).json({
      success: true,
      message: 'Note added successfully',
      data: savedNote,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Export filtered leads as CSV
 * @route   GET /api/leads/export/csv
 * @access  Private/Admin
 */
const exportLeads = async (req, res, next) => {
  try {
    const queryObj = buildLeadQueryObj(req);

    // Fetch leads without pagination limit, populated with assignee and creator names
    const leads = await Lead.find(queryObj)
      .populate('assignedTo', 'name')
      .populate('createdBy', 'name')
      .sort({ createdAt: -1 });

    const csvData = exportLeadsToCSV(leads);

    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', 'attachment; filename=leads_export.csv');
    
    // Log export operation
    await logActivity(
      req.user._id,
      'Exported leads to CSV',
      'System',
      null,
      `Exported ${leads.length} matching leads records to spreadsheet standard CSV format`,
      req.ip
    );

    return res.status(200).send(csvData);
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getLeads,
  getLeadById,
  createLead,
  updateLead,
  deleteLead,
  addLeadNote,
  exportLeads,
};
