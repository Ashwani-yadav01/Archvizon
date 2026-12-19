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
const changeOrderRoutes = require('./changeOrderRoutes');
const reviewRoutes = require('./reviewRoutes');
const eventRoutes = require('./eventRoutes');
const paymentRoutes = require('./paymentRoutes');
const storageService = require('../services/storageService');
const emailService = require('../services/emailService');
const { sendSuccess } = require('../utils/response');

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

module.exports = router;
