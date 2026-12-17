const request = require('supertest');
const mongoose = require('mongoose');
const app = require('../src/app');
const User = require('../src/models/User');
const Project = require('../src/models/Project');
const Deliverable = require('../src/models/Deliverable');
const RevisionRequest = require('../src/models/RevisionRequest');
const ChangeOrder = require('../src/models/ChangeOrder');
const Assignment = require('../src/models/Assignment');
const ActivityLog = require('../src/models/ActivityLog');
const { ROLES } = require('../src/constants/roles');
const { PROJECT_STATUSES } = require('../src/constants/projectStatuses');
const { signToken } = require('../src/utils/token');
const notificationService = require('../src/services/notificationService');

describe('Day 4 — Change Orders, Artist Gating & Final Delivery Tests', () => {
  const wsAId = new mongoose.Types.ObjectId();
  const wsBId = new mongoose.Types.ObjectId();

  const ownerAId = new mongoose.Types.ObjectId().toString();
  const pmAId = new mongoose.Types.ObjectId().toString();
  const artistAId = new mongoose.Types.ObjectId().toString();
  const ownerBId = new mongoose.Types.ObjectId().toString();

  const ownerAToken = signToken({ userId: ownerAId, email: 'ownerA@xyz.com', role: ROLES.FIRM_OWNER, workspaceId: wsAId.toString() });
  const pmAToken = signToken({ userId: pmAId, email: 'pmA@xyz.com', role: ROLES.PROJECT_MANAGER, workspaceId: wsAId.toString() });
  const artistAToken = signToken({ userId: artistAId, email: 'artistA@xyz.com', role: ROLES.VISUALIZATION_ARTIST, workspaceId: wsAId.toString() });
  const ownerBToken = signToken({ userId: ownerBId, email: 'ownerB@lumen.com', role: ROLES.FIRM_OWNER, workspaceId: wsBId.toString() });

  beforeAll(() => {
    jest.spyOn(User, 'findById').mockImplementation((id) => {
      const idStr = id ? id.toString() : '';
      if (idStr === ownerAId) return Promise.resolve({ _id: id, id: idStr, name: 'ABC Owner', role: ROLES.FIRM_OWNER, workspaceId: wsAId, accountStatus: 'ACTIVE' });
      if (idStr === pmAId) return Promise.resolve({ _id: id, id: idStr, name: 'XYZ PM', role: ROLES.PROJECT_MANAGER, workspaceId: wsAId, accountStatus: 'ACTIVE' });
      if (idStr === artistAId) return Promise.resolve({ _id: id, id: idStr, name: 'XYZ Artist', role: ROLES.VISUALIZATION_ARTIST, workspaceId: wsAId, accountStatus: 'ACTIVE' });
      return Promise.resolve({ _id: id, id: idStr, name: 'Lumen Owner', role: ROLES.FIRM_OWNER, workspaceId: wsBId, accountStatus: 'ACTIVE' });
    });
  });

  afterAll(() => {
    jest.restoreAllMocks();
  });

  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('Change Order Creation (POST /api/v1/projects/:projectId/change-orders)', () => {
    it('PM can create a Change Order from ADDITIONAL_WORK revisions and compute Revised Price', async () => {
      const projId = new mongoose.Types.ObjectId();
      const revId = new mongoose.Types.ObjectId();

      const mockProject = {
        _id: projId,
        name: 'Luxury Apartment, Gorakhpur',
        ownerId: new mongoose.Types.ObjectId(ownerAId),
        workspaceId: wsAId,
        agreement: { budget: 50000, currency: 'INR' }
      };

      jest.spyOn(Project, 'findById').mockResolvedValue(mockProject);
      jest.spyOn(RevisionRequest, 'find').mockResolvedValue([
        { _id: revId, additionalCost: 3000, deadlineImpactDays: 2 }
      ]);
      jest.spyOn(ChangeOrder, 'find').mockReturnValue({
        select: jest.fn().mockResolvedValue([])
      });
      jest.spyOn(ChangeOrder.prototype, 'save').mockResolvedValue(true);
      jest.spyOn(ChangeOrder.prototype, 'populate').mockImplementation(function () {
        return Promise.resolve(this);
      });
      jest.spyOn(RevisionRequest, 'updateMany').mockResolvedValue({ modifiedCount: 1 });
      jest.spyOn(notificationService, 'createNotification').mockResolvedValue(true);
      jest.spyOn(ActivityLog, 'create').mockResolvedValue(true);

      const res = await request(app)
        .post(`/api/v1/projects/${projId}/change-orders`)
        .set('Authorization', `Bearer ${pmAToken}`)
        .send({
          title: 'Extra Poolside Twilight View',
          reason: '6th camera angle requested beyond original 5-render scope',
          revisionRequestIds: [revId.toString()]
        });

      expect(res.status).toBe(201);
      expect(res.body.data.changeOrder.originalProjectPrice).toBe(50000);
      expect(res.body.data.changeOrder.additionalAmount).toBe(3000);
      expect(res.body.data.changeOrder.revisedProjectPrice).toBe(53000);
      expect(res.body.data.changeOrder.deadlineImpactDays).toBe(2);
      expect(res.body.data.changeOrder.status).toBe('AWAITING_APPROVAL');
    });
  });

  describe('Change Order Approval & Rejection', () => {
    it('Client Owner can APPROVE a Change Order and cross-workspace owner is rejected (403)', async () => {
      const coId = new mongoose.Types.ObjectId();
      const projId = new mongoose.Types.ObjectId();

      const mockCO = {
        _id: coId,
        title: 'Extra Poolside View',
        additionalAmount: 3000,
        revisedProjectPrice: 53000,
        status: 'AWAITING_APPROVAL',
        projectId: {
          _id: projId,
          name: 'Luxury Apartment, Gorakhpur',
          ownerId: new mongoose.Types.ObjectId(ownerAId),
          workspaceId: wsAId
        },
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

      // Cross-workspace owner denied
      const resCross = await request(app)
        .post(`/api/v1/change-orders/${coId}/respond`)
        .set('Authorization', `Bearer ${ownerBToken}`)
        .send({ decision: 'APPROVED' });
      expect(resCross.status).toBe(403);

      // Actual project owner approves
      const resOk = await request(app)
        .post(`/api/v1/change-orders/${coId}/respond`)
        .set('Authorization', `Bearer ${ownerAToken}`)
        .send({ decision: 'APPROVED', responseNotes: 'Proceed with 6th view.' });

      expect(resOk.status).toBe(200);
      expect(mockCO.status).toBe('APPROVED');
      expect(mockCO.respondedByName).toBe('ABC Owner');
      expect(mockCO.save).toHaveBeenCalled();
    });

    it('Client can decline or approve Change Order via /api/v1/review/:token/change-orders/:id/respond', async () => {
      const projId = new mongoose.Types.ObjectId();
      const coId = new mongoose.Types.ObjectId();

      const mockProject = {
        _id: projId,
        name: 'Luxury Apartment, Gorakhpur',
        workspaceId: wsAId,
        agreement: { clientName: 'ABC Developers' }
      };

      const mockCO = {
        _id: coId,
        projectId: projId,
        title: 'Extra Poolside View',
        additionalAmount: 3000,
        revisedProjectPrice: 53000,
        status: 'AWAITING_APPROVAL',
        save: jest.fn().mockResolvedValue(true)
      };

      jest.spyOn(Project, 'findOne').mockReturnValue({
        populate: jest.fn().mockReturnValue({
          populate: jest.fn().mockResolvedValue(mockProject)
        })
      });
      jest.spyOn(ChangeOrder, 'findOne').mockResolvedValue(mockCO);
      jest.spyOn(notificationService, 'notifyStaff').mockResolvedValue(true);
      jest.spyOn(ActivityLog, 'create').mockResolvedValue(true);

      const res = await request(app)
        .post(`/api/v1/review/valid-token-123/change-orders/${coId}/respond`)
        .send({ decision: 'REJECTED', responseNotes: 'Stick to 5 renders for now.' });

      expect(res.status).toBe(200);
      expect(mockCO.status).toBe('REJECTED');
      expect(mockCO.respondedByName).toBe('ABC Developers');
    });
  });

  describe('Artist Gating & Token-based Final Deliverable Approval', () => {
    it('Artist cannot execute an ADDITIONAL_WORK revision until its Change Order is APPROVED', async () => {
      const revId = new mongoose.Types.ObjectId();
      const coId = new mongoose.Types.ObjectId();
      const projId = new mongoose.Types.ObjectId();

      const mockRevision = {
        _id: revId,
        assessment: 'ADDITIONAL_WORK',
        changeOrderId: coId,
        projectId: { _id: projId, workspaceId: wsAId },
        deliverableId: { title: 'Front Facade' }
      };

      jest.spyOn(RevisionRequest, 'findById').mockReturnValue({
        populate: jest.fn().mockResolvedValue(mockRevision)
      });
      jest.spyOn(Assignment, 'exists').mockResolvedValue(true);
      jest.spyOn(ChangeOrder, 'findById').mockReturnValue({
        select: jest.fn().mockResolvedValue({ _id: coId, status: 'AWAITING_APPROVAL' })
      });

      const res = await request(app)
        .patch(`/api/v1/revisions/${revId}/respond`)
        .set('Authorization', `Bearer ${artistAToken}`)
        .send({ responseMessage: 'Starting extra angle now' });

      expect(res.status).toBe(403);
      expect(res.body.message).toContain('Change Order');
    });

    it('Artist cannot respond to a PENDING revision before PM assesses it (403) and cannot see PENDING revisions in list', async () => {
      const revId = new mongoose.Types.ObjectId();
      const projId = new mongoose.Types.ObjectId();

      const mockPendingRevision = {
        _id: revId,
        assessment: 'PENDING',
        projectId: { _id: projId, workspaceId: wsAId },
        deliverableId: { title: 'Front Facade' }
      };

      jest.spyOn(RevisionRequest, 'findById').mockReturnValue({
        populate: jest.fn().mockResolvedValue(mockPendingRevision)
      });
      jest.spyOn(Assignment, 'exists').mockResolvedValue(true);

      const resRespond = await request(app)
        .patch(`/api/v1/revisions/${revId}/respond`)
        .set('Authorization', `Bearer ${artistAToken}`)
        .send({ responseMessage: 'Trying to work before PM review' });

      expect(resRespond.status).toBe(403);
      expect(resRespond.body.message).toContain('Project Manager');

      jest.spyOn(Project, 'findById').mockResolvedValue({
        _id: projId,
        ownerId: new mongoose.Types.ObjectId(ownerAId),
        workspaceId: wsAId
      });
      jest.spyOn(RevisionRequest, 'find').mockReturnValue({
        populate: jest.fn().mockReturnValue({
          populate: jest.fn().mockReturnValue({
            populate: jest.fn().mockReturnValue({
              populate: jest.fn().mockReturnValue({
                populate: jest.fn().mockReturnValue({
                  sort: jest.fn().mockReturnValue({
                    lean: jest.fn().mockResolvedValue([
                      { _id: '1', assessment: 'PENDING', description: 'Unassessed' },
                      { _id: '2', assessment: 'INCLUDED', description: 'Approved scope' },
                      { _id: '3', assessment: 'ADDITIONAL_WORK', changeOrderId: { status: 'AWAITING_APPROVAL' }, description: 'Unpaid extra' }
                    ])
                  })
                })
              })
            })
          })
        })
      });

      const resList = await request(app)
        .get(`/api/v1/projects/${projId}/revisions`)
        .set('Authorization', `Bearer ${artistAToken}`);

      expect(resList.status).toBe(200);
      expect(resList.body.data.revisions).toHaveLength(1);
      expect(resList.body.data.revisions[0].assessment).toBe('INCLUDED');
    });

    it('Client can trigger Final Deliverable Approval via /api/v1/review/:token/deliverables/:id/approve', async () => {
      const projId = new mongoose.Types.ObjectId();
      const delivId = new mongoose.Types.ObjectId();

      const mockProject = {
        _id: projId,
        name: 'Luxury Apartment, Gorakhpur',
        workspaceId: wsAId,
        status: PROJECT_STATUSES.OWNER_REVIEW,
        agreement: { clientName: 'ABC Developers' },
        save: jest.fn().mockResolvedValue(true)
      };

      const mockDeliverable = {
        _id: delivId,
        projectId: projId,
        title: 'Front Facade Elevation',
        version: 2,
        reviewStatus: 'READY_FOR_OWNER',
        save: jest.fn().mockResolvedValue(true)
      };

      jest.spyOn(Project, 'findOne').mockReturnValue({
        populate: jest.fn().mockReturnValue({
          populate: jest.fn().mockResolvedValue(mockProject)
        })
      });
      jest.spyOn(Deliverable, 'findOne').mockResolvedValue(mockDeliverable);
      jest.spyOn(Deliverable, 'find').mockReturnValue({
        select: jest.fn().mockResolvedValue([{ reviewStatus: 'APPROVED' }])
      });
      jest.spyOn(Assignment, 'find').mockReturnValue({ select: jest.fn().mockResolvedValue([]) });
      jest.spyOn(notificationService, 'notifyStaff').mockResolvedValue(true);
      jest.spyOn(ActivityLog, 'create').mockResolvedValue(true);

      const res = await request(app)
        .post(`/api/v1/review/valid-token-123/deliverables/${delivId}/approve`)
        .send({ clientName: 'Ramesh Sharma' });

      expect(res.status).toBe(200);
      expect(mockDeliverable.reviewStatus).toBe('APPROVED');
      expect(mockDeliverable.approvedByName).toBe('Ramesh Sharma');
      expect(mockProject.status).toBe(PROJECT_STATUSES.APPROVED);
    });
  });
});
