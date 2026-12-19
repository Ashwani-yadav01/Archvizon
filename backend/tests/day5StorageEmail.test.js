const fs = require('fs');
const path = require('path');
const os = require('os');
const request = require('supertest');
const mongoose = require('mongoose');
const nodemailer = require('nodemailer');
const app = require('../src/app');
const config = require('../src/config/env');
const storageService = require('../src/services/storageService');
const emailService = require('../src/services/emailService');
const User = require('../src/models/User');
const Project = require('../src/models/Project');
const ActivityLog = require('../src/models/ActivityLog');
const { ROLES } = require('../src/constants/roles');
const { signToken } = require('../src/utils/token');

describe('Day 5 — S3/R2 Storage Driver, Transactional Email & Review Link Dispatch Tests', () => {
  const wsAId = new mongoose.Types.ObjectId();
  const wsBId = new mongoose.Types.ObjectId();
  const pmAId = new mongoose.Types.ObjectId().toString();
  const pmBId = new mongoose.Types.ObjectId().toString();

  const pmAToken = signToken({ userId: pmAId, email: 'pmA@xyzviz.com', role: ROLES.PROJECT_MANAGER, workspaceId: wsAId.toString() });
  const pmBToken = signToken({ userId: pmBId, email: 'pmB@lumen3d.com', role: ROLES.PROJECT_MANAGER, workspaceId: wsBId.toString() });

  beforeAll(() => {
    jest.spyOn(User, 'findById').mockImplementation((id) => {
      const idStr = id ? id.toString() : '';
      if (idStr === pmAId) {
        return Promise.resolve({ _id: id, id: idStr, name: 'XYZ PM', role: ROLES.PROJECT_MANAGER, workspaceId: wsAId, accountStatus: 'ACTIVE' });
      }
      return Promise.resolve({ _id: id, id: idStr, name: 'Lumen PM', role: ROLES.PROJECT_MANAGER, workspaceId: wsBId, accountStatus: 'ACTIVE' });
    });
  });

  afterAll(() => {
    jest.restoreAllMocks();
  });

  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('Health Check & Storage/Email Readiness', () => {
    it('GET /api/v1/health should expose storageProvider and emailConfigured flags', async () => {
      const desc = Object.getOwnPropertyDescriptor(mongoose.connection, 'readyState');
      Object.defineProperty(mongoose.connection, 'readyState', { value: 1, configurable: true });
      try {
        const res = await request(app).get('/api/v1/health');
        expect(res.status).toBe(200);
        expect(res.body.data.storageProvider).toBeDefined();
        expect(typeof res.body.data.emailConfigured).toBe('boolean');
      } finally {
        if (desc) Object.defineProperty(mongoose.connection, 'readyState', desc);
        else delete mongoose.connection.readyState;
      }
    });
  });

  describe('Storage Service (Local + S3/R2 Driver)', () => {
    const origProvider = config.storageProvider;
    const origS3 = { ...config.s3 };

    afterEach(() => {
      config.storageProvider = origProvider;
      config.s3 = { ...origS3 };
      storageService._s3Client = null;
    });

    it('should upload, check existence, read stream, and delete via S3Client when S3/R2 is configured', async () => {
      config.storageProvider = 's3';
      config.s3 = {
        bucket: 'archvizon-renders',
        region: 'auto',
        endpoint: 'https://r2.example.com',
        accessKeyId: 'test-key',
        secretAccessKey: 'test-secret'
      };

      const sendMock = jest.fn(async (cmd) => {
        if (cmd.constructor.name === 'GetObjectCommand') {
          return { Body: 'mock-stream' };
        }
        return {};
      });
      storageService._s3Client = { send: sendMock };

      expect(storageService.isS3Configured()).toBe(true);
      expect(storageService.getStorageInfo().provider).toBe('s3');

      const tmpFile = path.join(os.tmpdir(), `archvizon-s3-test-${Date.now()}.txt`);
      fs.writeFileSync(tmpFile, 'hello-render');

      await storageService.saveUploadedFile(tmpFile, 'projects/123/render.txt', 'text/plain');
      expect(sendMock).toHaveBeenCalled();
      expect(fs.existsSync(tmpFile)).toBe(false); // local temp cleaned up

      const exists = await storageService.objectExists('projects/123/render.txt');
      expect(exists).toBe(true);

      const stream = await storageService.getReadStream('projects/123/render.txt');
      expect(stream).toBe('mock-stream');

      await storageService.deleteFile('projects/123/render.txt');
      expect(sendMock).toHaveBeenCalledTimes(4);
    });

    it('deliverableService.uploadNewVersion should call saveUploadedFile only once', async () => {
      const deliverableService = require('../src/services/deliverableService');
      const Deliverable = require('../src/models/Deliverable');
      const Asset = require('../src/models/Asset');
      const Assignment = require('../src/models/Assignment');

      const projId = new mongoose.Types.ObjectId();
      const artistId = new mongoose.Types.ObjectId();
      const delivId = new mongoose.Types.ObjectId();

      const mockProject = {
        _id: projId,
        projectCode: 'AV-TEST-01',
        name: 'Test Project',
        ownerId: new mongoose.Types.ObjectId(),
        workspaceId: wsAId,
        status: 'IN_PROGRESS',
        save: jest.fn().mockResolvedValue(true)
      };

      const prevDeliv = {
        _id: delivId,
        projectId: projId,
        serviceRequestId: null,
        deliverableType: 'IMAGE_RENDER',
        version: 1,
        title: 'Facade Render',
        hostedTourUrl: '',
        originalAssetId: null,
        metadata: {}
      };

      jest.spyOn(Deliverable, 'findById').mockResolvedValue(prevDeliv);
      jest.spyOn(Project, 'findById').mockResolvedValue(mockProject);
      jest.spyOn(Assignment, 'exists').mockResolvedValue(true);
      jest.spyOn(Deliverable, 'findOne').mockReturnValue({
        sort: jest.fn().mockReturnValue({
          select: jest.fn().mockResolvedValue({ version: 1 })
        })
      });
      const saveSpy = jest.spyOn(storageService, 'saveUploadedFile').mockResolvedValue('projects/test/v2.png');
      jest.spyOn(Asset.prototype, 'save').mockResolvedValue(true);
      jest.spyOn(Deliverable.prototype, 'save').mockResolvedValue(true);
      jest.spyOn(Deliverable.prototype, 'populate').mockResolvedValue({ _id: new mongoose.Types.ObjectId(), version: 2 });
      jest.spyOn(ActivityLog, 'create').mockResolvedValue(true);

      const res = await deliverableService.uploadNewVersion(
        { _id: artistId, id: artistId.toString(), role: ROLES.VISUALIZATION_ARTIST, workspaceId: wsAId },
        delivId.toString(),
        { path: path.join(config.uploadDir, 'projects', projId.toString(), 'v2.png'), originalname: 'v2.png', mimetype: 'image/png', size: 1024 },
        { notes: 'Updated lighting' }
      );

      expect(res.version).toBe(2);
      expect(saveSpy).toHaveBeenCalledTimes(1);
    });
  });

  describe('Email Service & Review Link Dispatch', () => {
    const origEmail = { ...config.email };

    afterEach(() => {
      config.email = { ...origEmail };
      emailService._transporter = null;
    });

    it('should simulate email gracefully when SMTP is not configured', async () => {
      config.email = { host: '', port: 587, user: '', pass: '', from: 'noreply@archvizon.com' };
      const res = await emailService.sendReviewLinkEmail({
        to: 'client@abcdevelopers.com',
        clientName: 'ABC Developers',
        studioName: 'XYZ Visualizations',
        projectName: 'Luxury Apartment, Gorakhpur',
        projectCode: 'AV-XYZ-GKP01',
        reviewUrl: 'http://localhost:3000/review/xyz-token'
      });

      expect(res.sent).toBe(false);
      expect(res.simulated).toBe(true);
      expect(res.to).toBe('client@abcdevelopers.com');
    });

    it('should send transactional email via Nodemailer when SMTP is configured', async () => {
      config.email = {
        host: 'smtp.example.com',
        port: 587,
        user: 'mailer',
        pass: 'secret',
        from: 'studio@archvizon.com'
      };
      const sendMailMock = jest.fn().mockResolvedValue({ messageId: 'msg-123' });
      jest.spyOn(nodemailer, 'createTransport').mockReturnValue({ sendMail: sendMailMock });

      const res = await emailService.sendChangeOrderCreatedEmail({
        to: 'client@abcdevelopers.com',
        clientName: 'Ramesh Sharma',
        projectName: 'Luxury Apartment, Gorakhpur',
        title: 'Extra Twilight View',
        currency: 'INR',
        originalPrice: 50000,
        additionalAmount: 3000,
        revisedPrice: 53000,
        reviewUrl: 'http://localhost:3000/review/xyz-token'
      });

      expect(res.sent).toBe(true);
      expect(res.messageId).toBe('msg-123');
      expect(sendMailMock).toHaveBeenCalledWith(
        expect.objectContaining({
          to: 'client@abcdevelopers.com',
          subject: expect.stringContaining('Extra Twilight View')
        })
      );
    });

    it('POST /api/v1/projects/:id/review-link/send should dispatch review link and enforce workspace isolation', async () => {
      const projId = new mongoose.Types.ObjectId();
      const mockProject = {
        _id: projId,
        projectCode: 'AV-XYZ-GKP01',
        name: 'Luxury Apartment, Gorakhpur',
        ownerId: new mongoose.Types.ObjectId(),
        workspaceId: { _id: wsAId, name: 'XYZ Visualizations', branding: { brandName: 'XYZ Visualizations' } },
        agreement: { clientName: 'ABC Developers' },
        reviewToken: null,
        reviewLinkEnabled: false,
        save: jest.fn().mockResolvedValue(true)
      };

      jest.spyOn(Project, 'findById').mockReturnValue({
        populate: jest.fn().mockResolvedValue(mockProject)
      });
      jest.spyOn(ActivityLog, 'create').mockResolvedValue(true);

      // Cross-workspace PM denied
      const resCross = await request(app)
        .post(`/api/v1/projects/${projId}/review-link/send`)
        .set('Authorization', `Bearer ${pmBToken}`)
        .send({ recipientEmail: 'client@abcdevelopers.com' });
      expect(resCross.status).toBe(403);

      // Studio A PM succeeds and auto-enables reviewToken
      const resOk = await request(app)
        .post(`/api/v1/projects/${projId}/review-link/send`)
        .set('Authorization', `Bearer ${pmAToken}`)
        .send({ recipientEmail: 'client@abcdevelopers.com', message: 'Please review v2!' });

      expect(resOk.status).toBe(200);
      expect(mockProject.reviewLinkEnabled).toBe(true);
      expect(mockProject.reviewToken).toBeTruthy();
      expect(resOk.body.data.reviewUrl).toContain(`/review/${mockProject.reviewToken}`);
      expect(resOk.body.data.recipientEmail).toBe('client@abcdevelopers.com');
    });
  });
});
