const mongoose = require('mongoose');

const followUpSchema = new mongoose.Schema(
  {
    leadId: { type: mongoose.Schema.Types.ObjectId, ref: 'Lead', required: true, index: true },
    conversationId: { type: mongoose.Schema.Types.ObjectId, ref: 'Conversation', default: null },
    scheduledFor: { type: Date, required: true, index: true },
    channel: { type: String, enum: ['in_app', 'email_sim', 'whatsapp_sim'], default: 'in_app' },
    reason: { type: String, required: true },
    context: { type: String, default: '' },
    status: {
      type: String,
      enum: ['pending', 'processing', 'sent', 'completed', 'cancelled', 'failed', 'skipped_opt_out', 'skipped_converted'],
      default: 'pending',
      index: true,
    },
    retryCount: { type: Number, default: 0 },
    maxRetries: { type: Number, default: 3 },
    lastAttemptAt: { type: Date, default: null },
    nextRetryAt: { type: Date, default: null },
    errorReason: { type: String, default: '' },
    notificationTitle: { type: String, default: '' },
    notificationBody: { type: String, default: '' },
    executedAt: { type: Date, default: null },
    createdBy: { type: String, enum: ['ai_agent', 'cron', 'manual'], default: 'ai_agent' },
  },
  { timestamps: true }
);

module.exports = mongoose.model('FollowUp', followUpSchema);
