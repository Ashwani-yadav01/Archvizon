const express = require('express');
const mongoose = require('mongoose');
const router = express.Router();
const authRoutes = require('./authRoutes');
const userRoutes = require('./userRoutes');
const projectRoutes = require('./projectRoutes');
const assetRoutes = require('./assetRoutes');
const notificationRoutes = require('./notificationRoutes');
const deliverableRoutes = require('./deliverableRoutes');
const revisionRoutes = require('./revisionRoutes');
const commentRoutes = require('./commentRoutes');
const organizationRoutes = require('./organizationRoutes');
const analyticsRoutes = require('./analyticsRoutes');
const sceneRoutes = require('./sceneRoutes');
const catalogRoutes = require('./catalogRoutes');
const stagingRoutes = require('./stagingRoutes');
const renderRoutes = require('./renderRoutes');
const changeOrderRoutes = require('./changeOrderRoutes');
const reviewRoutes = require('./reviewRoutes');
const storageService = require('../services/storageService');
const emailService = require('../services/emailService');
const { sendSuccess } = require('../utils/response');

// Health check endpoint
router.get('/health', (req, res) => {
  const dbConnected = mongoose.connection.readyState === 1;
  return sendSuccess(res, 200, 'Archvizon API is operational', {
    status: 'healthy',
    database: dbConnected ? 'connected' : 'disconnected',
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
    storageProvider: storageService.getStorageInfo().provider,
    emailConfigured: emailService.isConfigured()
  });
});

router.use('/auth', authRoutes);
router.use('/users', userRoutes);
router.use('/projects', projectRoutes);
router.use('/assets', assetRoutes);
router.use('/notifications', notificationRoutes);
router.use('/deliverables', deliverableRoutes);
router.use('/revisions', revisionRoutes);
router.use('/comments', commentRoutes);
router.use('/organizations', organizationRoutes);
router.use('/analytics', analyticsRoutes);
router.use('/scenes', sceneRoutes);
router.use('/catalog', catalogRoutes);
router.use('/staging', stagingRoutes);
router.use('/render', renderRoutes);
router.use('/renders', renderRoutes);
router.use('/change-orders', changeOrderRoutes);
router.use('/review', reviewRoutes);

module.exports = router;
