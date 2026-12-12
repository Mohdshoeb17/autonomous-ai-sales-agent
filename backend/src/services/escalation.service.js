const Escalation = require('../models/Escalation');
const Lead = require('../models/Lead');
const Conversation = require('../models/Conversation');

async function listEscalations({ status } = {}) {
  const filter = {};
  if (status) filter.status = status;
  return Escalation.find(filter)
    .populate('leadId', 'name email phone score temperature status interestedProductName budget careerGoal objections aiSummary')
    .sort({ createdAt: -1 })
    .lean();
}

async function createEscalation({
  leadId,
  conversationId = null,
  reason,
  category = 'complex_requirement',
  priority = 'high',
  aiSummary = '',
}) {
  const lead = await Lead.findById(leadId);
  if (!lead) {
    const err = new Error('Lead not found for escalation');
    err.statusCode = 404;
    throw err;
  }

  let computedSummary = aiSummary || lead.aiSummary;
  if (!computedSummary) {
    computedSummary = `Lead ${lead.name} (${lead.temperature.toUpperCase()}, score ${lead.score}/100) interested in ${
      lead.interestedProductName || 'SkillBridge courses'
    }. Escalation reason: ${reason}`;
  }

  const escalation = await Escalation.create({
    leadId: lead._id,
    conversationId,
    reason,
    category,
    priority,
    status: 'open',
    aiSummary: computedSummary,
  });

  if (lead.status !== 'converted' && lead.status !== 'opted_out') {
    lead.status = 'escalated';
    await lead.save();
  }

  if (conversationId) {
    await Conversation.findByIdAndUpdate(conversationId, { status: 'escalated' });
  }

  return escalation.toObject();
}

async function acceptEscalation(id, user) {
  const esc = await Escalation.findById(id);
  if (!esc) {
    const err = new Error('Escalation not found');
    err.statusCode = 404;
    throw err;
  }
  esc.status = 'accepted';
  esc.assignedTo = user?._id || null;
  esc.assignedToName = user?.name || 'Human Sales Advisor';
  await esc.save();
  return esc.toObject();
}

async function addEscalationNote(id, content, authorName = 'Sales Rep') {
  const esc = await Escalation.findById(id);
  if (!esc) {
    const err = new Error('Escalation not found');
    err.statusCode = 404;
    throw err;
  }
  esc.internalNotes.push({ content, authorName });
  await esc.save();
  return esc.toObject();
}

async function resolveEscalation(id, { leadStatus, resolutionNote, authorName = 'Sales Rep' } = {}) {
  const esc = await Escalation.findById(id);
  if (!esc) {
    const err = new Error('Escalation not found');
    err.statusCode = 404;
    throw err;
  }
  esc.status = 'resolved';
  esc.resolvedAt = new Date();
  if (resolutionNote) {
    esc.internalNotes.push({ content: `Resolved: ${resolutionNote}`, authorName });
  }
  await esc.save();

  if (leadStatus && esc.leadId) {
    await Lead.findByIdAndUpdate(esc.leadId, { status: leadStatus });
  }

  return esc.toObject();
}

module.exports = {
  listEscalations,
  createEscalation,
  acceptEscalation,
  addEscalationNote,
  resolveEscalation,
};
