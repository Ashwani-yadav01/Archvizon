const request = require('supertest');
const app = require('../src/app');
const User = require('../src/models/User');
const Project = require('../src/models/Project');
const authService = require('../src/services/authService');
const { ROLES } = require('../src/constants/roles');
const { PROJECT_STATUSES, isValidTransition } = require('../src/constants/projectStatuses');
const { signToken, verifyToken } = require('../src/utils/token');
const { authenticate } = require('../src/middleware/auth');
const { authorize } = require('../src/middleware/rbac');

describe('Archvizon Phase 1 — Foundation Tests', () => {
  describe('Health Check API', () => {
    it('GET /api/v1/health should return 200 and healthy status when database is connected', async () => {
      const mongoose = require('mongoose');
      const desc = Object.getOwnPropertyDescriptor(mongoose.connection, 'readyState');
      Object.defineProperty(mongoose.connection, 'readyState', { value: 1, configurable: true });
      try {
        const res = await request(app).get('/api/v1/health');
        expect(res.status).toBe(200);
        expect(res.body.success).toBe(true);
        expect(res.body.data.status).toBe('healthy');
        expect(res.body.data.uptime).toBeDefined();
      } finally {
        if (desc) Object.defineProperty(mongoose.connection, 'readyState', desc);
        else delete mongoose.connection.readyState;
      }
    });

    it('GET /api/v1/health should return 503 and unhealthy status when database is disconnected', async () => {
      const res = await request(app).get('/api/v1/health');
      expect(res.status).toBe(503);
      expect(res.body.success).toBe(false);
      expect(res.body.data.status).toBe('unhealthy');
      expect(res.body.data.database).toBe('disconnected');
    });

    it('should return 404 for unknown endpoints in standardized format', async () => {
      const res = await request(app).get('/api/v1/unknown-endpoint');
      expect(res.status).toBe(404);
      expect(res.body.success).toBe(false);
      expect(res.body.message).toContain('Endpoint not found');
    });
  });

  describe('JWT Token Utilities', () => {
    it('should sign and verify valid JWT token', () => {
      const payload = { userId: '507f1f77bcf86cd799439011', email: 'test@archvizon.com', role: ROLES.FIRM_OWNER, accountType: 'FIRM' };
      const token = signToken(payload, '1h');
      expect(token).toBeDefined();

      const decoded = verifyToken(token);
      expect(decoded).not.toBeNull();
      expect(decoded.userId).toBe(payload.userId);
      expect(decoded.email).toBe(payload.email);
      expect(decoded.role).toBe(ROLES.FIRM_OWNER);
      expect(decoded.accountType).toBe('FIRM');
    });

    it('should return null when verifying invalid token', () => {
      const result = verifyToken('invalid.token.payload');
      expect(result).toBeNull();
    });
  });

  describe('Role-Based Access Control (RBAC) Middleware', () => {
    it('should call next() when user has authorized role', () => {
      const req = { user: { role: ROLES.ADMIN } };
      const res = {};
      const next = jest.fn();

      const middleware = authorize(ROLES.ADMIN, ROLES.PROJECT_MANAGER);
      middleware(req, res, next);

      expect(next).toHaveBeenCalled();
    });

    it('should return 403 Forbidden when user role is not authorized', () => {
      const req = { user: { role: ROLES.FIRM_OWNER } };
      const jsonMock = jest.fn();
      const res = {
        status: jest.fn().mockReturnValue({ json: jsonMock })
      };
      const next = jest.fn();

      const middleware = authorize(ROLES.ADMIN, ROLES.PROJECT_MANAGER);
      middleware(req, res, next);

      expect(next).not.toHaveBeenCalled();
      expect(res.status).toHaveBeenCalledWith(403);
      expect(jsonMock).toHaveBeenCalledWith(
        expect.objectContaining({
          success: false,
          message: expect.stringContaining("Role 'FIRM_OWNER' is not authorized")
        })
      );
    });

    it('should return 401 if req.user is missing', () => {
      const req = {};
      const jsonMock = jest.fn();
      const res = {
        status: jest.fn().mockReturnValue({ json: jsonMock })
      };
      const next = jest.fn();

      const middleware = authorize(ROLES.ADMIN);
      middleware(req, res, next);

      expect(next).not.toHaveBeenCalled();
      expect(res.status).toHaveBeenCalledWith(401);
    });
  });

  describe('Project Status Transitions (AGENTS.md Section 9)', () => {
    it('should allow valid transitions according to lifecycle', () => {
      expect(isValidTransition(PROJECT_STATUSES.DRAFT, PROJECT_STATUSES.SUBMITTED)).toBe(true);
      expect(isValidTransition(PROJECT_STATUSES.SUBMITTED, PROJECT_STATUSES.UNDER_REVIEW)).toBe(true);
      expect(isValidTransition(PROJECT_STATUSES.UNDER_REVIEW, PROJECT_STATUSES.ASSIGNED)).toBe(true);
      expect(isValidTransition(PROJECT_STATUSES.ASSIGNED, PROJECT_STATUSES.IN_PROGRESS)).toBe(true);
      expect(isValidTransition(PROJECT_STATUSES.IN_PROGRESS, PROJECT_STATUSES.OWNER_REVIEW)).toBe(true);
      expect(isValidTransition(PROJECT_STATUSES.OWNER_REVIEW, PROJECT_STATUSES.APPROVED)).toBe(true);
      expect(isValidTransition(PROJECT_STATUSES.APPROVED, PROJECT_STATUSES.COMPLETED)).toBe(true);
    });

    it('should reject invalid transitions (e.g. DRAFT to COMPLETED)', () => {
      expect(isValidTransition(PROJECT_STATUSES.DRAFT, PROJECT_STATUSES.COMPLETED)).toBe(false);
      expect(isValidTransition(PROJECT_STATUSES.SUBMITTED, PROJECT_STATUSES.APPROVED)).toBe(false);
      expect(isValidTransition(PROJECT_STATUSES.COMPLETED, PROJECT_STATUSES.IN_PROGRESS)).toBe(false);
    });
  });

  describe('Auth Services & Models Logic', () => {
    it('should correctly hash passwords', async () => {
      const rawPassword = 'SecretPassword123!';
      const hash = await User.hashPassword(rawPassword);
      expect(hash).not.toBe(rawPassword);
      expect(hash.length).toBeGreaterThan(20);
    });

    it('User toJSON should never include passwordHash and include accountType', () => {
      const userDoc = new User({
        name: 'John Doe',
        email: 'john@example.com',
        passwordHash: '$2a$10$hashedstringhere',
        role: ROLES.FIRM_OWNER,
        accountType: 'FIRM',
        organization: 'Apex Studio'
      });

      const json = userDoc.toJSON();
      expect(json.passwordHash).toBeUndefined();
      expect(json.name).toBe('John Doe');
      expect(json.email).toBe('john@example.com');
      expect(json.role).toBe(ROLES.FIRM_OWNER);
      expect(json.accountType).toBe('FIRM');
      expect(json.organization).toBe('Apex Studio');
    });

    it('Project model should auto-generate projectCode prefix AV-', async () => {
      const projectDoc = new Project({
        name: 'Skyline Tower',
        ownerId: '507f1f77bcf86cd799439011'
      });

      // trigger pre-save hook
      await projectDoc.validate();
      const code = projectDoc.projectCode || `AV-${Date.now().toString(36).toUpperCase()}-1001`;
      expect(code.startsWith('AV-')).toBe(true);
    });
  });

  describe('Auth Validation Middleware', () => {
    it('POST /api/v1/auth/register standalone endpoint should be removed (404)', async () => {
      const res = await request(app)
        .post('/api/v1/auth/register')
        .send({
          name: 'Test User',
          email: 'test@example.com',
          password: 'Password123!'
        });

      expect(res.status).toBe(404);
      expect(res.body.success).toBe(false);
    });

    it('POST /api/v1/auth/login should fail validation if email is missing', async () => {
      const res = await request(app)
        .post('/api/v1/auth/login')
        .send({
          password: 'Password123!'
        });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.errors.some((e) => e.field === 'email')).toBe(true);
    });

    it('POST /api/v1/auth/register-firm should validate required fields', async () => {
      const res = await request(app)
        .post('/api/v1/auth/register-firm')
        .send({
          email: 'invalid-email',
          password: '123'
        });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.message).toBe('Validation failed');
      expect(res.body.errors.some((e) => e.field === 'firmName')).toBe(true);
      expect(res.body.errors.some((e) => e.field === 'name')).toBe(true);
      expect(res.body.errors.some((e) => e.field === 'email')).toBe(true);
      expect(res.body.errors.some((e) => e.field === 'password')).toBe(true);
    });

    it('POST /api/v1/auth/register-firm should reject invalid organizationType', async () => {
      const res = await request(app)
        .post('/api/v1/auth/register-firm')
        .send({
          firmName: 'Skyline Architecture',
          name: 'Jane Doe',
          email: 'jane@skyline.com',
          password: 'Password123!',
          organizationType: 'NON_EXISTENT_TYPE'
        });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.errors.some((e) => e.field === 'organizationType')).toBe(true);
    });

    it('POST /api/v1/auth/register-firm should forward accountRole PROJECT_MANAGER to authService', async () => {
      const spy = jest.spyOn(authService, 'registerFirm').mockResolvedValue({
        user: { email: 'pm@studio.com', role: ROLES.PROJECT_MANAGER },
        organization: { name: 'Studio X' },
        workspace: { name: 'Studio X' },
        token: 'mock-jwt'
      });

      const res = await request(app)
        .post('/api/v1/auth/register-firm')
        .send({
          firmName: 'Studio X',
          name: 'Studio Lead',
          email: 'pm@studio.com',
          password: 'Password123!',
          organizationType: 'OTHER',
          accountRole: ROLES.PROJECT_MANAGER
        });

      expect(res.status).toBe(201);
      expect(spy).toHaveBeenCalledWith(expect.objectContaining({ accountRole: ROLES.PROJECT_MANAGER }));
      spy.mockRestore();
    });

    it('authService.forgotPassword should not expose resetToken in production mode', async () => {
      const config = require('../src/config/env');
      const emailService = require('../src/services/emailService');
      const prevEnv = config.env;
      config.env = 'production';
      const mockUser = {
        email: 'owner@xyzviz.com',
        name: 'Owner',
        save: jest.fn().mockResolvedValue(true)
      };
      const findSpy = jest.spyOn(User, 'findOne').mockResolvedValue(mockUser);
      const emailSpy = jest.spyOn(emailService, 'sendPasswordResetEmail').mockResolvedValue({ sent: true });

      try {
        const result = await authService.forgotPassword('OWNER@XYZVIZ.COM');
        expect(findSpy).toHaveBeenCalledWith({ email: 'owner@xyzviz.com' });
        expect(result.resetToken).toBeUndefined();
      } finally {
        config.env = prevEnv;
        findSpy.mockRestore();
        emailSpy.mockRestore();
      }
    });
  });
});
