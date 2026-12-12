const FollowUp = require('../models/FollowUp');
const Lead = require('../models/Lead');
const { getSettings } = require('./settings.service');

async function listFollowUps({ status, leadId, limit = 100 } = {}) {
  const filter = {};
  if (status) filter.status = status;
  if (leadId) filter.leadId = leadId;
  return FollowUp.find(filter)
    .populate('leadId', 'name email phone status temperature score consent interestedProductName')
    .sort({ scheduledFor: 1 })
    .limit(Number(limit))
    .lean();
}

async function scheduleFollowUp({
  leadId,
  conversationId = null,
  scheduledFor,
  channel = 'in_app',
  reason,
  context = '',
  createdBy = 'ai_agent',
}) {
  const lead = await Lead.findById(leadId);
  if (!lead) {
    const err = new Error('Lead not found');
    err.statusCode = 404;
    throw err;
  }

  // Strict business rule: NEVER schedule follow-ups for opted-out or converted leads
  if (lead.consent?.optedOut || lead.status === 'opted_out' || !lead.consent?.marketingAllowed) {
    const err = new Error('Follow-up blocked: customer has opted out of further communication');
    err.statusCode = 403;
    throw err;
  }
  if (lead.status === 'converted') {
    const err = new Error('Follow-up blocked: customer is already converted');
    err.statusCode = 409;
    throw err;
  }

  const settings = await getSettings();
  const parsedDate = scheduledFor ? new Date(scheduledFor) : new Date(Date.now() + settings.followupConfig.defaultDelayHours * 3600 * 1000);
  if (Number.isNaN(parsedDate.getTime())) {
    const err = new Error('Invalid follow-up date');
    err.statusCode = 400;
    throw err;
  }

  const followUp = await FollowUp.create({
    leadId: lead._id,
    conversationId,
    scheduledFor: parsedDate,
    channel: lead.consent?.preferredChannel || channel,
    reason,
    context,
    status: 'pending',
    maxRetries: settings.followupConfig.maxRetries,
    createdBy,
  });

  lead.nextFollowUpAt = parsedDate;
  await lead.save();

  return followUp.toObject();
}

/**
 * Processes due follow-ups safely with consent + conversion checks + retry mechanism.
 * Uses simulated in-app notifications only (no real unsolicited external messaging).
 */
async function processDueFollowUps({ simulateTransientFailure = false } = {}) {
  const now = new Date();
  const dueItems = await FollowUp.find({
    status: 'pending',
    scheduledFor: { $lte: now },
    $or: [{ nextRetryAt: null }, { nextRetryAt: { $lte: now } }],
  }).populate('leadId');

  const summary = {
    checked: dueItems.length,
    sent: 0,
    skippedOptOut: 0,
    skippedConverted: 0,
    retried: 0,
    failed: 0,
    notifications: [],
  };

  for (const item of dueItems) {
    const lead = item.leadId;
    if (!lead) {
      item.status = 'failed';
      item.errorReason = 'Associated lead not found';
      await item.save();
      summary.failed += 1;
      continue;
    }

    // Double-check opt-out & consent immediately before execution
    if (lead.consent?.optedOut || lead.status === 'opted_out' || !lead.consent?.marketingAllowed) {
      item.status = 'skipped_opt_out';
      item.errorReason = 'Skipped automatically: customer opted out of communications';
      item.executedAt = new Date();
      await item.save();
      summary.skippedOptOut += 1;
      continue;
    }

    // Double-check conversion status
    if (lead.status === 'converted') {
      item.status = 'skipped_converted';
      item.errorReason = 'Skipped automatically: customer already converted';
      item.executedAt = new Date();
      await item.save();
      summary.skippedConverted += 1;
      continue;
    }

    try {
      item.status = 'processing';
      item.lastAttemptAt = new Date();
      await item.save();

      if (simulateTransientFailure) {
        throw new Error('Simulated notification dispatch timeout');
      }

      const productLabel = lead.interestedProductName || 'SkillBridge Academy courses';
      item.notificationTitle = `Simulated ${item.channel.toUpperCase()} Follow-up for ${lead.name}`;
      item.notificationBody = `Hi ${lead.name}, following up regarding ${productLabel}. Reason: ${item.reason}. ${
        item.context ? `Context retained: ${item.context}` : ''
      }`;
      item.status = 'sent';
      item.executedAt = new Date();
      item.errorReason = '';
      await item.save();

      summary.sent += 1;
      summary.notifications.push({
        followUpId: item._id,
        leadName: lead.name,
        channel: item.channel,
        title: item.notificationTitle,
        body: item.notificationBody,
      });
    } catch (err) {
      item.retryCount += 1;
      item.errorReason = err.message;
      if (item.retryCount <= item.maxRetries) {
        item.status = 'pending';
        // Backoff: 5 mins * retryCount
        item.nextRetryAt = new Date(Date.now() + item.retryCount * 5 * 60 * 1000);
        summary.retried += 1;
      } else {
        item.status = 'failed';
        summary.failed += 1;
      }
      await item.save();
    }
  }

  return summary;
}

async function updateFollowUpStatus(id, status) {
  const followUp = await FollowUp.findByIdAndUpdate(
    id,
    { status, executedAt: ['completed', 'cancelled', 'sent'].includes(status) ? new Date() : undefined },
    { new: true, runValidators: true }
  ).lean();
  if (!followUp) {
    const err = new Error('Follow-up not found');
    err.statusCode = 404;
    throw err;
  }
  return followUp;
}

async function retryFollowUp(id) {
  const item = await FollowUp.findById(id).populate('leadId');
  if (!item) {
    const err = new Error('Follow-up not found');
    err.statusCode = 404;
    throw err;
  }
  item.status = 'pending';
  item.scheduledFor = new Date();
  item.nextRetryAt = null;
  await item.save();
  return processDueFollowUps();
}

module.exports = {
  listFollowUps,
  scheduleFollowUp,
  processDueFollowUps,
  updateFollowUpStatus,
  retryFollowUp,
};
