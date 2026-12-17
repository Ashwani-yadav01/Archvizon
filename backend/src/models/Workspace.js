const mongoose = require('mongoose');

const workspaceSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Workspace name is required'],
      trim: true,
      minlength: [2, 'Workspace name must be at least 2 characters long'],
      maxlength: [150, 'Workspace name cannot exceed 150 characters']
    },
    slug: {
      type: String,
      required: [true, 'Workspace slug is required'],
      unique: true,
      lowercase: true,
      trim: true,
      index: true
    },
    branding: {
      brandName: { type: String, trim: true, default: '' },
      logoUrl: { type: String, trim: true, default: '' },
      primaryColor: { type: String, trim: true, default: '#0284c7' }
    },
    plan: {
      type: String,
      enum: ['FREE', 'STARTER', 'PRO', 'ENTERPRISE'],
      default: 'FREE'
    },
    status: {
      type: String,
      enum: ['ACTIVE', 'SUSPENDED', 'TRIAL'],
      default: 'ACTIVE',
      index: true
    },
    ownerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
      index: true
    }
  },
  {
    timestamps: true
  }
);

workspaceSchema.pre('validate', function (next) {
  if (!this.slug && this.name) {
    const baseSlug = this.name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '') || 'studio';
    const suffix = Math.floor(1000 + Math.random() * 9000);
    this.slug = `${baseSlug}-${suffix}`;
  }
  if (!this.branding) {
    this.branding = {};
  }
  if (!this.branding.brandName && this.name) {
    this.branding.brandName = this.name;
  }
  next();
});

const Workspace = mongoose.model('Workspace', workspaceSchema);

module.exports = Workspace;
