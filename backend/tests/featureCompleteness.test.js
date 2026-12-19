const fs = require('fs');
const path = require('path');
const request = require('supertest');
const mongoose = require('mongoose');
const sharp = require('sharp');
const app = require('../src/app');
const User = require('../src/models/User');
const Project = require('../src/models/Project');
const Asset = require('../src/models/Asset');
const Deliverable = require('../src/models/Deliverable');
const RevisionRequest = require('../src/models/RevisionRequest');
const ChangeOrder = require('../src/models/ChangeOrder');
const Assignment = require('../src/models/Assignment');
const ActivityLog = require('../src/models/ActivityLog');
const { ROLES } = require('../src/constants/roles');
const { PROJECT_STATUSES } = require('../src/constants/projectStatuses');
const { signToken } = require('../src/utils/token');
const { getLatestDeliverablePerTrack } = require('../src/utils/revisionHelpers');
const imageProcessingService = require('../src/services/imageProcessingService');
const storageService = require('../src/services/storageService');
const notificationService = require('../src/services/notificationService');

describe('Feature Completeness — Thumbnails, Watermarks, Multi-Version, Agreement Lock & Limits', () => {
  const wsAId = new mongoose.Types.ObjectId();
  const wsBId = new mongoose.Types.ObjectId();

  const ownerAId = new mongoose.Types.ObjectId().toString();
  const pmAId = new mongoose.Types.ObjectId().toString();
  const adminAId = new mongoose.Types.ObjectId().toString();
  const pmBId = new mongoose.Types.ObjectId().toString();

  const ownerAToken = signToken({ userId: ownerAId, email: 'owner@a.com', role: ROLES.FIRM_OWNER, workspaceId: wsAId.toString() });
  const pmAToken = signToken({ userId: pmAId, email: 'pm@a.com', role: ROLES.PROJECT_MANAGER, workspaceId: wsAId.toString() });
  const adminAToken = signToken({ userId: adminAId, email: 'admin@a.com', role: ROLES.ADMIN, workspaceId: wsAId.toString() });
  const pmBToken = signToken({ userId: pmBId, email: 'pm@b.com', role: ROLES.PROJECT_MANAGER, workspaceId: wsBId.toString() });

  const tempKeysToClean = [];

  beforeAll(() => {
    jest.spyOn(User, 'findById').mockImplementation((id) => {
      const idStr = id ? id.toString() : '';
      if (idStr === ownerAId) return Promise.resolve({ _id: id, id: idStr, name: 'ABC Owner', role: ROLES.FIRM_OWNER, workspaceId: wsAId, accountStatus: 'ACTIVE' });
      if (idStr === pmAId) return Promise.resolve({ _id: id, id: idStr, name: 'XYZ PM', role: ROLES.PROJECT_MANAGER, workspaceId: wsAId, accountStatus: 'ACTIVE' });
      if (idStr === adminAId) return Promise.resolve({ _id: id, id: idStr, name: 'Studio Admin', role: ROLES.ADMIN, workspaceId: wsAId, accountStatus: 'ACTIVE' });
      return Promise.resolve({ _id: id, id: idStr, name: 'Lumen PM', role: ROLES.PROJECT_MANAGER, workspaceId: wsBId, accountStatus: 'ACTIVE' });
    });
  });

  afterAll(async () => {
    for (const key of tempKeysToClean) {
      await storageService.deleteFile(key);
    }
    jest.restoreAllMocks();
  });

  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('1. Thumbnail Generation & Watermarking', () => {
    it('Generates downscaled WebP thumbnail and watermarked preview for raster images and SVGs', async () => {
      const pngBuffer = await sharp({
        create: { width: 1200, height: 800, channels: 3, background: { r: 210, g: 225, b: 245 } }
      })
        .png()
        .toBuffer();

      const thumb = await imageProcessingService.generateThumbnailBuffer(pngBuffer, {
        mimeType: 'image/png',
        originalName: 'facade.png'
      });
      expect(thumb).not.toBeNull();
      expect(thumb.mimeType).toBe('image/webp');
      const thumbMeta = await sharp(thumb.buffer).metadata();
      expect(thumbMeta.width).toBeLessThanOrEqual(480);

      const wm = await imageProcessingService.generateWatermarkedBuffer(pngBuffer, {
        mimeType: 'image/png',
        originalName: 'facade.png',
        watermarkText: 'ARCHVIZON • TEST'
      });
      expect(wm).not.toBeNull();
      expect(wm.buffer.length).toBeGreaterThan(0);

      const svgInput = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="800" height="600"><rect width="800" height="600" fill="#1e293b"/></svg>', 'utf8');
      const wmSvg = await imageProcessingService.generateWatermarkedBuffer(svgInput, {
        mimeType: 'image/svg+xml',
        originalName: 'render.svg',
        watermarkText: 'ARCHVIZON • SVGWM'
      });
      expect(wmSvg.mimeType).toBe('image/svg+xml');
      expect(wmSvg.buffer.toString('utf8')).toContain('ARCHVIZON');
      expect(wmSvg.buffer.toString('utf8')).toContain('patternTransform');
    });

    it('Streams thumbnail and watermarked preview for unapproved deliverables while preserving clean original on download', async () => {
      const pngBuffer = await sharp({
        create: { width: 900, height: 600, channels: 3, background: { r: 100, g: 140, b: 180 } }
      })
        .png()
        .toBuffer();

      const rawKey = `projects/test-wm-${Date.now()}.png`;
      await storageService.saveBuffer(rawKey, pngBuffer, 'image/png');
      tempKeysToClean.push(rawKey);

      const variants = await imageProcessingService.processAndSaveVariants({
        inputBuffer: pngBuffer,
        storageKey: rawKey,
        mimeType: 'image/png',
        originalName: 'facade.png',
        projectCode: 'AV-TEST-1'
      });
      expect(variants.thumbnailStorageKey).toBeTruthy();
      expect(variants.watermarkedStorageKey).toBeTruthy();
      tempKeysToClean.push(variants.thumbnailStorageKey, variants.watermarkedStorageKey);

      const delivId = new mongoose.Types.ObjectId();
      const projId = new mongoose.Types.ObjectId();
      jest.spyOn(Deliverable, 'findById').mockReturnValue({
        populate: jest.fn().mockResolvedValue({
          _id: delivId,
          projectId: projId,
          title: 'Front Facade',
          version: 1,
          deliverableType: 'IMAGE_RENDER',
          reviewStatus: 'READY_FOR_OWNER',
          assetId: {
            _id: new mongoose.Types.ObjectId(),
            storageKey: rawKey,
            thumbnailStorageKey: variants.thumbnailStorageKey,
            thumbnailMimeType: variants.thumbnailMimeType,
            watermarkedStorageKey: variants.watermarkedStorageKey,
            watermarkedMimeType: variants.watermarkedMimeType,
            mimeType: 'image/png',
            originalName: 'facade.png',
            size: pngBuffer.length
          }
        })
      });
      jest.spyOn(Project, 'findById').mockResolvedValue({
        _id: projId,
        ownerId: new mongoose.Types.ObjectId(ownerAId),
        workspaceId: wsAId,
        projectCode: 'AV-TEST-1'
      });

      const thumbRes = await request(app)
        .get(`/api/v1/deliverables/${delivId}/preview?variant=thumb`)
        .set('Authorization', `Bearer ${ownerAToken}`);
      expect(thumbRes.status).toBe(200);
      expect(thumbRes.headers['content-type']).toContain('image/webp');

      const wmRes = await request(app)
        .get(`/api/v1/deliverables/${delivId}/preview`)
        .set('Authorization', `Bearer ${ownerAToken}`);
      expect(wmRes.status).toBe(200);
      expect(wmRes.headers['content-disposition']).toContain('preview_facade.png');
    });
  });

  describe('2. Multi-Version Track Approval & Completion', () => {
    it('getLatestDeliverablePerTrack selects latest version per parentDeliverableId track', () => {
      const id1 = new mongoose.Types.ObjectId();
      const id2 = new mongoose.Types.ObjectId();
      const tracks = getLatestDeliverablePerTrack([
        { _id: id1, parentDeliverableId: null, version: 1, reviewStatus: 'REVISION_REQUESTED' },
        { _id: new mongoose.Types.ObjectId(), parentDeliverableId: id1, version: 2, reviewStatus: 'APPROVED' },
        { _id: id2, parentDeliverableId: null, version: 1, reviewStatus: 'READY_FOR_OWNER' }
      ]);
      expect(tracks).toHaveLength(2);
      const track1 = tracks.find((t) => (t.parentDeliverableId || t._id).toString() === id1.toString());
      expect(track1.version).toBe(2);
      expect(track1.reviewStatus).toBe('APPROVED');
    });

    it('POST /api/v1/projects/:id/complete succeeds when v1 was REVISION_REQUESTED but v2 on same track is APPROVED', async () => {
      const projId = new mongoose.Types.ObjectId();
      const v1Id = new mongoose.Types.ObjectId();
      const mockProject = {
        _id: projId,
        name: 'Track Project',
        ownerId: new mongoose.Types.ObjectId(ownerAId),
        workspaceId: wsAId,
        status: PROJECT_STATUSES.APPROVED,
        save: jest.fn().mockResolvedValue(true)
      };

      jest.spyOn(Project, 'findById').mockResolvedValue(mockProject);
      jest.spyOn(Deliverable, 'find').mockResolvedValue([
        { _id: v1Id, parentDeliverableId: null, version: 1, reviewStatus: 'REVISION_REQUESTED' },
        { _id: new mongoose.Types.ObjectId(), parentDeliverableId: v1Id, version: 2, reviewStatus: 'APPROVED' }
      ]);
      jest.spyOn(notificationService, 'createNotification').mockResolvedValue(true);
      jest.spyOn(ActivityLog, 'create').mockResolvedValue(true);

      const res = await request(app)
        .post(`/api/v1/projects/${projId}/complete`)
        .set('Authorization', `Bearer ${pmAToken}`);

      expect(res.status).toBe(200);
      expect(mockProject.status).toBe(PROJECT_STATUSES.COMPLETED);
    });
  });

  describe('3. Agreement Locking & Diff Audit History', () => {
    it('Locks agreement, blocks non-admin edits afterwards, allows ADMIN override, and logs diff snapshots', async () => {
      const projId = new mongoose.Types.ObjectId();
      const mockProject = {
        _id: projId,
        name: 'Emerald Bay',
        ownerId: new mongoose.Types.ObjectId(ownerAId),
        workspaceId: wsAId,
        status: PROJECT_STATUSES.SUBMITTED,
        agreement: {
          budget: 50000,
          currency: 'INR',
          includedRevisionRounds: 2,
          clientName: 'ABC Developers',
          lockedAt: null
        },
        save: jest.fn().mockResolvedValue(true)
      };

      jest.spyOn(Project, 'findById').mockResolvedValue(mockProject);
      const logSpy = jest.spyOn(ActivityLog, 'create').mockResolvedValue(true);
      jest.spyOn(notificationService, 'notifyStaff').mockResolvedValue(true);
      jest.spyOn(notificationService, 'createNotification').mockResolvedValue(true);

      // Owner locks & accepts agreement
      const lockRes = await request(app)
        .post(`/api/v1/projects/${projId}/agreement/lock`)
        .set('Authorization', `Bearer ${ownerAToken}`);
      expect(lockRes.status).toBe(200);
      expect(mockProject.agreement.lockedAt).toBeTruthy();
      expect(mockProject.agreement.clientAccepted).toBe(true);

      // PM edit attempt on locked agreement fails with 403
      const blockedEdit = await request(app)
        .put(`/api/v1/projects/${projId}`)
        .set('Authorization', `Bearer ${pmAToken}`)
        .send({ agreement: { budget: 99000 } });
      expect(blockedEdit.status).toBe(403);
      expect(blockedEdit.body.message).toContain('locked');

      // Admin override succeeds and records before/after agreementDiff
      const adminEdit = await request(app)
        .put(`/api/v1/projects/${projId}`)
        .set('Authorization', `Bearer ${adminAToken}`)
        .send({ agreement: { budget: 65000 } });
      expect(adminEdit.status).toBe(200);
      expect(logSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          action: 'PROJECT_UPDATED',
          metadata: expect.objectContaining({
            agreementDiff: expect.objectContaining({
              budget: { before: 50000, after: 65000 }
            })
          })
        })
      );
    });
  });

  describe('4. Revision Limit & Deadline Automation', () => {
    it('Auto-classifies revision as ADDITIONAL_WORK when includedRevisionRounds is exceeded', async () => {
      const projId = new mongoose.Types.ObjectId();
      const prevDelivId = new mongoose.Types.ObjectId();
      const newDelivId = new mongoose.Types.ObjectId();

      const mockProject = {
        _id: projId,
        name: 'Scope Limit Tower',
        ownerId: new mongoose.Types.ObjectId(ownerAId),
        workspaceId: wsAId,
        status: PROJECT_STATUSES.OWNER_REVIEW,
        agreement: {
          includedRevisionRounds: 1,
          extraCameraAnglePrice: 3500
        },
        save: jest.fn().mockResolvedValue(true)
      };

      jest.spyOn(Deliverable, 'findById').mockReturnValue({
        populate: jest.fn().mockResolvedValue({
          _id: newDelivId,
          title: 'Lobby View v2',
          version: 2,
          reviewStatus: 'READY_FOR_OWNER',
          projectId: mockProject,
          save: jest.fn().mockResolvedValue(true)
        })
      });
      jest.spyOn(RevisionRequest, 'countDocuments').mockResolvedValue(0);
      jest.spyOn(RevisionRequest, 'find').mockReturnValue({
        select: jest.fn().mockReturnValue({
          lean: jest.fn().mockResolvedValue([
            { deliverableId: prevDelivId, assessment: 'INCLUDED' }
          ])
        })
      });
      jest.spyOn(RevisionRequest.prototype, 'save').mockResolvedValue(true);
      jest.spyOn(RevisionRequest.prototype, 'populate').mockImplementation(function () {
        return Promise.resolve(this);
      });
      jest.spyOn(notificationService, 'notifyStaff').mockResolvedValue(true);
      jest.spyOn(ActivityLog, 'create').mockResolvedValue(true);

      const res = await request(app)
        .post(`/api/v1/deliverables/${newDelivId}/revisions`)
        .set('Authorization', `Bearer ${ownerAToken}`)
        .send({ description: 'Extra round after included round consumed' });

      expect(res.status).toBe(201);
      expect(res.body.data.revision.exceededIncludedRounds).toBe(true);
      expect(res.body.data.revision.assessment).toBe('ADDITIONAL_WORK');
      expect(res.body.data.revision.additionalCost).toBe(3500);
    });

    it('Auto-extends project.deadline when Change Order with deadlineImpactDays > 0 is APPROVED', async () => {
      const coId = new mongoose.Types.ObjectId();
      const projId = new mongoose.Types.ObjectId();
      const baseDeadline = new Date('2026-10-01T00:00:00.000Z');

      const mockProject = {
        _id: projId,
        name: 'Deadline Extension Tower',
        ownerId: new mongoose.Types.ObjectId(ownerAId),
        workspaceId: wsAId,
        deadline: baseDeadline,
        save: jest.fn().mockResolvedValue(true)
      };

      const mockCO = {
        _id: coId,
        title: 'Additional Aerial Render',
        additionalAmount: 5000,
        deadlineImpactDays: 4,
        revisedProjectPrice: 55000,
        status: 'AWAITING_APPROVAL',
        projectId: mockProject,
        save: jest.fn().mockResolvedValue(true),
        populate: jest.fn().mockImplementation(function () {
          return Promise.resolve(this);
        })
      };

      jest.spyOn(ChangeOrder, 'findById').mockReturnValue({
        populate: jest.fn().mockResolvedValue(mockCO)
      });
      jest.spyOn(Assignment, 'find').mockReturnValue({ select: jest.fn().mockResolvedValue([]) });
      jest.spyOn(notificationService, 'notifyStaff').mockResolvedValue(true);
      jest.spyOn(ActivityLog, 'create').mockResolvedValue(true);

      const res = await request(app)
        .post(`/api/v1/change-orders/${coId}/respond`)
        .set('Authorization', `Bearer ${ownerAToken}`)
        .send({ decision: 'APPROVED' });

      expect(res.status).toBe(200);
      expect(mockProject.save).toHaveBeenCalled();
      expect(new Date(mockProject.deadline).toISOString()).toBe('2026-10-05T00:00:00.000Z');
    });
  });

  describe('5. Guards: Asset Delete DRAFT Check, FIRM_OWNER Status Scope, Workspace Isolation & Review Original Stream', () => {
    it('Rejects asset deletion by FIRM_OWNER/PM when project is not DRAFT (400)', async () => {
      const projId = new mongoose.Types.ObjectId();
      const assetId = new mongoose.Types.ObjectId();

      jest.spyOn(Project, 'findById').mockResolvedValue({
        _id: projId,
        ownerId: new mongoose.Types.ObjectId(ownerAId),
        workspaceId: wsAId,
        status: PROJECT_STATUSES.IN_PROGRESS
      });
      jest.spyOn(Asset, 'findOne').mockResolvedValue({
        _id: assetId,
        projectId: projId,
        storageKey: 'projects/locked.dwg'
      });

      const res = await request(app)
        .delete(`/api/v1/projects/${projId}/assets/${assetId}`)
        .set('Authorization', `Bearer ${ownerAToken}`);

      expect(res.status).toBe(400);
      expect(res.body.message).toContain('DRAFT');
    });

    it('Blocks FIRM_OWNER from studio-internal transitions such as UNDER_REVIEW (403)', async () => {
      const projId = new mongoose.Types.ObjectId();
      jest.spyOn(Project, 'findById').mockResolvedValue({
        _id: projId,
        ownerId: new mongoose.Types.ObjectId(ownerAId),
        workspaceId: wsAId,
        status: PROJECT_STATUSES.SUBMITTED
      });

      const res = await request(app)
        .patch(`/api/v1/projects/${projId}/status`)
        .set('Authorization', `Bearer ${ownerAToken}`)
        .send({ status: PROJECT_STATUSES.UNDER_REVIEW });

      expect(res.status).toBe(403);
    });

    it('Enforces workspace isolation on legacy /renders and /staging endpoints (403)', async () => {
      const config = require('../src/config/env');
      const prevLegacy = config.enableLegacyStudio;
      config.enableLegacyStudio = true;
      try {
        const projId = new mongoose.Types.ObjectId();
        jest.spyOn(Project, 'findById').mockResolvedValue({
          _id: projId,
          ownerId: new mongoose.Types.ObjectId(ownerAId),
          workspaceId: wsAId
        });

        const renderRes = await request(app)
          .get(`/api/v1/renders/projects/${projId}`)
          .set('Authorization', `Bearer ${pmBToken}`);
        expect(renderRes.status).toBe(403);

        const stagingRes = await request(app)
          .get(`/api/v1/staging/projects/${projId}`)
          .set('Authorization', `Bearer ${pmBToken}`);
        expect(stagingRes.status).toBe(403);
      } finally {
        config.enableLegacyStudio = prevLegacy;
      }
    });

    it('Streams originalAssetId for STAGED_IMAGE on /review/:token/deliverables/:id/original', async () => {
      const projId = new mongoose.Types.ObjectId();
      const delivId = new mongoose.Types.ObjectId();
      const origKey = `projects/test-orig-${Date.now()}.png`;
      const origBuf = await sharp({
        create: { width: 100, height: 100, channels: 3, background: { r: 220, g: 220, b: 220 } }
      })
        .png()
        .toBuffer();
      await storageService.saveBuffer(origKey, origBuf, 'image/png');
      tempKeysToClean.push(origKey);

      jest.spyOn(Project, 'findOne').mockReturnValue({
        populate: jest.fn().mockReturnValue({
          populate: jest.fn().mockResolvedValue({
            _id: projId,
            workspaceId: wsAId
          })
        })
      });
      jest.spyOn(Deliverable, 'findOne').mockReturnValue({
        populate: jest.fn().mockResolvedValue({
          _id: delivId,
          projectId: projId,
          reviewStatus: 'READY_FOR_OWNER',
          originalAssetId: {
            storageKey: origKey,
            mimeType: 'image/png',
            originalName: 'empty-room.png',
            size: origBuf.length
          }
        })
      });

      const res = await request(app).get(`/api/v1/review/tok-staged/deliverables/${delivId}/original`);
      expect(res.status).toBe(200);
      expect(res.headers['content-type']).toContain('image/png');
    });
  });
});
