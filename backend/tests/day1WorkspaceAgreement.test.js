const request = require('supertest');
const mongoose = require('mongoose');
const app = require('../src/app');
const Workspace = require('../src/models/Workspace');
const User = require('../src/models/User');
const Organization = require('../src/models/Organization');
const Project = require('../src/models/Project');
const Deliverable = require('../src/models/Deliverable');
const Asset = require('../src/models/Asset');
const RevisionRequest = require('../src/models/RevisionRequest');
const Comment = require('../src/models/Comment');
const ActivityLog = require('../src/models/ActivityLog');
const ServiceRequest = require('../src/models/ServiceRequest');
const { ROLES } = require('../src/constants/roles');
const { signToken } = require('../src/utils/token');
const projectService = require('../src/services/projectService');
const deliverableService = require('../src/services/deliverableService');
const revisionService = require('../src/services/revisionService');
const commentService = require('../src/services/commentService');
const assetService = require('../src/services/assetService');

describe('Day 1 — Workspace Isolation & Project Agreement Tests', () => {
  const wsAId = new mongoose.Types.ObjectId();
  const wsBId = new mongoose.Types.ObjectId();

  const studioAOwnerId = new mongoose.Types.ObjectId().toString();
  const studioAPMId = new mongoose.Types.ObjectId().toString();
  const studioBOwnerId = new mongoose.Types.ObjectId().toString();
  const studioBAdminId = new mongoose.Types.ObjectId().toString();

  const studioAOwnerToken = signToken({
    userId: studioAOwnerId,
    email: 'ownerA@xyzviz.com',
    role: ROLES.FIRM_OWNER,
    workspaceId: wsAId.toString()
  });

  const studioAPMToken = signToken({
    userId: studioAPMId,
    email: 'pmA@xyzviz.com',
    role: ROLES.PROJECT_MANAGER,
    workspaceId: wsAId.toString()
  });

  const studioBOwnerToken = signToken({
    userId: studioBOwnerId,
    email: 'ownerB@lumen3d.com',
    role: ROLES.FIRM_OWNER,
    workspaceId: wsBId.toString()
  });

  const studioBAdminToken = signToken({
    userId: studioBAdminId,
    email: 'adminB@lumen3d.com',
    role: ROLES.ADMIN,
    workspaceId: wsBId.toString()
  });

  beforeAll(() => {
    jest.spyOn(User, 'findById').mockImplementation((id) => {
      const idStr = id ? id.toString() : '';
      if (idStr === studioAOwnerId) {
        return Promise.resolve({
          _id: id,
          id: idStr,
          name: 'XYZ Owner',
          email: 'ownerA@xyzviz.com',
          role: ROLES.FIRM_OWNER,
          workspaceId: wsAId,
          accountStatus: 'ACTIVE'
        });
      }
      if (idStr === studioAPMId) {
        return Promise.resolve({
          _id: id,
          id: idStr,
          name: 'XYZ PM',
          email: 'pmA@xyzviz.com',
          role: ROLES.PROJECT_MANAGER,
          workspaceId: wsAId,
          accountStatus: 'ACTIVE'
        });
      }
      if (idStr === studioBAdminId) {
        return Promise.resolve({
          _id: id,
          id: idStr,
          name: 'Lumen Admin',
          email: 'adminB@lumen3d.com',
          role: ROLES.ADMIN,
          workspaceId: wsBId,
          accountStatus: 'ACTIVE'
        });
      }
      return Promise.resolve({
        _id: id,
        id: idStr,
        name: 'Lumen Owner',
        email: 'ownerB@lumen3d.com',
        role: ROLES.FIRM_OWNER,
        workspaceId: wsBId,
        accountStatus: 'ACTIVE'
      });
    });
  });

  afterAll(() => {
    jest.restoreAllMocks();
  });

  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('Workspace Model & Schema Indexes', () => {
    it('Workspace model should validate name, slug, branding, plan, and status', async () => {
      const ws = new Workspace({
        name: 'XYZ Visualizations',
        branding: {
          brandName: 'XYZ Visualizations',
          primaryColor: '#0284c7'
        },
        plan: 'PRO',
        status: 'ACTIVE'
      });
      await ws.validate();
      expect(ws.slug).toMatch(/^xyz-visualizations-\d+$/);
      expect(ws.branding.brandName).toBe('XYZ Visualizations');
      expect(ws.plan).toBe('PRO');
      expect(ws.status).toBe('ACTIVE');
    });

    it('All 8 tenant-scoped Mongoose models should define an indexed workspaceId path', () => {
      const models = [
        User,
        Organization,
        Project,
        Deliverable,
        Asset,
        RevisionRequest,
        Comment,
        ActivityLog
      ];
      for (const Model of models) {
        const path = Model.schema.path('workspaceId');
        expect(path).toBeDefined();
        expect(path.options.index).toBe(true);
      }
    });
  });

  describe('Multi-Tenant Workspace Isolation', () => {
    it('GET /api/v1/projects/:id should deny Studio B (even ADMIN) accessing Studio A project (403)', async () => {
      const projId = new mongoose.Types.ObjectId();
      const mockProject = {
        _id: projId,
        name: 'Luxury Apartment, Gorakhpur',
        ownerId: new mongoose.Types.ObjectId(studioAOwnerId),
        workspaceId: wsAId
      };

      jest.spyOn(Project, 'findById').mockReturnValue({
        populate: jest.fn().mockResolvedValue(mockProject)
      });

      const resOwnerB = await request(app)
        .get(`/api/v1/projects/${projId}`)
        .set('Authorization', `Bearer ${studioBOwnerToken}`);

      expect(resOwnerB.status).toBe(403);
      expect(resOwnerB.body.message).toContain('another studio workspace');

      const resAdminB = await request(app)
        .get(`/api/v1/projects/${projId}`)
        .set('Authorization', `Bearer ${studioBAdminToken}`);

      expect(resAdminB.status).toBe(403);
      expect(resAdminB.body.message).toContain('another studio workspace');
    });

    it('Services (assets, deliverables, revisions, comments) should enforce workspaceId isolation', async () => {
      const projId = new mongoose.Types.ObjectId();
      const studioAProject = {
        _id: projId,
        ownerId: new mongoose.Types.ObjectId(studioAOwnerId),
        workspaceId: wsAId
      };
      const studioBUser = {
        _id: studioBAdminId,
        role: ROLES.ADMIN,
        workspaceId: wsBId
      };

      jest.spyOn(Project, 'findById').mockResolvedValue(studioAProject);

      await expect(assetService.getProjectAssets(studioBUser, projId.toString())).rejects.toThrow('another studio workspace');
      await expect(deliverableService.getProjectDeliverables(studioBUser, projId.toString())).rejects.toThrow('another studio workspace');
      await expect(revisionService.getProjectRevisions(studioBUser, projId.toString())).rejects.toThrow('another studio workspace');
      await expect(commentService.getProjectComments(studioBUser, projId.toString())).rejects.toThrow('another studio workspace');
    });

    it('GET /api/v1/projects should scope query conditions to user workspaceId', async () => {
      const findSpy = jest.spyOn(Project, 'find').mockReturnValue({
        populate: jest.fn().mockReturnValue({
          populate: jest.fn().mockReturnValue({
            sort: jest.fn().mockReturnValue({
              skip: jest.fn().mockReturnValue({
                limit: jest.fn().mockReturnValue({
                  lean: jest.fn().mockResolvedValue([])
                })
              })
            })
          })
        })
      });
      jest.spyOn(Project, 'countDocuments').mockResolvedValue(0);
      jest.spyOn(ServiceRequest, 'find').mockReturnValue({
        select: jest.fn().mockResolvedValue([])
      });

      const res = await request(app)
        .get('/api/v1/projects')
        .set('Authorization', `Bearer ${studioAPMToken}`);

      expect(res.status).toBe(200);
      expect(findSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          $and: expect.arrayContaining([
            expect.objectContaining({ workspaceId: wsAId })
          ])
        })
      );
    });
  });

  describe('Project Agreement Schema, Validation & Service Logic', () => {
    it('Project model should store agreement fields with INR default currency', async () => {
      const proj = new Project({
        name: 'Luxury Apartment, Gorakhpur',
        ownerId: studioAOwnerId,
        workspaceId: wsAId,
        agreement: {
          clientName: 'ABC Developers',
          budget: 50000,
          agreedDeliverablesSummary: '5 Exterior Photorealistic Renders (4K)',
          includedRevisionRounds: 3,
          extraCameraAnglePrice: 3000,
          majorChangePolicy: 'Structural changes require Change Order approval',
          scopeRules: ['Minor lighting tweaks included', 'Extra angles billed at ₹3,000']
        }
      });

      await proj.validate();
      expect(proj.agreement.currency).toBe('INR');
      expect(proj.agreement.budget).toBe(50000);
      expect(proj.agreement.includedRevisionRounds).toBe(3);
      expect(proj.agreement.extraCameraAnglePrice).toBe(3000);
      expect(proj.agreement.scopeRules).toHaveLength(2);
    });

    it('POST /api/v1/projects should reject negative agreement budget or invalid currency', async () => {
      const res = await request(app)
        .post('/api/v1/projects')
        .set('Authorization', `Bearer ${studioAOwnerToken}`)
        .send({
          name: 'Luxury Apartment, Gorakhpur',
          agreement: {
            budget: -500,
            currency: 'XYZ',
            includedRevisionRounds: -1
          }
        });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.errors.some((e) => e.field === 'agreement.budget')).toBe(true);
      expect(res.body.errors.some((e) => e.field === 'agreement.currency')).toBe(true);
      expect(res.body.errors.some((e) => e.field === 'agreement.includedRevisionRounds')).toBe(true);
    });

    it('POST /api/v1/projects should reject PROJECT_MANAGER (403) and allow FIRM_OWNER (201) to create project with agreement', async () => {
      const pmAttempt = await request(app)
        .post('/api/v1/projects')
        .set('Authorization', `Bearer ${studioAPMToken}`)
        .send({
          name: 'Luxury Apartment, Gorakhpur',
          propertyType: 'RESIDENTIAL'
        });

      expect(pmAttempt.status).toBe(403);

      jest.spyOn(Project.prototype, 'save').mockResolvedValue(true);
      jest.spyOn(require('../src/models/ServiceRequest').prototype, 'save').mockResolvedValue(true);
      jest.spyOn(ActivityLog, 'create').mockResolvedValue(true);

      const res = await request(app)
        .post('/api/v1/projects')
        .set('Authorization', `Bearer ${studioAOwnerToken}`)
        .send({
          name: 'Luxury Apartment, Gorakhpur',
          propertyType: 'RESIDENTIAL',
          agreement: {
            clientName: 'ABC Developers',
            budget: 50000,
            currency: 'INR',
            agreedDeliverablesSummary: '5 Exterior Renders',
            includedRevisionRounds: 3,
            extraCameraAnglePrice: 3000,
            majorChangePolicy: 'Change order required for structural redesigns',
            scopeRules: ['Up to 3 included rounds']
          }
        });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data.project.workspaceId.toString()).toBe(wsAId.toString());
      expect(res.body.data.project.agreement.budget).toBe(50000);
      expect(res.body.data.project.agreement.currency).toBe('INR');
      expect(res.body.data.project.agreement.includedRevisionRounds).toBe(3);
      expect(res.body.data.project.agreement.extraCameraAnglePrice).toBe(3000);
    });
  });
});
