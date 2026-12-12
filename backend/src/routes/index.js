const express = require('express');
const { requireAuth, optionalAuth } = require('../middleware/auth.middleware');
const authCtrl = require('../controllers/auth.controller');
const prodCtrl = require('../controllers/products.controller');
const leadCtrl = require('../controllers/leads.controller');
const agentCtrl = require('../controllers/agent.controller');
const opsCtrl = require('../controllers/operations.controller');
const insightsCtrl = require('../controllers/insights.controller');
const Lead = require('../models/Lead');
const Conversation = require('../models/Conversation');
const { getOrCreateConversation, buildCustomerMemoryContext } = require('../services/conversation.service');
const { evaluateLeadQualification } = require('../services/qualification.service');

const router = express.Router();

// Auth
router.post('/auth/register', authCtrl.register);
router.post('/auth/login', authCtrl.login);
router.get('/auth/me', requireAuth, authCtrl.me);

// Products & RAG Knowledge
router.get('/products', prodCtrl.list);
router.post('/products/search', prodCtrl.semanticSearch);
router.post('/products/reindex-all', requireAuth, prodCtrl.reindex);
router.get('/products/:id', prodCtrl.getOne);
router.post('/products', requireAuth, prodCtrl.create);
router.put('/products/:id', requireAuth, prodCtrl.update);
router.delete('/products/:id', requireAuth, prodCtrl.remove);
router.post('/products/:id/reindex', requireAuth, prodCtrl.reindex);

// Leads
router.get('/leads', requireAuth, leadCtrl.list);
router.get('/leads/export', requireAuth, leadCtrl.exportCsv);
router.get('/leads/:id', requireAuth, leadCtrl.getOne);
router.post('/leads', requireAuth, leadCtrl.create);
router.put('/leads/:id', requireAuth, leadCtrl.update);
router.post('/leads/:id/qualify', requireAuth, leadCtrl.qualify);
router.post('/leads/:id/notes', requireAuth, leadCtrl.addNote);
router.post('/leads/:id/opt-out', requireAuth, leadCtrl.optOut);

// Conversations
router.get('/conversations/lead/:leadId', requireAuth, opsCtrl.getConversationsForLead);
router.post('/conversations/session', optionalAuth, opsCtrl.startConversationSession);

// AI Sales Agent & Tools
router.post('/agent/start-session', optionalAuth, async (req, res, next) => {
  try {
    const { name, email, phone, leadId } = req.body;
    let lead = leadId ? await Lead.findById(leadId) : null;
    if (!lead && email) {
      lead = await Lead.findOne({ email: email.toLowerCase() });
    }
    if (!lead) {
      if (!name || !email) {
        return res.status(400).json({ success: false, message: 'name and email or valid leadId required' });
      }
      lead = await Lead.create({ name, email, phone: phone || '+91-90000-00000', source: 'web_chat', isSynthetic: true });
      await evaluateLeadQualification(lead._id);
    }
    const conversation = await getOrCreateConversation({ leadId: lead._id, channel: 'web_chat' });
    const memory = await buildCustomerMemoryContext(lead._id, conversation._id);
    res.json({ success: true, lead: await Lead.findById(lead._id).populate('interestedProductId', 'name price').lean(), conversation, memory });
  } catch (err) {
    next(err);
  }
});
router.post('/agent/chat', optionalAuth, agentCtrl.chat);
router.post('/agent/initiate', optionalAuth, agentCtrl.initiate);
router.get('/agent/tools/logs', requireAuth, agentCtrl.getToolLogs);
router.post('/agent/tools/invoke', requireAuth, agentCtrl.invokeToolDirect);

// Follow-ups
router.get('/followups', requireAuth, opsCtrl.listFollowUps);
router.post('/followups', requireAuth, opsCtrl.createFollowUp);
router.patch('/followups/:id/status', requireAuth, opsCtrl.updateFollowUpStatus);
router.post('/followups/process-due', requireAuth, opsCtrl.processDueFollowUps);
router.post('/followups/:id/retry', requireAuth, opsCtrl.retryFollowUp);

// Human Escalations
router.get('/escalations', requireAuth, opsCtrl.listEscalations);
router.post('/escalations/:id/accept', requireAuth, opsCtrl.acceptEscalation);
router.post('/escalations/:id/notes', requireAuth, opsCtrl.addEscalationNote);
router.patch('/escalations/:id/resolve', requireAuth, opsCtrl.resolveEscalation);

// Sales & Conversions
router.get('/sales', requireAuth, opsCtrl.listSales);
router.post('/sales/verify-conversion', requireAuth, opsCtrl.verifyConversion);

// Analytics & Reports
router.get('/analytics/overview', requireAuth, insightsCtrl.getOverview);
router.get('/reports', requireAuth, insightsCtrl.listReports);
router.get('/reports/:id', requireAuth, insightsCtrl.getReport);
router.post('/reports/generate', requireAuth, insightsCtrl.generateReport);
router.get('/reports/:id/download', requireAuth, insightsCtrl.downloadReport);

// Evaluation Suite
router.get('/evaluation/scenarios', requireAuth, insightsCtrl.getEvalScenarios);
router.get('/evaluation/runs', requireAuth, insightsCtrl.listEvalRuns);
router.post('/evaluation/run', requireAuth, insightsCtrl.runEvalSuite);

// Settings
router.get('/settings', requireAuth, insightsCtrl.getSettings);
router.put('/settings', requireAuth, insightsCtrl.updateSettings);

module.exports = router;
