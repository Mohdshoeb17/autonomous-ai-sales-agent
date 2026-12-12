const mongoose = require('mongoose');

const messageSchema = new mongoose.Schema(
  {
    role: { type: String, enum: ['user', 'assistant', 'system'], required: true },
    content: { type: String, required: true },
    intent: { type: String, default: '' },
    toolCalls: [
      {
        toolName: String,
        arguments: mongoose.Schema.Types.Mixed,
        status: String,
        resultSummary: String,
      },
    ],
    ragSources: [
      {
        productName: String,
        section: String,
        score: Number,
      },
    ],
    modelUsed: { type: String, default: '' },
    latencyMs: { type: Number, default: 0 },
    tokensUsed: {
      promptTokens: { type: Number, default: 0 },
      completionTokens: { type: Number, default: 0 },
      totalTokens: { type: Number, default: 0 },
    },
    estimatedCostUsd: { type: Number, default: 0 },
    fallbackUsed: { type: Boolean, default: false },
    timestamp: { type: Date, default: Date.now },
  },
  { _id: true }
);

const conversationSchema = new mongoose.Schema(
  {
    leadId: { type: mongoose.Schema.Types.ObjectId, ref: 'Lead', required: true, index: true },
    sessionId: { type: String, required: true, unique: true },
    channel: { type: String, enum: ['web_chat', 'eval_harness', 'api'], default: 'web_chat' },
    status: { type: String, enum: ['active', 'escalated', 'closed'], default: 'active' },
    messages: { type: [messageSchema], default: [] },
    memorySnapshot: {
      customerPreferences: { type: [String], default: [] },
      recommendedProducts: { type: [String], default: [] },
      keyFacts: { type: [String], default: [] },
      lastSummary: { type: String, default: '' },
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Conversation', conversationSchema);
