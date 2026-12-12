const mongoose = require('mongoose');

const escalationNoteSchema = new mongoose.Schema(
  {
    authorName: { type: String, default: 'Sales Rep' },
    content: { type: String, required: true },
    createdAt: { type: Date, default: Date.now },
  },
  { _id: true }
);

const escalationSchema = new mongoose.Schema(
  {
    leadId: { type: mongoose.Schema.Types.ObjectId, ref: 'Lead', required: true, index: true },
    conversationId: { type: mongoose.Schema.Types.ObjectId, ref: 'Conversation', default: null },
    reason: { type: String, required: true },
    category: {
      type: String,
      enum: ['customer_request', 'unauthorized_discount', 'low_confidence', 'payment_issue', 'complex_requirement', 'system_error'],
      default: 'complex_requirement',
    },
    priority: { type: String, enum: ['high', 'medium', 'low'], default: 'high' },
    status: { type: String, enum: ['open', 'accepted', 'resolved'], default: 'open', index: true },
    aiSummary: { type: String, default: '' },
    assignedTo: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    assignedToName: { type: String, default: '' },
    internalNotes: { type: [escalationNoteSchema], default: [] },
    resolvedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Escalation', escalationSchema);
