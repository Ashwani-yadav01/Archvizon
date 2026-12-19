const express = require('express');
const mongoose = require('mongoose');
const router = express.Router();
const config = require('../config/env');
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
const eventRoutes = require('./eventRoutes');
const paymentRoutes = require('./paymentRoutes');
const storageService = require('../services/storageService');
const emailService = require('../services/emailService');
const { sendSuccess, sendError } = require('../utils/response');

// Health check endpoint
router.get('/health', (req, res) => {
  const dbConnected = mongoose.connection.readyState === 1;
  const payload = {
    status: dbConnected ? 'healthy' : 'unhealthy',
    database: dbConnected ? 'connected' : 'disconnected',
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
    storageProvider: storageService.getStorageInfo().provider,
    emailConfigured: emailService.isConfigured()
  };

  if (!dbConnected) {
    return res.status(503).json({
      success: false,
      message: 'Archvizon API degraded: database disconnected',
      data: payload
    });
  }

  return sendSuccess(res, 200, 'Archvizon API is operational', payload);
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
router.use('/change-orders', changeOrderRoutes);
router.use('/review', reviewRoutes);
router.use('/events', eventRoutes);
router.use('/payments', paymentRoutes);

// Legacy / de-scoped routes gated behind explicit opt-in flag
const requireLegacyStudio = (req, res, next) => {
  if (!config.enableLegacyStudio) {
    return sendError(res, 404, `Endpoint not found: ${req.method} ${req.originalUrl}`);
  }
  return next();
};

router.use('/scenes', requireLegacyStudio, sceneRoutes);
router.use('/catalog', requireLegacyStudio, catalogRoutes);
router.use('/staging', requireLegacyStudio, stagingRoutes);
router.use('/render', requireLegacyStudio, renderRoutes);
router.use('/renders', requireLegacyStudio, renderRoutes);

module.exports = router;
