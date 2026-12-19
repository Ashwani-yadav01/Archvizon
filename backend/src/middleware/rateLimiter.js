const mongoose = require('mongoose');
const RateLimit = require('../models/RateLimit');

/**
 * Distributed-ready sliding window rate limiter backed by MongoDB TTL collection
 * with automatic in-memory fallback when MongoDB is unavailable.
 */
function createRateLimiter({
  windowMs = 15 * 60 * 1000,
  max = 100,
  prefix = 'rl',
  message = 'Too many requests, please try again later.'
} = {}) {
  const fallbackRequests = new Map();

  const cleanupInterval = setInterval(() => {
    const now = Date.now();
    for (const [key, record] of fallbackRequests.entries()) {
      if (now - record.resetTime > windowMs) {
        fallbackRequests.delete(key);
      }
    }
  }, Math.max(windowMs, 60000));

  if (cleanupInterval.unref) {
    cleanupInterval.unref();
  }

  async function incrementInMongo(key, now) {
    const nextReset = now + windowMs;
    const expiresAt = new Date(nextReset);

    // First reset expired window atomically if present, else insert or increment
    let doc = await RateLimit.findOneAndUpdate(
      { key, resetTime: { $gt: now } },
      { $inc: { count: 1 } },
      { new: true }
    );

    if (!doc) {
      doc = await RateLimit.findOneAndUpdate(
        { key },
        { $set: { count: 1, resetTime: nextReset, expiresAt } },
        { upsert: true, new: true }
      );
    }

    return { count: doc.count, resetTime: doc.resetTime };
  }

  function incrementInMemory(key, now) {
    let record = fallbackRequests.get(key);
    if (!record || now > record.resetTime) {
      record = {
        count: 1,
        resetTime: now + windowMs
      };
      fallbackRequests.set(key, record);
    } else {
      record.count += 1;
    }
    return record;
  }

  return async (req, res, next) => {
    if (process.env.NODE_ENV === 'test') {
      return next();
    }

    const ip = req.ip || req.headers['x-forwarded-for'] || req.socket?.remoteAddress || 'unknown';
    const key = `${prefix}:${ip}`;
    const now = Date.now();

    let record;
    if (mongoose.connection.readyState === 1) {
      try {
        record = await incrementInMongo(key, now);
      } catch {
        record = incrementInMemory(key, now);
      }
    } else {
      record = incrementInMemory(key, now);
    }

    const remaining = Math.max(0, max - record.count);
    const retryAfterSeconds = Math.max(1, Math.ceil((record.resetTime - now) / 1000));

    res.setHeader('X-RateLimit-Limit', max);
    res.setHeader('X-RateLimit-Remaining', remaining);
    res.setHeader('X-RateLimit-Reset', Math.ceil(record.resetTime / 1000));

    if (record.count > max) {
      res.setHeader('Retry-After', retryAfterSeconds);
      return res.status(429).json({
        success: false,
        message,
        retryAfter: retryAfterSeconds
      });
    }

    return next();
  };
}

module.exports = {
  createRateLimiter,
  authLimiter: createRateLimiter({
    prefix: 'auth',
    windowMs: 15 * 60 * 1000,
    max: 60,
    message: 'Too many authentication attempts. Please try again after 15 minutes.'
  }),
  reviewLimiter: createRateLimiter({
    prefix: 'review',
    windowMs: 15 * 60 * 1000,
    max: 200,
    message: 'Too many review portal requests. Please try again shortly.'
  })
};
