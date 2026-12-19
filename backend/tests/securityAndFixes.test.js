const fs = require('fs');
const path = require('path');
const os = require('os');
const request = require('supertest');
const mongoose = require('mongoose');
const nodemailer = require('nodemailer');
const app = require('../src/app');
const config = require('../src/config/env');
const User = require('../src/models/User');
const Organization = require('../src/models/Organization');
const Workspace = require('../src/models/Workspace');
const Project = require('../src/models/Project');
const ServiceRequest = require('../src/models/ServiceRequest');
const Asset = require('../src/models/Asset');
const Assignment = require('../src/models/Assignment');
const Deliverable = require('../src/models/Deliverable');
const RevisionRequest = require('../src/models/RevisionRequest');
const ChangeOrder = require('../src/models/ChangeOrder');
const Comment = require('../src/models/Comment');
const ActivityLog = require('../src/models/ActivityLog');
const { ROLES } = require('../src/constants/roles');
const { signToken } = require('../src/utils/token');
const storageService = require('../src/services/storageService');
const emailService = require('../src/services/emailService');
const authService = require('../src/services/authService');
const reviewService = require('../src/services/reviewService');
const revisionService = require('../src/services/revisionService');
const commentService = require('../src/services/commentService');
const assetService = require('../src/services/assetService');
const organizationService = require('../src/services/organizationService');
const userService = require('../src/services/userService');
const analyticsService = require('../src/services/analyticsService');
const notificationService = require('../src/services/notificationService');
const changeOrderService = require('../src/services/changeOrderService');
const { generateProjectInvoicePdf } = require('../src/services/invoiceService');
const { validateUploadedFile } = require('../src/utils/fileValidation');
const { assertWorkspacePlanQuota } = require('../src/utils/planQuota');

describe('Comprehensive Security, Multi-Tenant, Functional & Feature Verification', () => {
  const wsId = new mongoose.Types.ObjectId();
  const orgId = new mongoose.Types.ObjectId();
  const ownerId = new mongoose.Types.ObjectId();
  const colleagueId = new mongoose.Types.ObjectId();
  const adminId = new mongoose.Types.ObjectId();
  const pmId = new mongoose.Types.ObjectId();

  const colleagueToken = signToken({
    userId: colleagueId.toString(),
    email: 'colleague@abc.com',
    role: ROLES.FIRM_OWNER,
    organizationId: orgId.toString(),
    workspaceId: wsId.toString()
  });

  const pmToken = signToken({
    userId: pmId.toString(),
    email: 'pm@studio.com',
    role: ROLES.PROJECT_MANAGER,
    workspaceId: wsId.toString()
  });

  beforeEach(() => {
    jest.restoreAllMocks();
  });

  describe('1. Security & Data Exposure Fixes', () => {
    it('rejects JWT passed in URL query string (?token=...) and accepts HttpOnly cookie', async () => {
      jest.spyOn(User, 'findById').mockResolvedValue({
        _id: colleagueId,
        id: colleagueId.toString(),
        role: ROLES.FIRM_OWNER,
        workspaceId: wsId,
        accountStatus: 'ACTIVE',
        toJSON() {
          return { _id: this._id, role: this.role };
        }
      });

      const queryRes = await request(app).get(`/api/v1/auth/me?token=${colleagueToken}`);
      expect(queryRes.status).toBe(401);

      const cookieRes = await request(app)
        .get('/api/v1/auth/me')
        .set('Cookie', [`archvizon_token=${colleagueToken}`]);
      expect(cookieRes.status).toBe(200);
    });

    it('POST /api/v1/auth/logout clears HttpOnly cookie', async () => {
      const res = await request(app).post('/api/v1/auth/logout');
      expect(res.status).toBe(200);
      const setCookie = res.headers['set-cookie'] || [];
      expect(setCookie.some((c) => c.startsWith('archvizon_token=;'))).toBe(true);
    });

    it('does not serve /uploads/renders or /uploads/staging statically without auth', async () => {
      const r1 = await request(app).get('/uploads/renders/anything.jpg');
      const r2 = await request(app).get('/uploads/staging/anything.jpg');
      expect(r1.status).toBe(404);
      expect(r2.status).toBe(404);
    });

    it('escapes HTML injection payloads in transactional email templates', async () => {
      const origEmail = { ...config.email };
      config.email = { host: 'smtp.test', port: 587, user: 'u', pass: 'p', from: 'from@test.com' };
      const sendMailMock = jest.fn().mockResolvedValue({ messageId: 'm1' });
      jest.spyOn(nodemailer, 'createTransport').mockReturnValue({ sendMail: sendMailMock });

      try {
        await emailService.sendReviewLinkEmail({
          to: 'client@example.com',
          clientName: '<script>alert(1)</script>',
          studioName: '<b>Studio</b>',
          projectName: '<img src=x onerror=alert(2)>',
          projectCode: 'AV-1',
          reviewUrl: 'https://app.example.com/review/abc',
          customMessage: '<a href="javascript:evil()">click</a>'
        });

        const html = sendMailMock.mock.calls[0][0].html;
        expect(html).not.toContain('<script>');
        expect(html).not.toContain('<img src=x');
        expect(html).toContain('&lt;script&gt;alert(1)&lt;/script&gt;');
      } finally {
        config.email = origEmail;
      }
    });

    it('blocks suspended workspaces on /review/:token and strips requestedByEmail', async () => {
      jest.spyOn(Project, 'findOne').mockReturnValue({
        populate: jest.fn().mockReturnValue({
          populate: jest.fn().mockResolvedValue({
            _id: new mongoose.Types.ObjectId(),
            workspaceId: { name: 'Suspended Studio', status: 'SUSPENDED' }
          })
        })
      });

      const res = await request(app).get('/api/v1/review/suspended-token');
      expect(res.status).toBe(403);

      jest.spyOn(Project, 'findOne').mockReturnValue({
        populate: jest.fn().mockReturnValue({
          populate: jest.fn().mockResolvedValue({
            _id: new mongoose.Types.ObjectId(),
            projectCode: 'AV-1',
            name: 'Active Project',
            workspaceId: { name: 'Active Studio', slug: 'active', status: 'ACTIVE', branding: {} },
            agreement: {}
          })
        })
      });
      jest.spyOn(Deliverable, 'find').mockReturnValue({
        populate: jest.fn().mockReturnValue({
          populate: jest.fn().mockReturnValue({
            sort: jest.fn().mockReturnValue({ lean: jest.fn().mockResolvedValue([]) })
          })
        })
      });
      jest.spyOn(RevisionRequest, 'find').mockReturnValue({
        populate: jest.fn().mockReturnValue({
          populate: jest.fn().mockReturnValue({
            populate: jest.fn().mockReturnValue({
              populate: jest.fn().mockReturnValue({
                sort: jest.fn().mockReturnValue({
                  lean: jest.fn().mockResolvedValue([
                    {
                      _id: new mongoose.Types.ObjectId(),
                      description: 'Change lighting',
                      requestedByName: 'Client',
                      requestedByEmail: 'secret-client@private.com',
                      status: 'OPEN'
                    }
                  ])
                })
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
      jest.spyOn(Comment, 'find').mockReturnValue({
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

      const portalData = await reviewService.getReviewPortalData('valid-token');
      expect(portalData.revisions[0].requestedByEmail).toBeUndefined();
    });

    it('rejects path traversal in storageService.getFilePath and spoofed magic bytes in upload validation', async () => {
      expect(() => storageService.getFilePath('../../etc/passwd')).toThrow(/path traversal/i);

      const badJpg = path.join(os.tmpdir(), `spoof-${Date.now()}.jpg`);
      fs.writeFileSync(badJpg, '<script>alert(1)</script>');
      try {
        await expect(
          validateUploadedFile({
            path: badJpg,
            originalname: 'evil.jpg',
            mimetype: 'image/jpeg'
          })
        ).rejects.toThrow(/security inspection|do not match/i);
      } finally {
        if (fs.existsSync(badJpg)) fs.unlinkSync(badJpg);
      }
    });

    it('enforces 8-char password minimum on resetPassword', async () => {
      const res = await request(app)
        .post('/api/v1/auth/reset-password')
        .send({ token: 'abc', newPassword: 'short' });
      expect(res.status).toBe(400);

      await expect(authService.resetPassword({ token: 'abc', newPassword: '123' })).rejects.toThrow(/at least 8/i);
    });
  });

  describe('2. Multi-Tenant & Authorization Consistency', () => {
    it('allows same-org FIRM_OWNER colleagues in revisionService, commentService, and assetService', async () => {
      const projId = new mongoose.Types.ObjectId();
      const mockProject = {
        _id: projId,
        ownerId,
        organizationId: orgId,
        workspaceId: wsId
      };
      const colleague = {
        _id: colleagueId,
        role: ROLES.FIRM_OWNER,
        organizationId: orgId,
        workspaceId: wsId
      };

      jest.spyOn(Project, 'findById').mockResolvedValue(mockProject);
      jest.spyOn(RevisionRequest, 'find').mockReturnValue({
        populate: jest.fn().mockReturnValue({
          populate: jest.fn().mockReturnValue({
            populate: jest.fn().mockReturnValue({
              populate: jest.fn().mockReturnValue({
                populate: jest.fn().mockReturnValue({
                  sort: jest.fn().mockReturnValue({ lean: jest.fn().mockResolvedValue([]) })
                })
              })
            })
          })
        })
      });
      jest.spyOn(Comment, 'find').mockReturnValue({
        populate: jest.fn().mockReturnValue({
          populate: jest.fn().mockReturnValue({
            sort: jest.fn().mockReturnValue({ lean: jest.fn().mockResolvedValue([]) })
          })
        })
      });
      jest.spyOn(Asset, 'find').mockReturnValue({
        populate: jest.fn().mockReturnValue({
          sort: jest.fn().mockReturnValue({ lean: jest.fn().mockResolvedValue([]) })
        })
      });

      await expect(revisionService.getProjectRevisions(colleague, projId.toString())).resolves.toEqual([]);
      await expect(commentService.getProjectComments(colleague, projId.toString())).resolves.toEqual([]);
      await expect(assetService.getProjectAssets(colleague, projId.toString())).resolves.toEqual([]);
    });

    it('guards provisionMember against ADMIN/owner overwrite and cleans up removeMember side effects', async () => {
      jest.spyOn(Organization, 'findById').mockResolvedValue({
        _id: orgId,
        ownerId,
        workspaceId: wsId,
        memberIds: [ownerId]
      });
      jest.spyOn(User, 'findOne').mockResolvedValue({
        _id: adminId,
        role: ROLES.ADMIN,
        workspaceId: wsId
      });

      await expect(
        organizationService.provisionMember(
          { _id: ownerId, role: ROLES.FIRM_OWNER, workspaceId: wsId },
          orgId.toString(),
          { name: 'Admin', email: 'admin@studio.com', password: 'Password123!', role: ROLES.VISUALIZATION_ARTIST }
        )
      ).rejects.toThrow(/administrator/i);

      const memberDoc = {
        _id: colleagueId,
        role: ROLES.VISUALIZATION_ARTIST,
        organizationId: orgId,
        organization: 'ABC Org',
        workspaceId: wsId,
        save: jest.fn().mockResolvedValue(true)
      };
      const orgDoc = {
        _id: orgId,
        ownerId,
        workspaceId: wsId,
        memberIds: [ownerId, colleagueId],
        save: jest.fn().mockResolvedValue(true),
        populate: jest.fn().mockResolvedValue({ _id: orgId, memberIds: [ownerId] })
      };
      jest.spyOn(Organization, 'findById').mockResolvedValue(orgDoc);
      jest.spyOn(User, 'findById').mockResolvedValue(memberDoc);
      jest.spyOn(Project, 'find').mockReturnValue({
        select: jest.fn().mockReturnValue({ lean: jest.fn().mockResolvedValue([{ _id: new mongoose.Types.ObjectId() }]) })
      });
      const assignDelSpy = jest.spyOn(Assignment, 'deleteMany').mockResolvedValue({ deletedCount: 1 });

      await organizationService.removeMember(
        { _id: ownerId, role: ROLES.FIRM_OWNER, workspaceId: wsId },
        orgId.toString(),
        colleagueId.toString()
      );

      expect(memberDoc.organizationId).toBeNull();
      expect(memberDoc.organization).toBe('');
      expect(memberDoc.workspaceId).toBeNull();
      expect(memberDoc.role).toBe(ROLES.FIRM_OWNER);
      expect(assignDelSpy).toHaveBeenCalled();
    });

    it('applies workspaceId + organizationId together in listUsers and blocks self-demotion in updateUserRole', async () => {
      const findSpy = jest.spyOn(User, 'find').mockReturnValue({
        sort: jest.fn().mockReturnValue({
          skip: jest.fn().mockReturnValue({
            limit: jest.fn().mockResolvedValue([])
          })
        })
      });
      jest.spyOn(User, 'countDocuments').mockResolvedValue(0);

      await userService.listUsers({ workspaceId: wsId.toString(), organizationId: orgId.toString() });
      expect(findSpy).toHaveBeenCalledWith({
        workspaceId: wsId.toString(),
        organizationId: orgId.toString()
      });

      await expect(
        userService.updateUserRole(adminId.toString(), ROLES.FIRM_OWNER, { _id: adminId, role: ROLES.ADMIN })
      ).rejects.toThrow(/own account role/i);
    });
  });

  describe('3. Functional & Business-Logic Fixes', () => {
    it('validates public /review/:token POST inputs and normalizes login email', async () => {
      const badEmailRes = await request(app)
        .post(`/api/v1/review/tok123/deliverables/${new mongoose.Types.ObjectId()}/revisions`)
        .send({ description: 'Fix texture', clientEmail: 'not-an-email' });
      expect(badEmailRes.status).toBe(400);

      const userFindSpy = jest.spyOn(User, 'findOne').mockReturnValue({
        select: jest.fn().mockResolvedValue(null)
      });
      await expect(authService.login({ email: '  USER@Example.COM ', password: 'Password123!' })).rejects.toThrow(/Invalid/i);
      expect(userFindSpy).toHaveBeenCalledWith({ email: 'user@example.com' });
    });

    it('initializes project.deadline on Change Order approval when previously unset', async () => {
      const projId = new mongoose.Types.ObjectId();
      const coId = new mongoose.Types.ObjectId();
      const mockProject = {
        _id: projId,
        name: 'No Deadline Project',
        ownerId,
        workspaceId: wsId,
        deadline: null,
        save: jest.fn().mockResolvedValue(true)
      };
      const mockCo = {
        _id: coId,
        projectId: mockProject,
        title: 'Add Aerial Render',
        status: 'AWAITING_APPROVAL',
        deadlineImpactDays: 5,
        additionalAmount: 5000,
        revisedProjectPrice: 55000,
        save: jest.fn().mockResolvedValue(true),
        populate: jest.fn().mockResolvedValue({ _id: coId, status: 'APPROVED' })
      };
      jest.spyOn(ChangeOrder, 'findById').mockReturnValue({
        populate: jest.fn().mockResolvedValue(mockCo)
      });
      jest.spyOn(notificationService, 'notifyStaff').mockResolvedValue([]);
      jest.spyOn(Assignment, 'find').mockReturnValue({ select: jest.fn().mockResolvedValue([]) });
      jest.spyOn(ActivityLog, 'create').mockResolvedValue(true);

      await changeOrderService.respondToChangeOrder(
        { _id: ownerId, name: 'Owner', role: ROLES.FIRM_OWNER, workspaceId: wsId },
        coId.toString(),
        { decision: 'APPROVED' }
      );

      expect(mockProject.deadline).toBeInstanceOf(Date);
      expect(mockProject.save).toHaveBeenCalled();
    });

    it('analyticsService counts only latest deliverable per track and scopes getArtistVelocity to workspace', async () => {
      const rootId = new mongoose.Types.ObjectId();
      jest.spyOn(Project, 'find').mockReturnValue({
        lean: jest.fn().mockResolvedValue([{ _id: new mongoose.Types.ObjectId(), status: 'IN_PROGRESS', createdAt: new Date(), updatedAt: new Date() }])
      });
      jest.spyOn(Deliverable, 'find').mockReturnValue({
        lean: jest.fn().mockResolvedValue([
          { _id: rootId, version: 1, reviewStatus: 'REVISION_REQUESTED' },
          { _id: new mongoose.Types.ObjectId(), parentDeliverableId: rootId, version: 2, reviewStatus: 'APPROVED' }
        ])
      });
      jest.spyOn(RevisionRequest, 'countDocuments').mockResolvedValue(1);

      const metrics = await analyticsService.getOverviewMetrics({ _id: pmId, role: ROLES.PROJECT_MANAGER, workspaceId: wsId });
      expect(metrics.totalDeliverables).toBe(1);
      expect(metrics.approvedDeliverables).toBe(1);
      expect(metrics.approvalRate).toBe(100);
    });

    it('notifyStaff filters accountStatus ACTIVE', async () => {
      const desc = Object.getOwnPropertyDescriptor(mongoose.connection, 'readyState');
      Object.defineProperty(mongoose.connection, 'readyState', { value: 1, configurable: true });
      const userFindSpy = jest.spyOn(User, 'find').mockReturnValue({ select: jest.fn().mockResolvedValue([]) });
      try {
        await notificationService.notifyStaff({ type: 'TEST', title: 'Hi', message: 'Body', workspaceId: wsId });
        expect(userFindSpy).toHaveBeenCalledWith(
          expect.objectContaining({
            accountStatus: 'ACTIVE',
            workspaceId: wsId
          })
        );
      } finally {
        if (desc) Object.defineProperty(mongoose.connection, 'readyState', desc);
        else delete mongoose.connection.readyState;
      }
    });
  });

  describe('4. Reliability & Infrastructure', () => {
    it('gates legacy routes when enableLegacyStudio is false and removes duplicate mongodbUri key', async () => {
      expect(config.mongodbUri).toBeUndefined();
      const legacyRes = await request(app).get('/api/v1/catalog/assets');
      expect(legacyRes.status).toBe(404);
    });
  });

  describe('5. Invoices, Plan Quotas, Email Verification & Client Invites', () => {
    it('generates valid PDF invoice buffer and records ChangeOrder payment status', async () => {
      const pdfBuf = await generateProjectInvoicePdf({
        project: {
          projectCode: 'AV-INV-1',
          name: 'Villa Render',
          status: 'APPROVED',
          agreement: { budget: 40000, currency: 'INR', clientName: 'ABC Developers', clientAccepted: true }
        },
        changeOrders: [
          { title: 'Extra Cam', status: 'APPROVED', additionalAmount: 5000, paymentStatus: 'PAID', currency: 'INR' }
        ],
        workspace: { name: 'XYZ Studio' }
      });
      expect(pdfBuf.slice(0, 5).toString('ascii')).toBe('%PDF-');

      const coId = new mongoose.Types.ObjectId();
      const mockCo = {
        _id: coId,
        projectId: { _id: new mongoose.Types.ObjectId(), projectCode: 'AV-INV-1', workspaceId: wsId },
        paymentStatus: 'UNPAID',
        save: jest.fn().mockResolvedValue(true)
      };
      jest.spyOn(ChangeOrder, 'findById').mockReturnValue({ populate: jest.fn().mockResolvedValue(mockCo) });
      jest.spyOn(ActivityLog, 'create').mockResolvedValue(true);

      const updated = await changeOrderService.recordPayment(
        { _id: pmId, name: 'PM', role: ROLES.PROJECT_MANAGER, workspaceId: wsId },
        coId.toString(),
        { paymentStatus: 'PAID', paymentMethod: 'UPI', paymentReference: 'UTR123' }
      );
      expect(updated.paymentStatus).toBe('PAID');
      expect(updated.invoiceNumber).toContain('AV-INV-1');
    });

    it('enforces FREE workspace project quota and blocks EXTERNAL_CLIENT from creating projects', async () => {
      jest.spyOn(Workspace, 'findById').mockReturnValue({
        select: jest.fn().mockReturnValue({
          lean: jest.fn().mockResolvedValue({ _id: wsId, plan: 'FREE', status: 'ACTIVE' })
        })
      });
      jest.spyOn(Project, 'countDocuments').mockResolvedValue(5);

      await expect(assertWorkspacePlanQuota(wsId, 'projects')).rejects.toThrow(/limit reached/i);

      const projectService = require('../src/services/projectService');
      await expect(
        projectService.createProject(
          { _id: colleagueId, role: ROLES.FIRM_OWNER, accountType: 'EXTERNAL_CLIENT', workspaceId: wsId },
          { name: 'Unauthorized Project' }
        )
      ).rejects.toThrow(/External client accounts cannot create/i);
    });

    it('sends full /reset-password URL on forgotPassword when email is configured and supports Brevo API transport', async () => {
      const origEnv = config.env;
      const origEmail = { ...config.email };
      const origClientUrl = config.clientUrl;
      config.env = 'development';
      config.clientUrl = 'http://localhost:3000';
      config.email = { host: '', port: 587, user: '', pass: '', brevoApiKey: 'test-brevo-key', from: 'archvizon@gmail.com', fromName: 'Archvizon' };

      const mockUser = {
        email: 'user@example.com',
        name: 'Test User',
        save: jest.fn().mockResolvedValue(true)
      };
      jest.spyOn(User, 'findOne').mockResolvedValue(mockUser);
      const fetchSpy = jest.spyOn(global, 'fetch').mockResolvedValue({
        ok: true,
        json: async () => ({ messageId: 'brevo-msg-1' })
      });

      try {
        const result = await authService.forgotPassword('user@example.com');
        expect(result.resetToken).toBeDefined();
        expect(fetchSpy).toHaveBeenCalledWith(
          'https://api.brevo.com/v3/smtp/email',
          expect.objectContaining({
            method: 'POST',
            headers: expect.objectContaining({ 'api-key': 'test-brevo-key' })
          })
        );
        const sentPayload = JSON.parse(fetchSpy.mock.calls[0][1].body);
        expect(sentPayload.sender.email).toBe('archvizon@gmail.com');
        expect(sentPayload.htmlContent).toContain(`http://localhost:3000/reset-password?token=${result.resetToken}`);
      } finally {
        fetchSpy.mockRestore();
        config.env = origEnv;
        config.email = origEmail;
        config.clientUrl = origClientUrl;
      }
    });

    it('supports presigned S3/B2 asset upload, confirmation, and presigned download redirect', async () => {
      const origProvider = config.storageProvider;
      const origS3 = { ...config.s3 };
      config.storageProvider = 's3';
      config.s3 = {
        bucket: 'Archvizon',
        region: 'us-east-005',
        endpoint: 'https://s3.us-east-005.backblazeb2.com',
        accessKeyId: 'key-id',
        secretAccessKey: 'secret-key'
      };
      storageService._s3Client = { send: jest.fn() };

      const projId = new mongoose.Types.ObjectId();
      const assetId = new mongoose.Types.ObjectId();
      jest.spyOn(User, 'findById').mockResolvedValue({
        _id: ownerId,
        id: ownerId.toString(),
        role: ROLES.FIRM_OWNER,
        workspaceId: wsId,
        accountStatus: 'ACTIVE'
      });
      jest.spyOn(Project, 'findById').mockResolvedValue({
        _id: projId,
        ownerId,
        workspaceId: wsId
      });
      jest.spyOn(storageService, 'createPresignedUploadUrl').mockResolvedValue('https://s3.us-east-005.backblazeb2.com/Archvizon/signed-put');
      jest.spyOn(storageService, 'headObject').mockResolvedValue({ exists: true, contentLength: 1024, contentType: 'image/jpeg' });
      jest.spyOn(storageService, 'readRangeBuffer').mockResolvedValue(Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10]));
      jest.spyOn(Asset.prototype, 'save').mockResolvedValue(true);
      jest.spyOn(ActivityLog, 'create').mockResolvedValue(true);

      const ownerTok = signToken({ userId: ownerId.toString(), role: ROLES.FIRM_OWNER, workspaceId: wsId.toString() });

      try {
        const presignRes = await request(app)
          .post(`/api/v1/projects/${projId}/assets/presign`)
          .set('Authorization', `Bearer ${ownerTok}`)
          .send({ originalName: 'facade.jpg', mimeType: 'image/jpeg', size: 1024 });

        expect(presignRes.status).toBe(200);
        expect(presignRes.body.data.mode).toBe('s3');
        expect(presignRes.body.data.uploadUrl).toContain('signed-put');
        expect(presignRes.body.data.storageKey).toMatch(new RegExp(`^projects/${projId}/facade-.*\\.jpg$`));

        const confirmRes = await request(app)
          .post(`/api/v1/projects/${projId}/assets/confirm`)
          .set('Authorization', `Bearer ${ownerTok}`)
          .send({
            storageKey: presignRes.body.data.storageKey,
            originalName: 'facade.jpg',
            mimeType: 'image/jpeg',
            size: 1024,
            category: 'SOURCE_FILE'
          });
        expect(confirmRes.status).toBe(201);

        jest.spyOn(Asset, 'findById').mockResolvedValue({
          _id: assetId,
          projectId: projId,
          storageKey: presignRes.body.data.storageKey,
          originalName: 'facade.jpg',
          mimeType: 'image/jpeg'
        });
        jest.spyOn(storageService, 'objectExists').mockResolvedValue(true);
        jest.spyOn(storageService, 'createPresignedDownloadUrl').mockResolvedValue('https://s3.us-east-005.backblazeb2.com/Archvizon/signed-get');

        const dlJsonRes = await request(app)
          .get(`/api/v1/assets/${assetId}/download?format=json`)
          .set('Authorization', `Bearer ${ownerTok}`);
        expect(dlJsonRes.status).toBe(200);
        expect(dlJsonRes.body.data.url).toContain('signed-get');

        const dlRedirectRes = await request(app)
          .get(`/api/v1/assets/${assetId}/download`)
          .set('Authorization', `Bearer ${ownerTok}`);
        expect(dlRedirectRes.status).toBe(302);
        expect(dlRedirectRes.headers.location).toContain('signed-get');
      } finally {
        config.storageProvider = origProvider;
        config.s3 = origS3;
        storageService._s3Client = null;
      }
    });
  });

  describe('7. First Firm Owner Permissions (Org Member & Project CRUD)', () => {
    it('blocks non-owner PM/colleague from removing or modifying org members and lets first owner modify members', async () => {
      const orgDoc = {
        _id: orgId,
        name: 'Studio One',
        ownerId,
        workspaceId: wsId,
        memberIds: [ownerId, colleagueId, pmId],
        save: jest.fn().mockResolvedValue(true)
      };
      jest.spyOn(Organization, 'findById').mockReturnValue({
        populate: jest.fn().mockResolvedValue({ ...orgDoc, memberIds: [ownerId, colleagueId, pmId] }),
        ...orgDoc
      });

      await expect(
        organizationService.removeMember(
          { _id: pmId, role: ROLES.PROJECT_MANAGER, workspaceId: wsId },
          orgId.toString(),
          colleagueId.toString()
        )
      ).rejects.toThrow(/cannot remove members/i);

      await expect(
        organizationService.updateMember(
          { _id: colleagueId, role: ROLES.FIRM_OWNER, workspaceId: wsId },
          orgId.toString(),
          pmId.toString(),
          { name: 'Updated PM' }
        )
      ).rejects.toThrow(/Only the organization owner/i);

      const targetMember = {
        _id: colleagueId,
        name: 'Old Name',
        phone: '',
        role: ROLES.VISUALIZATION_ARTIST,
        accountStatus: 'ACTIVE',
        save: jest.fn().mockResolvedValue(true)
      };
      jest.spyOn(User, 'findById').mockResolvedValue(targetMember);

      await organizationService.updateMember(
        { _id: ownerId, role: ROLES.FIRM_OWNER, workspaceId: wsId },
        orgId.toString(),
        colleagueId.toString(),
        { name: 'Senior Artist', role: ROLES.PROJECT_MANAGER, accountStatus: 'SUSPENDED', phone: '9999999999' }
      );

      expect(targetMember.name).toBe('Senior Artist');
      expect(targetMember.role).toBe(ROLES.PROJECT_MANAGER);
      expect(targetMember.accountStatus).toBe('SUSPENDED');
      expect(targetMember.phone).toBe('9999999999');
      expect(targetMember.save).toHaveBeenCalled();
    });

    it('allows first Firm Owner to CRUD and delete any project in their org/workspace regardless of status', async () => {
      const projectService = require('../src/services/projectService');
      const projId = new mongoose.Types.ObjectId();
      const firstOwner = { _id: ownerId, role: ROLES.FIRM_OWNER, organizationId: orgId, workspaceId: wsId };
      const teammateProject = {
        _id: projId,
        name: 'Colleague Render',
        ownerId: pmId,
        organizationId: orgId,
        workspaceId: wsId,
        status: 'COMPLETED',
        save: jest.fn().mockResolvedValue(true)
      };

      jest.spyOn(Organization, 'exists').mockResolvedValue({ _id: orgId });
      jest.spyOn(Project, 'findById').mockResolvedValue(teammateProject);
      jest.spyOn(ActivityLog, 'create').mockResolvedValue(true);

      const updated = await projectService.updateProject(firstOwner, projId.toString(), { name: 'Updated Render Name' });
      expect(updated.name).toBe('Updated Render Name');

      jest.spyOn(Asset, 'find').mockResolvedValue([]);
      jest.spyOn(Asset, 'deleteMany').mockResolvedValue({ deletedCount: 0 });
      jest.spyOn(ServiceRequest, 'deleteMany').mockResolvedValue({ deletedCount: 0 });
      const delSpy = jest.spyOn(Project, 'findByIdAndDelete').mockResolvedValue(teammateProject);

      await expect(projectService.deleteProject(firstOwner, projId.toString())).resolves.toBe(true);
      expect(delSpy).toHaveBeenCalledWith(projId);

      const sameOrgColleague = { _id: colleagueId, role: ROLES.FIRM_OWNER, organizationId: orgId, workspaceId: wsId };
      await expect(projectService.deleteProject(sameOrgColleague, projId.toString())).resolves.toBe(true);
    });

    it('blocks PROJECT_MANAGER from creating organizations, adding org members, or creating/duplicating projects', async () => {
      const projectService = require('../src/services/projectService');
      const pmUser = { _id: pmId, role: ROLES.PROJECT_MANAGER, organizationId: orgId, workspaceId: wsId };

      await expect(
        organizationService.createOrganization(pmUser, { name: 'PM Org' })
      ).rejects.toThrow(/Firm Owner/i);

      await expect(
        projectService.createProject(pmUser, { name: 'PM Project' })
      ).rejects.toThrow(/Firm Owners/i);

      const origId = new mongoose.Types.ObjectId();
      jest.spyOn(Project, 'findById').mockResolvedValue({
        _id: origId,
        name: 'Existing Project',
        ownerId,
        organizationId: orgId,
        workspaceId: wsId
      });
      await expect(
        projectService.duplicateProject(pmUser, origId.toString())
      ).rejects.toThrow(/Firm Owners/i);

      jest.spyOn(User, 'findById').mockResolvedValue({
        _id: pmId,
        id: pmId.toString(),
        role: ROLES.PROJECT_MANAGER,
        workspaceId: wsId,
        accountStatus: 'ACTIVE'
      });

      const addMemberRes = await request(app)
        .post(`/api/v1/organizations/${orgId}/members`)
        .set('Authorization', `Bearer ${pmToken}`)
        .send({ email: 'new@studio.com' });
      expect(addMemberRes.status).toBe(403);

      const createProjRes = await request(app)
        .post('/api/v1/projects')
        .set('Authorization', `Bearer ${pmToken}`)
        .send({ name: 'PM Route Project' });
      expect(createProjRes.status).toBe(403);
    });

    it('auto-generates employee email and password in provisionMember when omitted', async () => {
      const generatedId = new mongoose.Types.ObjectId();
      const orgDoc = {
        _id: orgId,
        name: 'Apex Studio',
        ownerId,
        workspaceId: wsId,
        memberIds: [ownerId],
        save: jest.fn().mockResolvedValue(true)
      };

      jest.spyOn(Organization, 'findById').mockReturnValue({
        populate: jest.fn().mockResolvedValue({ ...orgDoc, memberIds: [ownerId, generatedId] }),
        ...orgDoc
      });
      jest.spyOn(User, 'findOne').mockResolvedValue(null);
      jest.spyOn(User, 'hashPassword').mockResolvedValue('hashed_pwd');
      jest.spyOn(User, 'create').mockImplementation(async (doc) => ({ _id: generatedId, ...doc }));
      jest.spyOn(notificationService, 'createNotification').mockResolvedValue({});

      const res = await organizationService.provisionMember(
        { _id: ownerId, role: ROLES.FIRM_OWNER, workspaceId: wsId },
        orgId.toString(),
        { name: 'Riya Kapoor', role: ROLES.VISUALIZATION_ARTIST }
      );

      expect(res.member.email).toBe('riya.kapoor@apexstudio.archvizon.com');
      expect(res.member.temporaryPassword).toBeDefined();
      expect(res.member.temporaryPassword.length).toBeGreaterThanOrEqual(8);
    });
  });
});
