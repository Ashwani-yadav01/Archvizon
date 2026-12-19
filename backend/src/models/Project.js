const mongoose = require('mongoose');
const { PROJECT_STATUSES, ALL_STATUSES } = require('../constants/projectStatuses');

const projectSchema = new mongoose.Schema(
  {
    projectCode: {
      type: String,
      unique: true,
      trim: true,
      index: true
    },
    name: {
      type: String,
      required: [true, 'Project name is required'],
      trim: true,
      maxlength: [150, 'Project name cannot exceed 150 characters']
    },
    description: {
      type: String,
      trim: true,
      default: ''
    },
    propertyType: {
      type: String,
      enum: ['RESIDENTIAL', 'COMMERCIAL', 'MIXED_USE', 'HOSPITALITY', 'INDUSTRIAL', 'OTHER'],
      default: 'RESIDENTIAL'
    },
    location: {
      address: { type: String, default: '' },
      city: { type: String, default: '' },
      country: { type: String, default: '' }
    },
    ownerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Firm Owner ID is required'],
      index: true
    },
    organizationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Organization',
      default: null,
      index: true
    },
    workspaceId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Workspace',
      default: null,
      index: true
    },
    invitedClientIds: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        index: true
      }
    ],
    agreement: {
      budget: {
        type: Number,
        min: [0, 'Budget cannot be negative'],
        default: 0
      },
      currency: {
        type: String,
        enum: ['INR', 'USD', 'EUR', 'GBP', 'AED'],
        default: 'INR',
        trim: true,
        uppercase: true
      },
      agreedDeliverablesSummary: {
        type: String,
        trim: true,
        default: ''
      },
      includedRevisionRounds: {
        type: Number,
        min: [0, 'Included revision rounds cannot be negative'],
        default: 2
      },
      extraCameraAnglePrice: {
        type: Number,
        min: [0, 'Extra camera angle price cannot be negative'],
        default: 0
      },
      majorChangePolicy: {
        type: String,
        trim: true,
        default: ''
      },
      scopeRules: {
        type: [String],
        default: []
      },
      clientName: {
        type: String,
        trim: true,
        default: ''
      },
      agreedAt: {
        type: Date,
        default: null
      },
      lockedAt: {
        type: Date,
        default: null
      },
      lockedBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        default: null
      },
      lockedByName: {
        type: String,
        trim: true,
        default: ''
      },
      clientAccepted: {
        type: Boolean,
        default: false
      },
      clientAcceptedAt: {
        type: Date,
        default: null
      },
      clientAcceptedByName: {
        type: String,
        trim: true,
        default: ''
      }
    },
    status: {
      type: String,
      enum: ALL_STATUSES,
      default: PROJECT_STATUSES.DRAFT,
      index: true
    },
    deadline: {
      type: Date
    },
    thumbnailUrl: {
      type: String,
      default: ''
    },
    activeSceneId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Scene',
      default: null
    },
    reviewToken: {
      type: String,
      unique: true,
      sparse: true,
      trim: true,
      index: true
    },
    reviewLinkEnabled: {
      type: Boolean,
      default: false
    },
    reviewTokenCreatedAt: {
      type: Date,
      default: null
    },
    clarificationRequest: {
      message: { type: String, default: '' },
      requestedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
      requestedAt: { type: Date },
      response: { type: String, default: '' },
      resolvedAt: { type: Date },
      resolved: { type: Boolean, default: false }
    },
    metadata: {
      type: Map,
      of: String
    }
  },
  {
    timestamps: true
  }
);

// Auto-generate project code before saving if not present
projectSchema.pre('save', async function (next) {
  if (!this.projectCode) {
    const timestamp = Date.now().toString(36).toUpperCase();
    const random = Math.floor(1000 + Math.random() * 9000);
    this.projectCode = `AV-${timestamp}-${random}`;
  }
  next();
});

const Project = mongoose.model('Project', projectSchema);

module.exports = Project;
