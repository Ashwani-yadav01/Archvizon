const request = require('supertest');
const mongoose = require('mongoose');
const app = require('../src/app');
const User = require('../src/models/User');
const Project = require('../src/models/Project');
const Deliverable = require('../src/models/Deliverable');
const RevisionRequest = require('../src/models/RevisionRequest');
const ChangeOrder = require('../src/models/ChangeOrder');
const Comment = require('../src/models/Comment');
const ActivityLog = require('../src/models/ActivityLog');
const { ROLES } = require('../src/constants/roles');
const { signToken } = require('../src/utils/token');

describe('Day 2 — Private Client Review Link & Versioning Tests', () => {
  const wsAId = new mongoose.Types.ObjectId();
  const wsBId = new mongoose.Types.ObjectId();

  const pmAId = new mongoose.Types.ObjectId().toString();
  const artistAId = new mongoose.Types.ObjectId().toString();
  const pmBId = new mongoose.Types.ObjectId().toString();

  const pmAToken = signToken({ userId: pmAId, email: 'pmA@xyz.com', role: ROLES.PROJECT_MANAGER, workspaceId: wsAId.toString() });
  const artistAToken = signToken({ userId: artistAId, email: 'artistA@xyz.com', role: ROLES.VISUALIZATION_ARTIST, workspaceId: wsAId.toString() });
  const pmBToken = signToken({ userId: pmBId, email: 'pmB@lumen.com', role: ROLES.PROJECT_MANAGER, workspaceId: wsBId.toString() });

  beforeAll(() => {
    jest.spyOn(User, 'findById').mockImplementation((id) => {
      const idStr = id ? id.toString() : '';
      if (idStr === pmAId) {
        return Promise.resolve({ _id: id, id: idStr, name: 'PM A', role: ROLES.PROJECT_MANAGER, workspaceId: wsAId, accountStatus: 'ACTIVE' });
      }
      if (idStr === artistAId) {
        return Promise.resolve({ _id: id, id: idStr, name: 'Artist A', role: ROLES.VISUALIZATION_ARTIST, workspaceId: wsAId, accountStatus: 'ACTIVE' });
      }
      return Promise.resolve({ _id: id, id: idStr, name: 'PM B', role: ROLES.PROJECT_MANAGER, workspaceId: wsBId, accountStatus: 'ACTIVE' });
    });
  });

  afterAll(() => {
    jest.restoreAllMocks();
  });

  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('Review Link Management (POST/DELETE /api/v1/projects/:id/review-link)', () => {
    it('PM should generate a private review link token for a project in their workspace', async () => {
      const projId = new mongoose.Types.ObjectId();
      const mockProject = {
        _id: projId,
        ownerId: new mongoose.Types.ObjectId(),
        workspaceId: wsAId,
        reviewToken: null,
        reviewLinkEnabled: false,
        save: jest.fn().mockResolvedValue(true)
      };

      jest.spyOn(Project, 'findById').mockResolvedValue(mockProject);
      jest.spyOn(ActivityLog, 'create').mockResolvedValue(true);

      const res = await request(app)
        .post(`/api/v1/projects/${projId}/review-link`)
        .set('Authorization', `Bearer ${pmAToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.reviewLink.reviewLinkEnabled).toBe(true);
      expect(typeof res.body.data.reviewLink.reviewToken).toBe('string');
      expect(res.body.data.reviewLink.reviewToken.length).toBeGreaterThanOrEqual(24);
      expect(mockProject.save).toHaveBeenCalled();
    });

    it('Artist or cross-workspace PM should be denied (403) generating a review link', async () => {
      const projId = new mongoose.Types.ObjectId();
      const mockProject = {
        _id: projId,
        ownerId: new mongoose.Types.ObjectId(),
        workspaceId: wsAId
      };

      jest.spyOn(Project, 'findById').mockResolvedValue(mockProject);

      const resArtist = await request(app)
        .post(`/api/v1/projects/${projId}/review-link`)
        .set('Authorization', `Bearer ${artistAToken}`);
      expect(resArtist.status).toBe(403);

      const resCrossTenant = await request(app)
        .post(`/api/v1/projects/${projId}/review-link`)
        .set('Authorization', `Bearer ${pmBToken}`);
      expect(resCrossTenant.status).toBe(403);
    });

    it('PM should revoke an active review link', async () => {
      const projId = new mongoose.Types.ObjectId();
      const mockProject = {
        _id: projId,
        ownerId: new mongoose.Types.ObjectId(),
        workspaceId: wsAId,
        reviewToken: 'abc123token',
        reviewLinkEnabled: true,
        save: jest.fn().mockResolvedValue(true)
      };

      jest.spyOn(Project, 'findById').mockResolvedValue(mockProject);
      jest.spyOn(ActivityLog, 'create').mockResolvedValue(true);

      const res = await request(app)
        .delete(`/api/v1/projects/${projId}/review-link`)
        .set('Authorization', `Bearer ${pmAToken}`);

      expect(res.status).toBe(200);
      expect(res.body.data.reviewLink.reviewLinkEnabled).toBe(false);
      expect(mockProject.reviewLinkEnabled).toBe(false);
    });
  });

  describe('Public Client Review Portal (GET /api/v1/review/:token)', () => {
    it('should return 404 when token is invalid or revoked', async () => {
      jest.spyOn(Project, 'findOne').mockReturnValue({
        populate: jest.fn().mockReturnValue({
          populate: jest.fn().mockResolvedValue(null)
        })
      });

      const res = await request(app).get('/api/v1/review/invalid-revoked-token');
      expect(res.status).toBe(404);
      expect(res.body.success).toBe(false);
    });

    it('should return agreement, commercial summary, released deliverables, and public comments (excluding internal drafts/notes)', async () => {
      const projId = new mongoose.Types.ObjectId();
      const mockProject = {
        _id: projId,
        projectCode: 'AV-XYZ-001',
        name: 'Luxury Apartment, Gorakhpur',
        description: 'Exterior renders',
        propertyType: 'RESIDENTIAL',
        status: 'OWNER_REVIEW',
        workspaceId: { name: 'XYZ Visualizations', slug: 'xyz-visualizations', branding: { brandName: 'XYZ Visualizations', primaryColor: '#0284c7' } },
        ownerId: { name: 'ABC Developers' },
        agreement: {
          clientName: 'ABC Developers',
          budget: 50000,
          currency: 'INR',
          agreedDeliverablesSummary: '5 Exterior Renders',
          includedRevisionRounds: 3,
          extraCameraAnglePrice: 3000
        }
      };

      jest.spyOn(Project, 'findOne').mockReturnValue({
        populate: jest.fn().mockReturnValue({
          populate: jest.fn().mockResolvedValue(mockProject)
        })
      });

      const delivFindSpy = jest.spyOn(Deliverable, 'find').mockReturnValue({
        populate: jest.fn().mockReturnValue({
          populate: jest.fn().mockReturnValue({
            sort: jest.fn().mockReturnValue({
              lean: jest.fn().mockResolvedValue([
                {
                  _id: new mongoose.Types.ObjectId(),
                  title: 'Front Elevation',
                  version: 2,
                  deliverableType: 'IMAGE_RENDER',
                  reviewStatus: 'READY_FOR_OWNER',
                  assetId: { _id: new mongoose.Types.ObjectId(), originalName: 'front-v2.png', mimeType: 'image/png', size: 2048, storageKey: 'secret/internal/path.png' }
                }
              ])
            })
          })
        })
      });

      jest.spyOn(RevisionRequest, 'find').mockReturnValue({
        populate: jest.fn().mockReturnValue({
          populate: jest.fn().mockReturnValue({
            populate: jest.fn().mockReturnValue({
              populate: jest.fn().mockReturnValue({
                sort: jest.fn().mockReturnValue({ lean: jest.fn().mockResolvedValue([]) })
              })
            })
          })
        })
      });

      jest.spyOn(ChangeOrder, 'find').mockReturnValue({
        populate: jest.fn().mockReturnValue({
          populate: jest.fn().mockReturnValue({
            populate: jest.fn().mockReturnValue({
              sort: jest.fn().mockReturnValue({ lean: jest.fn().mockResolvedValue([]) })
            })
          })
        })
      });

      const commentFindSpy = jest.spyOn(Comment, 'find').mockReturnValue({
        populate: jest.fn().mockReturnValue({
          sort: jest.fn().mockReturnValue({ lean: jest.fn().mockResolvedValue([]) })
        })
      });

      jest.spyOn(ActivityLog, 'find').mockReturnValue({
        select: jest.fn().mockReturnValue({
          sort: jest.fn().mockReturnValue({
            limit: jest.fn().mockReturnValue({ lean: jest.fn().mockResolvedValue([]) })
          })
        })
      });

      const res = await request(app).get('/api/v1/review/valid-token-123');

      expect(res.status).toBe(200);
      expect(res.body.data.workspace.name).toBe('XYZ Visualizations');
      expect(res.body.data.commercialSummary.originalPrice).toBe(50000);
      expect(res.body.data.commercialSummary.remainingRevisionRounds).toBe(3);
      expect(res.body.data.deliverables).toHaveLength(1);
      expect(res.body.data.deliverables[0].asset.storageKey).toBeUndefined();

      expect(delivFindSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          reviewStatus: { $ne: 'PENDING_INTERNAL_REVIEW' }
        })
      );
      expect(commentFindSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          isInternal: false
        })
      );
    });
  });
});
