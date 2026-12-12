const mongoose = require('mongoose');

const toolExecutionLogSchema = new mongoose.Schema(
  {
    conversationId: { type: mongoose.Schema.Types.ObjectId, ref: 'Conversation', default: null },
    leadId: { type: mongoose.Schema.Types.ObjectId, ref: 'Lead', default: null },
    toolName: { type: String, required: true, index: true },
    arguments: { type: mongoose.Schema.Types.Mixed, default: {} },
    status: {
      type: String,
      enum: ['success', 'validation_error', 'policy_blocked', 'failed'],
      required: true,
    },
    result: { type: mongoose.Schema.Types.Mixed, default: null },
    errorDetails: { type: String, default: '' },
    latencyMs: { type: Number, default: 0 },
  },
  { timestamps: true }
);

toolExecutionLogSchema.index({ createdAt: -1 });

module.exports = mongoose.model('ToolExecutionLog', toolExecutionLogSchema);
