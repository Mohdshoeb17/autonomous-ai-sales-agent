const agentService = require('../services/agent.service');
const ToolExecutionLog = require('../models/ToolExecutionLog');
const { executeTool } = require('../services/tools.service');

async function chat(req, res, next) {
  try {
    const { leadId, sessionId, message, simulateFailure } = req.body;
    if (!leadId || !message) {
      return res.status(400).json({ success: false, message: 'leadId and message are required' });
    }
    const result = await agentService.processChatTurn({
      leadId,
      sessionId,
      message,
      simulateFailure: Boolean(simulateFailure),
    });
    res.json({ success: true, ...result });
  } catch (err) {
    next(err);
  }
}

async function getToolLogs(req, res, next) {
  try {
    const filter = {};
    if (req.query.leadId) filter.leadId = req.query.leadId;
    if (req.query.toolName) filter.toolName = req.query.toolName;
    const logs = await ToolExecutionLog.find(filter).sort({ createdAt: -1 }).limit(100).lean();
    res.json({ success: true, logs });
  } catch (err) {
    next(err);
  }
}

async function invokeToolDirect(req, res, next) {
  try {
    const { toolName, arguments: args = {}, leadId = null, conversationId = null } = req.body;
    if (!toolName) return res.status(400).json({ success: false, message: 'toolName is required' });
    const outcome = await executeTool(toolName, args, { leadId, conversationId });
    res.json({ success: outcome.ok, ...outcome });
  } catch (err) {
    next(err);
  }
}

async function initiate(req, res, next) {
  try {
    const { leadId, sessionId } = req.body;
    if (!leadId) return res.status(400).json({ success: false, message: 'leadId is required' });
    const result = await agentService.initiateProactiveOutreach({ leadId, sessionId });
    res.json({ success: true, ...result });
  } catch (err) {
    next(err);
  }
}

module.exports = { chat, initiate, getToolLogs, invokeToolDirect };
