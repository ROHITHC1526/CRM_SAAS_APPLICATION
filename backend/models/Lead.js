const mongoose = require('mongoose');

const NoteSchema = new mongoose.Schema({
  text: {
    type: String,
    required: true,
    trim: true,
  },
  addedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
  },
  addedAt: {
    type: Date,
    default: Date.now,
  },
});

const LeadSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Please provide a contact name'],
      trim: true,
    },
    email: {
      type: String,
      required: [true, 'Please provide an email address'],
      trim: true,
      lowercase: true,
      match: [
        /^\w+([\.-]?\w+)*@\w+([\.-]?\w+)*(\.\w{2,3})+$/,
        'Please provide a valid email address',
      ],
    },
    phone: {
      type: String,
      trim: true,
      default: '',
    },
    company: {
      type: String,
      trim: true,
      default: '',
    },
    website: {
      type: String,
      trim: true,
      default: '',
    },
    source: {
      type: String,
      enum: {
        values: ['Website', 'Referral', 'Social Media', 'Cold Call', 'Email Campaign', 'Event', 'Other'],
        message: '{VALUE} is not a valid lead source',
      },
      default: 'Other',
    },
    status: {
      type: String,
      enum: {
        values: ['New', 'Contacted', 'Interested', 'Negotiation', 'Converted', 'Closed'],
        message: '{VALUE} is not a valid lead status',
      },
      default: 'New',
    },
    priority: {
      type: String,
      enum: {
        values: ['Low', 'Medium', 'High'],
        message: '{VALUE} is not a valid lead priority',
      },
      default: 'Medium',
    },
    value: {
      type: Number,
      default: 0,
      min: [0, 'Lead value cannot be negative'],
    },
    notes: [NoteSchema],
    assignedTo: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Lead must be associated with a creator'],
    },
    followUpDate: {
      type: Date,
    },
    tags: [
      {
        type: String,
        trim: true,
      },
    ],
  },
  {
    timestamps: true,
  }
);

// Indexing for search performance
LeadSchema.index({ name: 'text', email: 'text', company: 'text' });

module.exports = mongoose.model('Lead', LeadSchema);
