const mongoose = require('mongoose');

const revisionRequestSchema = new mongoose.Schema(
  {
    deliverableId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Deliverable',
      required: [true, 'Deliverable ID is required'],
      index: true
    },
    projectId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Project',
      required: [true, 'Project ID is required'],
      index: true
    },
    workspaceId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Workspace',
      default: null,
      index: true
    },
    requestedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null
    },
    requestedByName: {
      type: String,
      trim: true,
      default: ''
    },
    requestedByEmail: {
      type: String,
      trim: true,
      default: ''
    },
    attachmentAssetId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Asset',
      default: null
    },
    attachmentName: {
      type: String,
      trim: true,
      default: ''
    },
    description: {
      type: String,
      required: [true, 'Revision description is required'],
      trim: true
    },
    pin: {
      x: { type: Number, min: 0, max: 100, default: null },
      y: { type: Number, min: 0, max: 100, default: null },
      locationLabel: { type: String, trim: true, default: '' }
    },
    pinNumber: {
      type: Number,
      default: null
    },
    assessment: {
      type: String,
      enum: ['PENDING', 'INCLUDED', 'ADDITIONAL_WORK', 'STUDIO_CORRECTION'],
      default: 'PENDING',
      index: true
    },
    additionalCost: {
      type: Number,
      min: 0,
      default: 0
    },
    deadlineImpactDays: {
      type: Number,
      min: 0,
      default: 0
    },
    assessedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null
    },
    assessedAt: {
      type: Date,
      default: null
    },
    assessmentReason: {
      type: String,
      trim: true,
      default: ''
    },
    exceededIncludedRounds: {
      type: Boolean,
      default: false
    },
    changeOrderId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'ChangeOrder',
      default: null
    },
    status: {
      type: String,
      enum: ['OPEN', 'IN_PROGRESS', 'RESOLVED', 'DECLINED'],
      default: 'OPEN'
    },
    response: {
      message: { type: String, default: '' },
      respondedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
      respondedAt: { type: Date }
    }
  },
  {
    timestamps: true
  }
);

const RevisionRequest = mongoose.model('RevisionRequest', revisionRequestSchema);

module.exports = RevisionRequest;
