const request = require('supertest');
const mongoose = require('mongoose');
const app = require('../src/app');
const User = require('../src/models/User');
const Project = require('../src/models/Project');
const Assignment = require('../src/models/Assignment');
const Scene = require('../src/models/Scene');
const { connectDB, disconnectDB } = require('../src/config/db');
const { ROLES } = require('../src/constants/roles');
const { signToken } = require('../src/utils/token');

describe('Archvizon Phase 2 — 3D Scene Modeling & Artist-Only Permissions Tests', () => {
  const ownerId = new mongoose.Types.ObjectId().toString();
  const artistId = new mongoose.Types.ObjectId().toString();
  const unassignedArtistId = new mongoose.Types.ObjectId().toString();
  const managerId = new mongoose.Types.ObjectId().toString();

  const ownerToken = signToken({ userId: ownerId, email: 'owner@test.com', role: ROLES.FIRM_OWNER });
  const artistToken = signToken({ userId: artistId, email: 'artist@test.com', role: ROLES.VISUALIZATION_ARTIST });
  const unassignedArtistToken = signToken({ userId: unassignedArtistId, email: 'other-artist@test.com', role: ROLES.VISUALIZATION_ARTIST });
  const managerToken = signToken({ userId: managerId, email: 'pm@test.com', role: ROLES.PROJECT_MANAGER });

  let projectId;
  let sceneId;

  beforeAll(async () => {
    await connectDB();
    jest.spyOn(User, 'findById').mockImplementation((id) => {
      const idStr = id ? id.toString() : '';
      let role = ROLES.FIRM_OWNER;
      if (idStr === managerId) role = ROLES.PROJECT_MANAGER;
      if (idStr === artistId || idStr === unassignedArtistId) role = ROLES.VISUALIZATION_ARTIST;

      return Promise.resolve({
        _id: id,
        id: idStr,
        name: 'Scene Test User',
        email: 'user@test.com',
        role,
        accountStatus: 'ACTIVE'
      });
    });

    const project = await Project.create({
      name: 'Villa Paradiso 3D',
      propertyType: 'RESIDENTIAL',
      ownerId: new mongoose.Types.ObjectId(ownerId)
    });
    projectId = project._id.toString();

    await Assignment.create({
      projectId: project._id,
      assignedTo: new mongoose.Types.ObjectId(artistId),
      assignedBy: new mongoose.Types.ObjectId(managerId),
      roleOnProject: ROLES.VISUALIZATION_ARTIST
    });
  });

  afterAll(async () => {
    await Scene.deleteMany({ projectId });
    await Assignment.deleteMany({ projectId });
    await Project.findByIdAndDelete(projectId);
    jest.restoreAllMocks();
    await disconnectDB();
  });

  it('GET /api/v1/projects/:projectId/scene should initialize a default scene for the assigned artist', async () => {
    const res = await request(app)
      .get(`/api/v1/projects/${projectId}/scene`)
      .set('Authorization', `Bearer ${artistToken}`);

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.scene).toBeDefined();
    expect(res.body.data.scene.projectId.toString()).toBe(projectId);
    expect(Array.isArray(res.body.data.scene.objects)).toBe(true);
    expect(res.body.data.scene.objects.length).toBeGreaterThanOrEqual(1);

    sceneId = res.body.data.scene._id.toString();
  });

  it('GET /api/v1/scenes/:sceneId should allow read access to assigned artist and PM, but forbid firm owner (403)', async () => {
    const artistRes = await request(app)
      .get(`/api/v1/scenes/${sceneId}`)
      .set('Authorization', `Bearer ${artistToken}`);
    expect(artistRes.status).toBe(200);

    const pmRes = await request(app)
      .get(`/api/v1/scenes/${sceneId}`)
      .set('Authorization', `Bearer ${managerToken}`);
    expect(pmRes.status).toBe(200);

    const ownerRes = await request(app)
      .get(`/api/v1/scenes/${sceneId}`)
      .set('Authorization', `Bearer ${ownerToken}`);
    expect(ownerRes.status).toBe(403);
  });

  it('should reject access to scene from an unassigned artist (403)', async () => {
    const res = await request(app)
      .get(`/api/v1/scenes/${sceneId}`)
      .set('Authorization', `Bearer ${unassignedArtistToken}`);

    expect(res.status).toBe(403);
    expect(res.body.success).toBe(false);
  });

  it('POST /api/v1/scenes/:sceneId/objects should allow assigned artist, and reject firm owner & PM (403)', async () => {
    const newObj = {
      id: 'test-sofa-uuid',
      type: 'FURNITURE',
      name: 'Custom Italian Leather Sofa',
      position: { x: 2, y: 0.5, z: 1 },
      rotation: { x: 0, y: 45, z: 0 },
      scale: { x: 2.2, y: 0.9, z: 1.0 },
      geometry: { type: 'BOX', parameters: { width: 2.2, height: 0.9, depth: 1.0 } },
      material: { color: '#475569', roughness: 0.8, metalness: 0.1 }
    };

    const ownerAttempt = await request(app)
      .post(`/api/v1/scenes/${sceneId}/objects`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send(newObj);
    expect(ownerAttempt.status).toBe(403);

    const pmAttempt = await request(app)
      .post(`/api/v1/scenes/${sceneId}/objects`)
      .set('Authorization', `Bearer ${managerToken}`)
      .send(newObj);
    expect(pmAttempt.status).toBe(403);

    const res = await request(app)
      .post(`/api/v1/scenes/${sceneId}/objects`)
      .set('Authorization', `Bearer ${artistToken}`)
      .send(newObj);

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.newObject.name).toBe('Custom Italian Leather Sofa');
  });

  it('PUT /api/v1/scenes/:sceneId should save synchronized objects for assigned artist', async () => {
    const updatedObjects = [
      {
        id: 'cube-01',
        type: 'PRIMITIVE_CUBE',
        name: 'Transformed Cube',
        position: { x: 5, y: 2.5, z: -3 },
        rotation: { x: 0, y: 90, z: 0 },
        scale: { x: 2, y: 2, z: 2 },
        material: { color: '#10b981', roughness: 0.3 }
      }
    ];

    const res = await request(app)
      .put(`/api/v1/scenes/${sceneId}`)
      .set('Authorization', `Bearer ${artistToken}`)
      .send({
        objects: updatedObjects,
        environment: {
          backgroundColor: '#020617',
          ambientLight: { color: '#ffffff', intensity: 0.9 }
        }
      });

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.scene.objects.length).toBe(1);
    expect(res.body.data.scene.objects[0].name).toBe('Transformed Cube');
    expect(res.body.data.scene.environment.backgroundColor).toBe('#020617');
    expect(res.body.data.scene.version).toBeGreaterThan(1);
  });

  it('DELETE /api/v1/scenes/:sceneId/objects/:objectId should remove an object for assigned artist', async () => {
    const res = await request(app)
      .delete(`/api/v1/scenes/${sceneId}/objects/cube-01`)
      .set('Authorization', `Bearer ${artistToken}`);

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.remainingCount).toBe(0);
  });
});
