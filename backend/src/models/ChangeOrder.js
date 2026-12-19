const mongoose = require('mongoose');

const changeOrderSchema = new mongoose.Schema(
  {
    workspaceId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Workspace',
      default: null,
      index: true
    },
    projectId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Project',
      required: [true, 'Project ID is required'],
      index: true
    },
    revisionRequestIds: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'RevisionRequest'
      }
    ],
    title: {
      type: String,
      required: [true, 'Change order title is required'],
      trim: true,
      maxlength: [200, 'Change order title cannot exceed 200 characters']
    },
    reason: {
      type: String,
      trim: true,
      default: ''
    },
    currency: {
      type: String,
      enum: ['INR', 'USD', 'EUR', 'GBP', 'AED'],
      default: 'INR',
      trim: true,
      uppercase: true
    },
    originalProjectPrice: {
      type: Number,
      min: [0, 'Original project price cannot be negative'],
      default: 0
    },
    additionalAmount: {
      type: Number,
      required: [true, 'Additional amount is required'],
      min: [0, 'Additional amount cannot be negative']
    },
    revisedProjectPrice: {
      type: Number,
      required: [true, 'Revised project price is required'],
      min: [0, 'Revised project price cannot be negative']
    },
    deadlineImpactDays: {
      type: Number,
      min: [0, 'Deadline impact days cannot be negative'],
      default: 0
    },
    status: {
      type: String,
      enum: ['AWAITING_APPROVAL', 'APPROVED', 'REJECTED'],
      default: 'AWAITING_APPROVAL',
      index: true
    },
    paymentStatus: {
      type: String,
      enum: ['UNPAID', 'PENDING', 'PAID', 'WAIVED'],
      default: 'UNPAID',
      index: true
    },
    paidAt: {
      type: Date,
      default: null
    },
    paymentMethod: {
      type: String,
      trim: true,
      default: ''
    },
    paymentReference: {
      type: String,
      trim: true,
      default: ''
    },
    invoiceNumber: {
      type: String,
      trim: true,
      default: ''
    },
    stripeSessionId: {
      type: String,
      trim: true,
      default: ''
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true
    },
    respondedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null
    },
    respondedByName: {
      type: String,
      trim: true,
      default: ''
    },
    respondedAt: {
      type: Date,
      default: null
    },
    responseNotes: {
      type: String,
      trim: true,
      default: ''
    }
  },
  {
    timestamps: true
  }
);

const ChangeOrder = mongoose.model('ChangeOrder', changeOrderSchema);

module.exports = ChangeOrder;
