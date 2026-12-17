const request = require('supertest');
const mongoose = require('mongoose');
const app = require('../src/app');
const User = require('../src/models/User');
const Project = require('../src/models/Project');
const Deliverable = require('../src/models/Deliverable');
const RevisionRequest = require('../src/models/RevisionRequest');
const Assignment = require('../src/models/Assignment');
const ActivityLog = require('../src/models/ActivityLog');
const { ROLES } = require('../src/constants/roles');
const { PROJECT_STATUSES } = require('../src/constants/projectStatuses');
const { signToken } = require('../src/utils/token');
const notificationService = require('../src/services/notificationService');
const { computeCommercialSummary } = require('../src/utils/commercialSummary');

describe('Day 3 — Pin-on-Image Annotations & Revision Assessment Tests', () => {
  const wsAId = new mongoose.Types.ObjectId();
  const wsBId = new mongoose.Types.ObjectId();

  const ownerAId = new mongoose.Types.ObjectId().toString();
  const pmAId = new mongoose.Types.ObjectId().toString();
  const artistAId = new mongoose.Types.ObjectId().toString();
  const pmBId = new mongoose.Types.ObjectId().toString();

  const ownerAToken = signToken({ userId: ownerAId, email: 'ownerA@xyz.com', role: ROLES.FIRM_OWNER, workspaceId: wsAId.toString() });
  const pmAToken = signToken({ userId: pmAId, email: 'pmA@xyz.com', role: ROLES.PROJECT_MANAGER, workspaceId: wsAId.toString() });
  const artistAToken = signToken({ userId: artistAId, email: 'artistA@xyz.com', role: ROLES.VISUALIZATION_ARTIST, workspaceId: wsAId.toString() });
  const pmBToken = signToken({ userId: pmBId, email: 'pmB@lumen.com', role: ROLES.PROJECT_MANAGER, workspaceId: wsBId.toString() });

  beforeAll(() => {
    jest.spyOn(User, 'findById').mockImplementation((id) => {
      const idStr = id ? id.toString() : '';
      if (idStr === ownerAId) return Promise.resolve({ _id: id, id: idStr, name: 'ABC Owner', role: ROLES.FIRM_OWNER, workspaceId: wsAId, accountStatus: 'ACTIVE' });
      if (idStr === pmAId) return Promise.resolve({ _id: id, id: idStr, name: 'XYZ PM', role: ROLES.PROJECT_MANAGER, workspaceId: wsAId, accountStatus: 'ACTIVE' });
      if (idStr === artistAId) return Promise.resolve({ _id: id, id: idStr, name: 'XYZ Artist', role: ROLES.VISUALIZATION_ARTIST, workspaceId: wsAId, accountStatus: 'ACTIVE' });
      return Promise.resolve({ _id: id, id: idStr, name: 'Lumen PM', role: ROLES.PROJECT_MANAGER, workspaceId: wsBId, accountStatus: 'ACTIVE' });
    });
  });

  afterAll(() => {
    jest.restoreAllMocks();
  });

  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('Pin-on-Image Revision Requests', () => {
    it('Authenticated owner can submit a pinned revision request with (x, y) coordinates and locationLabel', async () => {
      const delivId = new mongoose.Types.ObjectId();
      const projId = new mongoose.Types.ObjectId();

      const mockProject = {
        _id: projId,
        name: 'Luxury Apartment, Gorakhpur',
        ownerId: new mongoose.Types.ObjectId(ownerAId),
        workspaceId: wsAId,
        status: PROJECT_STATUSES.OWNER_REVIEW,
        save: jest.fn().mockResolvedValue(true)
      };

      const mockDeliverable = {
        _id: delivId,
        title: 'Front Facade',
        version: 1,
        reviewStatus: 'READY_FOR_OWNER',
        projectId: mockProject,
        save: jest.fn().mockResolvedValue(true)
      };

      jest.spyOn(RevisionRequest, 'countDocuments').mockResolvedValue(2);
      jest.spyOn(Deliverable, 'findById').mockReturnValue({
        populate: jest.fn().mockResolvedValue(mockDeliverable)
      });
      jest.spyOn(RevisionRequest.prototype, 'save').mockResolvedValue(true);
      jest.spyOn(RevisionRequest.prototype, 'populate').mockImplementation(function () {
        return Promise.resolve(this);
      });
      jest.spyOn(Assignment, 'find').mockReturnValue({ select: jest.fn().mockResolvedValue([]) });
      jest.spyOn(notificationService, 'notifyStaff').mockResolvedValue(true);
      jest.spyOn(ActivityLog, 'create').mockResolvedValue(true);

      const res = await request(app)
        .post(`/api/v1/deliverables/${delivId}/revisions`)
        .set('Authorization', `Bearer ${ownerAToken}`)
        .send({
          description: 'Change balcony railing to frosted glass',
          pin: { x: 45.25, y: 62.5, locationLabel: 'Balcony Railing' }
        });

      expect(res.status).toBe(201);
      expect(res.body.data.revision.pin.x).toBe(45.25);
      expect(res.body.data.revision.pin.y).toBe(62.5);
      expect(res.body.data.revision.pin.locationLabel).toBe('Balcony Railing');
      expect(res.body.data.revision.pinNumber).toBe(3);
      expect(res.body.data.revision.assessment).toBe('PENDING');
    });

    it('Should reject invalid pin coordinates outside 0-100 range (400)', async () => {
      const delivId = new mongoose.Types.ObjectId();

      const res = await request(app)
        .post(`/api/v1/deliverables/${delivId}/revisions`)
        .set('Authorization', `Bearer ${ownerAToken}`)
        .send({
          description: 'Invalid pin',
          pin: { x: 140, y: -10 }
        });

      expect(res.status).toBe(400);
      expect(res.body.message).toContain('0 and 100');
    });

    it('Client can submit a pinned revision via /api/v1/review/:token/deliverables/:deliverableId/revisions', async () => {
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
        title: 'Front Facade',
        version: 1,
        reviewStatus: 'READY_FOR_OWNER',
        save: jest.fn().mockResolvedValue(true)
      };

      jest.spyOn(Project, 'findOne').mockReturnValue({
        populate: jest.fn().mockReturnValue({
          populate: jest.fn().mockResolvedValue(mockProject)
        })
      });
      jest.spyOn(Deliverable, 'findOne').mockResolvedValue(mockDeliverable);
      jest.spyOn(RevisionRequest, 'countDocuments').mockResolvedValue(0);
      jest.spyOn(RevisionRequest.prototype, 'save').mockResolvedValue(true);
      jest.spyOn(RevisionRequest.prototype, 'populate').mockImplementation(function () {
        return Promise.resolve(this);
      });
      jest.spyOn(Assignment, 'find').mockReturnValue({ select: jest.fn().mockResolvedValue([{ assignedTo: new mongoose.Types.ObjectId(artistAId) }]) });
      const staffSpy = jest.spyOn(notificationService, 'notifyStaff').mockResolvedValue(true);
      const artistSpy = jest.spyOn(notificationService, 'createNotification').mockResolvedValue(true);
      jest.spyOn(ActivityLog, 'create').mockResolvedValue(true);

      const res = await request(app)
        .post(`/api/v1/review/valid-token-123/deliverables/${delivId}/revisions`)
        .send({
          description: 'Add evening garden bollard lights',
          clientName: 'Ramesh Sharma',
          clientEmail: 'ramesh@abcdevelopers.com',
          pin: { x: 70, y: 80, locationLabel: 'Garden Path' }
        });

      expect(res.status).toBe(201);
      expect(res.body.data.revision.requestedByName).toBe('Ramesh Sharma');
      expect(res.body.data.revision.requestedByEmail).toBe('ramesh@abcdevelopers.com');
      expect(res.body.data.revision.pinNumber).toBe(1);
      expect(staffSpy).toHaveBeenCalled();
      expect(artistSpy).not.toHaveBeenCalled();
    });
  });

  describe('Studio Revision Scope Assessment (PATCH /api/v1/revisions/:revisionId/assess)', () => {
    it('PM can classify revision as ADDITIONAL_WORK with fee and deadline impact', async () => {
      const revId = new mongoose.Types.ObjectId();
      const projId = new mongoose.Types.ObjectId();

      const mockRevision = {
        _id: revId,
        projectId: { _id: projId, name: 'Luxury Apartment, Gorakhpur', ownerId: new mongoose.Types.ObjectId(ownerAId), workspaceId: wsAId },
        deliverableId: { _id: new mongoose.Types.ObjectId(), title: 'Front Facade' },
        assessment: 'PENDING',
        save: jest.fn().mockResolvedValue(true),
        populate: jest.fn().mockImplementation(function () {
          return Promise.resolve(this);
        })
      };

      jest.spyOn(RevisionRequest, 'findById').mockReturnValue({
        populate: jest.fn().mockResolvedValue(mockRevision)
      });
      jest.spyOn(notificationService, 'createNotification').mockResolvedValue(true);
      jest.spyOn(ActivityLog, 'create').mockResolvedValue(true);

      const res = await request(app)
        .patch(`/api/v1/revisions/${revId}/assess`)
        .set('Authorization', `Bearer ${pmAToken}`)
        .send({
          assessment: 'ADDITIONAL_WORK',
          additionalCost: 3000,
          deadlineImpactDays: 2,
          assessmentReason: 'Extra camera angle beyond 5 agreed views.'
        });

      expect(res.status).toBe(200);
      expect(mockRevision.assessment).toBe('ADDITIONAL_WORK');
      expect(mockRevision.additionalCost).toBe(3000);
      expect(mockRevision.deadlineImpactDays).toBe(2);
      expect(mockRevision.save).toHaveBeenCalled();
    });

    it('PM classifying revision as INCLUDED should notify assigned artists', async () => {
      const revId = new mongoose.Types.ObjectId();
      const projId = new mongoose.Types.ObjectId();

      const mockRevision = {
        _id: revId,
        description: 'Warm up façade lighting',
        projectId: { _id: projId, name: 'Luxury Apartment, Gorakhpur', ownerId: new mongoose.Types.ObjectId(ownerAId), workspaceId: wsAId },
        deliverableId: { _id: new mongoose.Types.ObjectId(), title: 'Front Facade' },
        assessment: 'PENDING',
        save: jest.fn().mockResolvedValue(true),
        populate: jest.fn().mockImplementation(function () {
          return Promise.resolve(this);
        })
      };

      jest.spyOn(RevisionRequest, 'findById').mockReturnValue({
        populate: jest.fn().mockResolvedValue(mockRevision)
      });
      jest.spyOn(Assignment, 'find').mockReturnValue({
        select: jest.fn().mockResolvedValue([{ assignedTo: new mongoose.Types.ObjectId(artistAId) }])
      });
      const notifSpy = jest.spyOn(notificationService, 'createNotification').mockResolvedValue(true);
      jest.spyOn(ActivityLog, 'create').mockResolvedValue(true);

      const res = await request(app)
        .patch(`/api/v1/revisions/${revId}/assess`)
        .set('Authorization', `Bearer ${pmAToken}`)
        .send({
          assessment: 'INCLUDED',
          assessmentReason: 'Included in Round 1'
        });

      expect(res.status).toBe(200);
      expect(notifSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          recipientId: new mongoose.Types.ObjectId(artistAId),
          type: 'REVISION_REQUESTED'
        })
      );
    });

    it('Firm Owner, Artist, and cross-workspace PM should be forbidden (403) from assessing revision scope', async () => {
      const revId = new mongoose.Types.ObjectId();
      const mockRevision = {
        _id: revId,
        projectId: { _id: new mongoose.Types.ObjectId(), workspaceId: wsAId }
      };

      jest.spyOn(RevisionRequest, 'findById').mockReturnValue({
        populate: jest.fn().mockResolvedValue(mockRevision)
      });

      const resOwner = await request(app)
        .patch(`/api/v1/revisions/${revId}/assess`)
        .set('Authorization', `Bearer ${ownerAToken}`)
        .send({ assessment: 'INCLUDED' });
      expect(resOwner.status).toBe(403);

      const resArtist = await request(app)
        .patch(`/api/v1/revisions/${revId}/assess`)
        .set('Authorization', `Bearer ${artistAToken}`)
        .send({ assessment: 'INCLUDED' });
      expect(resArtist.status).toBe(403);

      const resCrossWs = await request(app)
        .patch(`/api/v1/revisions/${revId}/assess`)
        .set('Authorization', `Bearer ${pmBToken}`)
        .send({ assessment: 'INCLUDED' });
      expect(resCrossWs.status).toBe(403);
    });

    it('computeCommercialSummary should exclude STUDIO_CORRECTION and ADDITIONAL_WORK from included round count', () => {
      const deliv1 = new mongoose.Types.ObjectId();
      const deliv2 = new mongoose.Types.ObjectId();

      const project = {
        agreement: { budget: 50000, currency: 'INR', includedRevisionRounds: 3 }
      };

      const revisions = [
        { _id: '1', deliverableId: deliv1, assessment: 'INCLUDED' },
        { _id: '2', deliverableId: deliv1, assessment: 'INCLUDED' }, // same v1 deliverable -> still 1 round
        { _id: '3', deliverableId: deliv2, assessment: 'STUDIO_CORRECTION' }, // free fix -> 0 rounds
        { _id: '4', deliverableId: deliv2, assessment: 'ADDITIONAL_WORK', additionalCost: 3000 } // extra -> 0 included rounds
      ];

      const changeOrders = [
        { status: 'APPROVED', additionalAmount: 3000, deadlineImpactDays: 2 },
        { status: 'AWAITING_APPROVAL', additionalAmount: 5000, deadlineImpactDays: 3 }
      ];

      const summary = computeCommercialSummary(project, revisions, changeOrders);
      expect(summary.usedRevisionRounds).toBe(1);
      expect(summary.remainingRevisionRounds).toBe(2);
      expect(summary.originalPrice).toBe(50000);
      expect(summary.approvedAdditionalAmount).toBe(3000);
      expect(summary.revisedPrice).toBe(53000);
      expect(summary.pendingAdditionalAmount).toBe(5000);
    });
  });
});
