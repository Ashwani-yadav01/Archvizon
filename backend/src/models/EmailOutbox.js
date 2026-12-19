const mongoose = require('mongoose');

const emailOutboxSchema = new mongoose.Schema(
  {
    to: { type: String, required: true, trim: true, lowercase: true },
    subject: { type: String, required: true },
    text: { type: String, default: '' },
    html: { type: String, default: '' },
    status: {
      type: String,
      enum: ['PENDING', 'SENT', 'FAILED'],
      default: 'PENDING',
      index: true
    },
    attempts: { type: Number, default: 1 },
    maxAttempts: { type: Number, default: 5 },
    nextRetryAt: { type: Date, default: () => new Date(Date.now() + 60000), index: true },
    sentAt: { type: Date, default: null },
    lastError: { type: String, default: '' }
  },
  { timestamps: true }
);

module.exports = mongoose.model('EmailOutbox', emailOutboxSchema);
