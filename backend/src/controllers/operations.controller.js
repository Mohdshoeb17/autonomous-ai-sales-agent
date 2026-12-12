const followupService = require('../services/followup.service');
const escalationService = require('../services/escalation.service');
const salesService = require('../services/sales.service');
const conversationService = require('../services/conversation.service');

// Follow-ups
async function listFollowUps(req, res, next) {
  try {
    const followUps = await followupService.listFollowUps(req.query);
    res.json({ success: true, followUps });
  } catch (err) {
    next(err);
  }
}

async function createFollowUp(req, res, next) {
  try {
    const followUp = await followupService.scheduleFollowUp({ ...req.body, createdBy: 'manual' });
    res.status(201).json({ success: true, followUp });
  } catch (err) {
    next(err);
  }
}

async function updateFollowUpStatus(req, res, next) {
  try {
    const followUp = await followupService.updateFollowUpStatus(req.params.id, req.body.status);
    res.json({ success: true, followUp });
  } catch (err) {
    next(err);
  }
}

async function processDueFollowUps(req, res, next) {
  try {
    const summary = await followupService.processDueFollowUps({
      simulateTransientFailure: Boolean(req.body?.simulateTransientFailure),
    });
    res.json({ success: true, summary });
  } catch (err) {
    next(err);
  }
}

async function retryFollowUp(req, res, next) {
  try {
    const summary = await followupService.retryFollowUp(req.params.id);
    res.json({ success: true, summary });
  } catch (err) {
    next(err);
  }
}

// Escalations
async function listEscalations(req, res, next) {
  try {
    const escalations = await escalationService.listEscalations(req.query);
    res.json({ success: true, escalations });
  } catch (err) {
    next(err);
  }
}

async function acceptEscalation(req, res, next) {
  try {
    const escalation = await escalationService.acceptEscalation(req.params.id, req.user);
    res.json({ success: true, escalation });
  } catch (err) {
    next(err);
  }
}

async function addEscalationNote(req, res, next) {
  try {
    const escalation = await escalationService.addEscalationNote(
      req.params.id,
      req.body.content,
      req.user?.name || 'Sales Rep'
    );
    res.json({ success: true, escalation });
  } catch (err) {
    next(err);
  }
}

async function resolveEscalation(req, res, next) {
  try {
    const escalation = await escalationService.resolveEscalation(req.params.id, {
      ...req.body,
      authorName: req.user?.name || 'Sales Rep',
    });
    res.json({ success: true, escalation });
  } catch (err) {
    next(err);
  }
}

// Sales
async function listSales(req, res, next) {
  try {
    const sales = await salesService.listSales();
    res.json({ success: true, sales });
  } catch (err) {
    next(err);
  }
}

async function verifyConversion(req, res, next) {
  try {
    const sale = await salesService.recordVerifiedConversion({
      ...req.body,
      isHumanApproved: Boolean(req.user),
      convertedBy: req.body.convertedBy || 'human_rep',
    });
    res.status(201).json({ success: true, sale });
  } catch (err) {
    next(err);
  }
}

// Conversations
async function getConversationsForLead(req, res, next) {
  try {
    const conversations = await conversationService.getConversationsByLead(req.params.leadId);
    const memory = await conversationService.buildCustomerMemoryContext(req.params.leadId);
    res.json({ success: true, conversations, memory });
  } catch (err) {
    next(err);
  }
}

async function startConversationSession(req, res, next) {
  try {
    const { leadId, sessionId } = req.body;
    if (!leadId) return res.status(400).json({ success: false, message: 'leadId is required' });
    const conversation = await conversationService.getOrCreateConversation({ leadId, sessionId });
    const memory = await conversationService.buildCustomerMemoryContext(leadId, conversation._id);
    res.json({ success: true, conversation, memory });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  listFollowUps,
  createFollowUp,
  updateFollowUpStatus,
  processDueFollowUps,
  retryFollowUp,
  listEscalations,
  acceptEscalation,
  addEscalationNote,
  resolveEscalation,
  listSales,
  verifyConversion,
  getConversationsForLead,
  startConversationSession,
};
