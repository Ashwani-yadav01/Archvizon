const express = require('express');
const mongoose = require('mongoose');
const router = express.Router();
const { authenticate } = require('../middleware/auth');
const realtimeService = require('../services/realtimeService');
const projectService = require('../services/projectService');

router.get('/stream', authenticate, async (req, res, next) => {
  try {
    const userId = (req.user._id || req.user.id).toString();
    const projectId = req.query.projectId ? String(req.query.projectId).trim() : null;

    if (projectId) {
      if (!mongoose.Types.ObjectId.isValid(projectId)) {
        return res.status(400).json({ success: false, message: 'Invalid projectId query parameter' });
      }
      await projectService.getProjectById(req.user, projectId);
    }

    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');
    if (typeof res.flushHeaders === 'function') {
      res.flushHeaders();
    }

    const sendEvent = (payload) => {
      try {
        res.write(`event: ${payload.event}\n`);
        res.write(`data: ${JSON.stringify(payload)}\n\n`);
      } catch {
        // Connection closed
      }
    };

    res.write(': connected\n\n');

    const unsubUser = realtimeService.subscribeUser(userId, sendEvent);
    const unsubProject = projectId ? realtimeService.subscribeProject(projectId, sendEvent) : () => {};

    const heartbeat = setInterval(() => {
      try {
        res.write(': ping\n\n');
      } catch {
        // Connection closed
      }
    }, 25000);
    if (heartbeat.unref) heartbeat.unref();

    req.on('close', () => {
      clearInterval(heartbeat);
      unsubUser();
      unsubProject();
    });
  } catch (error) {
    next(error);
  }
});

module.exports = router;
