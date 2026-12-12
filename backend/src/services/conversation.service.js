const { v4: uuidv4 } = require('uuid');
const Conversation = require('../models/Conversation');
const Lead = require('../models/Lead');
const FollowUp = require('../models/FollowUp');

async function getOrCreateConversation({ leadId, sessionId, channel = 'web_chat' }) {
  if (sessionId) {
    const existing = await Conversation.findOne({ sessionId });
    if (existing) return existing;
  }

  if (leadId) {
    const latest = await Conversation.findOne({ leadId, status: { $ne: 'closed' } }).sort({ updatedAt: -1 });
    if (latest && !sessionId) return latest;
  }

  return Conversation.create({
    leadId,
    sessionId: sessionId || `sess_${uuidv4().slice(0, 12)}`,
    channel,
    status: 'active',
    messages: [],
  });
}

async function getConversationsByLead(leadId) {
  return Conversation.find({ leadId }).sort({ updatedAt: -1 }).lean();
}

/**
 * Builds persistent customer memory separated from the system prompt.
 * Retrieves previous conversations, preferences, product recommendations, objections, and pending follow-ups.
 */
async function buildCustomerMemoryContext(leadId, currentConversationId = null) {
  const [lead, conversations, pendingFollowUps] = await Promise.all([
    Lead.findById(leadId)
      .populate('interestedProductId', 'name price')
      .populate('recommendedProductIds', 'name price')
      .lean(),
    Conversation.find({ leadId }).sort({ updatedAt: -1 }).limit(5).lean(),
    FollowUp.find({ leadId, status: 'pending' }).sort({ scheduledFor: 1 }).lean(),
  ]);

  if (!lead) return null;

  const priorMessages = [];
  for (const conv of conversations) {
    const isCurrent = currentConversationId && conv._id.toString() === currentConversationId.toString();
    const recent = (conv.messages || []).slice(-10).map((m) => ({
      session: isCurrent ? 'current' : 'previous',
      role: m.role,
      content: m.content,
      timestamp: m.timestamp,
    }));
    priorMessages.push(...recent);
  }

  return {
    customerProfile: {
      leadId: lead._id.toString(),
      name: lead.name,
      email: lead.email,
      persona: lead.persona,
      careerGoal: lead.careerGoal,
      skills: lead.skills,
      budget: lead.budget,
      purchaseTimeline: lead.purchaseTimeline,
      score: lead.score,
      temperature: lead.temperature,
      status: lead.status,
      purchaseIntent: lead.purchaseIntent,
      interestedProduct: lead.interestedProductId?.name || lead.interestedProductName || null,
      recommendedProducts: (lead.recommendedProductIds || []).map((p) => `${p.name} (₹${p.price})`),
      optedOut: Boolean(lead.consent?.optedOut),
      marketingAllowed: Boolean(lead.consent?.marketingAllowed),
      preferredChannel: lead.consent?.preferredChannel || 'in_app',
    },
    objectionsHistory: (lead.objections || []).map((o) => ({
      category: o.category,
      text: o.rawText,
      resolved: o.resolved,
    })),
    pendingFollowUps: pendingFollowUps.map((f) => ({
      scheduledFor: f.scheduledFor,
      reason: f.reason,
      channel: f.channel,
      context: f.context,
    })),
    previousSummary: lead.aiSummary || conversations[0]?.memorySnapshot?.lastSummary || '',
    recentTurns: priorMessages.slice(-14),
    isReturningCustomer: conversations.length > 1 || priorMessages.length > 0,
  };
}

module.exports = {
  getOrCreateConversation,
  getConversationsByLead,
  buildCustomerMemoryContext,
};
