const fs = require('fs');
const path = require('path');
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const config = require('../config/env');
const User = require('../models/User');
const Organization = require('../models/Organization');
const Workspace = require('../models/Workspace');
const Project = require('../models/Project');
const ServiceRequest = require('../models/ServiceRequest');
const Assignment = require('../models/Assignment');
const Asset = require('../models/Asset');
const Deliverable = require('../models/Deliverable');
const RevisionRequest = require('../models/RevisionRequest');
const ChangeOrder = require('../models/ChangeOrder');
const ActivityLog = require('../models/ActivityLog');
const { ROLES } = require('../constants/roles');
const { PROJECT_STATUSES } = require('../constants/projectStatuses');

function ensureSampleSvgFile(relativeKey, title, subtitle, bgTop, bgBottom) {
  const fullPath = path.resolve(config.uploadDir, relativeKey);
  fs.mkdirSync(path.dirname(fullPath), { recursive: true });
  const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="1280" height="720" viewBox="0 0 1280 720">
  <defs>
    <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="${bgTop}" />
      <stop offset="100%" stop-color="${bgBottom}" />
    </linearGradient>
  </defs>
  <rect width="1280" height="720" fill="url(#sky)" />
  <rect x="0" y="540" width="1280" height="180" fill="#1e293b" />
  <rect x="260" y="160" width="760" height="380" rx="8" fill="#0f172a" stroke="#38bdf8" stroke-width="3" />
  <rect x="310" y="210" width="180" height="120" fill="#0284c7" opacity="0.35" stroke="#7dd3fc" stroke-width="2" />
  <rect x="540" y="210" width="200" height="120" fill="#0284c7" opacity="0.35" stroke="#7dd3fc" stroke-width="2" />
  <rect x="790" y="210" width="180" height="120" fill="#f59e0b" opacity="0.35" stroke="#fcd34d" stroke-width="2" />
  <rect x="310" y="370" width="660" height="130" fill="#1e293b" stroke="#64748b" stroke-width="2" />
  <text x="640" y="95" text-anchor="middle" fill="#f8fafc" font-family="Arial, sans-serif" font-size="30" font-weight="bold">${title}</text>
  <text x="640" y="640" text-anchor="middle" fill="#94a3b8" font-family="monospace" font-size="20">${subtitle}</text>
</svg>`;
  fs.writeFileSync(fullPath, svg, 'utf8');
  return Buffer.byteLength(svg, 'utf8');
}

async function ensureUser(data, passwordHash) {
  let user = await User.findOne({ email: data.email });
  if (!user) {
    user = await User.create({
      ...data,
      passwordHash,
      accountStatus: 'ACTIVE'
    });
    console.log(`Created user: [${data.role}] ${data.email}`);
  } else {
    user.workspaceId = data.workspaceId;
    user.organizationId = data.organizationId || user.organizationId;
    await user.save();
  }
  return user;
}

async function seedDatabase() {
  try {
    const mongoUri = config.mongoUri || config.mongodbUri || process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/archvizon';
    console.log('Connecting to MongoDB at:', mongoUri);
    await mongoose.connect(mongoUri);
    console.log('Connected to MongoDB successfully.');

    const defaultPassword = 'Password123!';
    const passwordHash = await bcrypt.hash(defaultPassword, 10);

    // =========================================================
    // STUDIO 1: XYZ Visualizations (Primary MVP Demo Studio)
    // =========================================================
    let xyzWorkspace = await Workspace.findOne({ slug: 'xyz-visualizations' });
    if (!xyzWorkspace) {
      xyzWorkspace = await Workspace.create({
        name: 'XYZ Visualizations',
        slug: 'xyz-visualizations',
        branding: {
          brandName: 'XYZ Visualizations',
          primaryColor: '#0284c7'
        },
        plan: 'PRO',
        status: 'ACTIVE'
      });
    }

    let xyzOrg = await Organization.findOne({ contactEmail: 'owner@xyzviz.com' });
    if (!xyzOrg) {
      xyzOrg = await Organization.create({
        name: 'ABC Developers',
        organizationType: 'DEVELOPER',
        contactEmail: 'owner@xyzviz.com',
        ownerId: new mongoose.Types.ObjectId(),
        workspaceId: xyzWorkspace._id,
        memberIds: []
      });
    }

    const xyzOwner = await ensureUser(
      {
        name: 'Ramesh Sharma (ABC Developers)',
        email: 'owner@xyzviz.com',
        role: ROLES.FIRM_OWNER,
        accountType: 'FIRM',
        organization: 'ABC Developers',
        organizationId: xyzOrg._id,
        workspaceId: xyzWorkspace._id
      },
      passwordHash
    );

    xyzOrg.ownerId = xyzOwner._id;
    xyzOrg.workspaceId = xyzWorkspace._id;

    const xyzPM = await ensureUser(
      {
        name: 'Priya Verma (XYZ PM)',
        email: 'pm@xyzviz.com',
        role: ROLES.PROJECT_MANAGER,
        accountType: 'FIRM',
        organization: 'XYZ Visualizations',
        organizationId: xyzOrg._id,
        workspaceId: xyzWorkspace._id
      },
      passwordHash
    );

    const xyzArtist = await ensureUser(
      {
        name: 'Arjun Mehta (XYZ 3D Artist)',
        email: 'artist@xyzviz.com',
        role: ROLES.VISUALIZATION_ARTIST,
        accountType: 'FIRM',
        organization: 'XYZ Visualizations',
        organizationId: xyzOrg._id,
        workspaceId: xyzWorkspace._id
      },
      passwordHash
    );

    const xyzAdmin = await ensureUser(
      {
        name: 'Vikram Studio Admin',
        email: 'admin@xyzviz.com',
        role: ROLES.ADMIN,
        accountType: 'FIRM',
        organization: 'XYZ Visualizations',
        organizationId: xyzOrg._id,
        workspaceId: xyzWorkspace._id
      },
      passwordHash
    );

    // Keep standard demo accounts mapped to XYZ Visualizations for convenience
    await ensureUser(
      {
        name: 'Michael Developer',
        email: 'owner@developer.com',
        role: ROLES.FIRM_OWNER,
        accountType: 'FIRM',
        organization: 'ABC Developers',
        organizationId: xyzOrg._id,
        workspaceId: xyzWorkspace._id
      },
      passwordHash
    );
    await ensureUser(
      {
        name: 'Alex Administrator',
        email: 'admin@archvizon.com',
        role: ROLES.ADMIN,
        accountType: 'FIRM',
        organization: 'XYZ Visualizations',
        organizationId: xyzOrg._id,
        workspaceId: xyzWorkspace._id
      },
      passwordHash
    );
    await ensureUser(
      {
        name: 'Sarah ProjectManager',
        email: 'pm@archvizon.com',
        role: ROLES.PROJECT_MANAGER,
        accountType: 'FIRM',
        organization: 'XYZ Visualizations',
        organizationId: xyzOrg._id,
        workspaceId: xyzWorkspace._id
      },
      passwordHash
    );
    await ensureUser(
      {
        name: 'David 3DArtist',
        email: 'artist@archvizon.com',
        role: ROLES.VISUALIZATION_ARTIST,
        accountType: 'FIRM',
        organization: 'XYZ Visualizations',
        organizationId: xyzOrg._id,
        workspaceId: xyzWorkspace._id
      },
      passwordHash
    );

    xyzWorkspace.ownerId = xyzAdmin._id;
    await xyzWorkspace.save();

    xyzOrg.memberIds = [xyzOwner._id, xyzPM._id, xyzArtist._id, xyzAdmin._id];
    await xyzOrg.save();

    // Seed Primary Demo Project: "Luxury Apartment, Gorakhpur"
    let gorakhpurProject = await Project.findOne({
      name: 'Luxury Apartment, Gorakhpur',
      workspaceId: xyzWorkspace._id
    });

    if (!gorakhpurProject) {
      gorakhpurProject = await Project.create({
        projectCode: 'AV-XYZ-GKP01',
        name: 'Luxury Apartment, Gorakhpur',
        description:
          'High-end 8-story residential apartment facade visualization with landscaped podium, evening lighting mood, and warm travertine cladding.',
        propertyType: 'RESIDENTIAL',
        location: {
          address: 'Civil Lines',
          city: 'Gorakhpur',
          country: 'India'
        },
        ownerId: xyzOwner._id,
        organizationId: xyzOrg._id,
        workspaceId: xyzWorkspace._id,
        agreement: {
          clientName: 'ABC Developers',
          budget: 50000,
          currency: 'INR',
          agreedDeliverablesSummary: '5 Exterior Photorealistic Renders (4K)',
          includedRevisionRounds: 3,
          extraCameraAnglePrice: 3000,
          majorChangePolicy:
            'Structural facade changes, extra floors, or additional camera angles beyond the 5 agreed views require an approved Change Order.',
          scopeRules: [
            'Up to 3 included revision rounds on agreed camera views',
            'Material, lighting, and landscaping tweaks included within rounds',
            'Extra camera angles billed at ₹3,000 per view',
            'Structural geometry changes require Change Order approval before work begins'
          ],
          agreedAt: new Date()
        },
        status: PROJECT_STATUSES.OWNER_REVIEW,
        reviewToken: 'xyz-gorakhpur-review-2026',
        reviewLinkEnabled: true,
        reviewTokenCreatedAt: new Date(),
        deadline: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000)
      });

      const srv = await ServiceRequest.create({
        projectId: gorakhpurProject._id,
        serviceType: 'CGI_RENDERING',
        requirements: {
          viewTypes: ['EXTERIOR_FRONT', 'EXTERIOR_DUSK', 'AERIAL'],
          dayNight: 'DUSK',
          notes: 'Emphasize warm balcony cove lighting and travertine stone louvers.'
        },
        outputSpecifications: { resolution: '4K', aspectRatio: '16:9' },
        status: 'IN_PROGRESS'
      });

      await Assignment.create({
        projectId: gorakhpurProject._id,
        serviceRequestId: srv._id,
        assignedTo: xyzArtist._id,
        assignedBy: xyzPM._id,
        roleOnProject: 'VISUALIZATION_ARTIST'
      });

      // Create v1 and v2 render files
      const v1Key = 'projects/xyz-gorakhpur-front-v1.svg';
      const v2Key = 'projects/xyz-gorakhpur-front-v2.svg';
      const v1Size = ensureSampleSvgFile(
        v1Key,
        'Luxury Apartment, Gorakhpur — Front Elevation (v1)',
        'Initial Daytime Clay & Material Pass • XYZ Visualizations',
        '#0c4a6e',
        '#38bdf8'
      );
      const v2Size = ensureSampleSvgFile(
        v2Key,
        'Luxury Apartment, Gorakhpur — Front Elevation (v2)',
        'Updated Warm Dusk Lighting & Balcony Glass • XYZ Visualizations',
        '#1e1b4b',
        '#c2410c'
      );

      const assetV1 = await Asset.create({
        projectId: gorakhpurProject._id,
        workspaceId: xyzWorkspace._id,
        serviceRequestId: srv._id,
        uploadedBy: xyzArtist._id,
        storageKey: v1Key,
        originalName: 'gorakhpur-front-elevation-v1.svg',
        mimeType: 'image/svg+xml',
        size: v1Size,
        category: 'PREVIEW',
        visibility: 'OWNER_VISIBLE',
        version: 1
      });

      const assetV2 = await Asset.create({
        projectId: gorakhpurProject._id,
        workspaceId: xyzWorkspace._id,
        serviceRequestId: srv._id,
        uploadedBy: xyzArtist._id,
        storageKey: v2Key,
        originalName: 'gorakhpur-front-elevation-v2.svg',
        mimeType: 'image/svg+xml',
        size: v2Size,
        category: 'PREVIEW',
        visibility: 'OWNER_VISIBLE',
        version: 2
      });

      const delivV1 = await Deliverable.create({
        projectId: gorakhpurProject._id,
        workspaceId: xyzWorkspace._id,
        serviceRequestId: srv._id,
        assetId: assetV1._id,
        deliverableType: 'IMAGE_RENDER',
        version: 1,
        title: 'Front Facade Elevation',
        notes: 'Initial daytime elevation pass for material & lighting review.',
        uploadedBy: xyzArtist._id,
        reviewStatus: 'REVISION_REQUESTED'
      });

      const delivV2 = await Deliverable.create({
        projectId: gorakhpurProject._id,
        workspaceId: xyzWorkspace._id,
        serviceRequestId: srv._id,
        assetId: assetV2._id,
        deliverableType: 'IMAGE_RENDER',
        version: 2,
        parentDeliverableId: delivV1._id,
        title: 'Front Facade Elevation',
        notes: 'Applied warm travertine tone and softened balcony glass reflection from Round 1.',
        uploadedBy: xyzArtist._id,
        reviewStatus: 'READY_FOR_OWNER'
      });

      // Pinned revisions (1 INCLUDED on v1 resolved, 1 STUDIO_CORRECTION, 1 ADDITIONAL_WORK on v2)
      await RevisionRequest.create({
        deliverableId: delivV1._id,
        projectId: gorakhpurProject._id,
        workspaceId: xyzWorkspace._id,
        requestedBy: xyzOwner._id,
        requestedByName: xyzOwner.name,
        description: 'Please warm up the travertine cladding tone and switch sky to golden dusk.',
        pin: { x: 42.5, y: 36.2, locationLabel: 'Facade Cladding' },
        pinNumber: 1,
        assessment: 'INCLUDED',
        assessedBy: xyzPM._id,
        assessedAt: new Date(),
        assessmentReason: 'Material & lighting adjustments are covered under Included Round 1.',
        status: 'RESOLVED',
        response: {
          message: 'Updated cladding warmth and dusk lighting in v2.',
          respondedBy: xyzArtist._id,
          respondedAt: new Date()
        }
      });

      await RevisionRequest.create({
        deliverableId: delivV1._id,
        projectId: gorakhpurProject._id,
        workspaceId: xyzWorkspace._id,
        requestedBy: xyzOwner._id,
        requestedByName: xyzOwner.name,
        description: 'Left parapet coping texture appears stretched on corner.',
        pin: { x: 26.0, y: 24.5, locationLabel: 'Left Parapet' },
        pinNumber: 2,
        assessment: 'STUDIO_CORRECTION',
        assessedBy: xyzPM._id,
        assessedAt: new Date(),
        assessmentReason: 'UV mapping glitch fixed at no charge; does not count toward client rounds.',
        status: 'RESOLVED',
        response: {
          message: 'Fixed UV scale on parapet coping in v2.',
          respondedBy: xyzArtist._id,
          respondedAt: new Date()
        }
      });

      const extraAngleRev = await RevisionRequest.create({
        deliverableId: delivV2._id,
        projectId: gorakhpurProject._id,
        workspaceId: xyzWorkspace._id,
        requestedBy: xyzOwner._id,
        requestedByName: xyzOwner.name,
        description: 'Can we also add a new rear-garden poolside night camera view?',
        pin: { x: 74.0, y: 64.0, locationLabel: 'Rear Garden Angle' },
        pinNumber: 1,
        assessment: 'ADDITIONAL_WORK',
        additionalCost: 3000,
        deadlineImpactDays: 2,
        assessedBy: xyzPM._id,
        assessedAt: new Date(),
        assessmentReason: 'New camera view beyond the 5 agreed exterior views (₹3,000 extra camera angle rate).',
        status: 'OPEN'
      });

      const co = await ChangeOrder.create({
        workspaceId: xyzWorkspace._id,
        projectId: gorakhpurProject._id,
        revisionRequestIds: [extraAngleRev._id],
        title: 'Additional Rear-Garden Poolside Camera Angle',
        reason: 'Requested 6th camera view outside the original 5-render package.',
        currency: 'INR',
        originalProjectPrice: 50000,
        additionalAmount: 3000,
        revisedProjectPrice: 53000,
        deadlineImpactDays: 2,
        status: 'AWAITING_APPROVAL',
        createdBy: xyzPM._id
      });

      extraAngleRev.changeOrderId = co._id;
      await extraAngleRev.save();

      await ActivityLog.create({
        actorId: xyzPM._id,
        actorName: xyzPM.name,
        projectId: gorakhpurProject._id,
        workspaceId: xyzWorkspace._id,
        action: 'CHANGE_ORDER_CREATED',
        entityType: 'CHANGE_ORDER',
        entityId: co._id,
        metadata: {
          title: co.title,
          originalProjectPrice: 50000,
          additionalAmount: 3000,
          revisedProjectPrice: 53000
        }
      });
    }

    // =========================================================
    // STUDIO 2: Lumen 3D Studio (Tenant Isolation Verification)
    // =========================================================
    let lumenWorkspace = await Workspace.findOne({ slug: 'lumen-3d' });
    if (!lumenWorkspace) {
      lumenWorkspace = await Workspace.create({
        name: 'Lumen 3D Studio',
        slug: 'lumen-3d',
        branding: {
          brandName: 'Lumen 3D Studio',
          primaryColor: '#7c3aed'
        },
        plan: 'STARTER',
        status: 'ACTIVE'
      });
    }

    let lumenOrg = await Organization.findOne({ contactEmail: 'owner@lumen3d.com' });
    if (!lumenOrg) {
      lumenOrg = await Organization.create({
        name: 'Lumen Realty Pune',
        organizationType: 'DEVELOPER',
        contactEmail: 'owner@lumen3d.com',
        ownerId: new mongoose.Types.ObjectId(),
        workspaceId: lumenWorkspace._id,
        memberIds: []
      });
    }

    const lumenOwner = await ensureUser(
      {
        name: 'Karan Joshi (Lumen Client)',
        email: 'owner@lumen3d.com',
        role: ROLES.FIRM_OWNER,
        accountType: 'FIRM',
        organization: 'Lumen Realty Pune',
        organizationId: lumenOrg._id,
        workspaceId: lumenWorkspace._id
      },
      passwordHash
    );

    const lumenPM = await ensureUser(
      {
        name: 'Neha Kulkarni (Lumen PM)',
        email: 'pm@lumen3d.com',
        role: ROLES.PROJECT_MANAGER,
        accountType: 'FIRM',
        organization: 'Lumen 3D Studio',
        organizationId: lumenOrg._id,
        workspaceId: lumenWorkspace._id
      },
      passwordHash
    );

    lumenWorkspace.ownerId = lumenPM._id;
    await lumenWorkspace.save();
    lumenOrg.ownerId = lumenOwner._id;
    lumenOrg.memberIds = [lumenOwner._id, lumenPM._id];
    await lumenOrg.save();

    const existingLumenProject = await Project.findOne({
      name: 'Skyline Commercial Plaza, Pune',
      workspaceId: lumenWorkspace._id
    });
    if (!existingLumenProject) {
      await Project.create({
        projectCode: 'AV-LMN-PNQ01',
        name: 'Skyline Commercial Plaza, Pune',
        description: 'Glass curtain-wall commercial plaza exterior & atrium render package.',
        propertyType: 'COMMERCIAL',
        location: { address: 'Baner Road', city: 'Pune', country: 'India' },
        ownerId: lumenOwner._id,
        organizationId: lumenOrg._id,
        workspaceId: lumenWorkspace._id,
        agreement: {
          clientName: 'Lumen Realty Pune',
          budget: 75000,
          currency: 'INR',
          agreedDeliverablesSummary: '4 Commercial Exterior + 2 Atrium Renders',
          includedRevisionRounds: 2,
          extraCameraAnglePrice: 4500,
          majorChangePolicy: 'Structural changes require Change Order approval.',
          scopeRules: ['2 included revision rounds'],
          agreedAt: new Date()
        },
        status: PROJECT_STATUSES.IN_PROGRESS,
        reviewToken: 'lumen-pune-review-2026',
        reviewLinkEnabled: true,
        reviewTokenCreatedAt: new Date()
      });
    }

    console.log('\nDual-studio database seeding complete!');
    console.log('Studio 1 (XYZ Visualizations): pm@xyzviz.com / owner@xyzviz.com / artist@xyzviz.com (Password123!)');
    console.log('Client Review Portal Demo URL: /review/xyz-gorakhpur-review-2026');
    console.log('Studio 2 (Lumen 3D Studio): pm@lumen3d.com / owner@lumen3d.com (Password123!)');
    process.exit(0);
  } catch (err) {
    console.error('Seeding failed:', err.message);
    process.exit(1);
  }
}

seedDatabase();
