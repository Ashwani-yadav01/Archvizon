const mongoose = require('mongoose');

const rateLimitSchema = new mongoose.Schema(
  {
    key: {
      type: String,
      required: true,
      unique: true,
      index: true
    },
    count: {
      type: Number,
      required: true,
      default: 1
    },
    resetTime: {
      type: Number,
      required: true
    },
    expiresAt: {
      type: Date,
      required: true,
      index: { expires: 0 }
    }
  },
  {
    versionKey: false
  }
);

module.exports = mongoose.model('RateLimit', rateLimitSchema);
