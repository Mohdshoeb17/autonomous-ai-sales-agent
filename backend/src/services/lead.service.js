const Lead = require('../models/Lead');
const FollowUp = require('../models/FollowUp');
const Conversation = require('../models/Conversation');
const { evaluateLeadQualification } = require('./qualification.service');

async function listLeads({ search, temperature, status, productId, optedOut, page = 1, limit = 50 } = {}) {
  const filter = {};
  if (temperature) filter.temperature = temperature;
  if (status) filter.status = status;
  if (productId) filter.interestedProductId = productId;
  if (optedOut === 'true' || optedOut === true) filter['consent.optedOut'] = true;
  if (optedOut === 'false' || optedOut === false) filter['consent.optedOut'] = false;

  if (search) {
    const regex = new RegExp(search.trim(), 'i');
    filter.$or = [{ name: regex }, { email: regex }, { careerGoal: regex }, { interestedProductName: regex }];
  }

  const skip = (Math.max(1, Number(page)) - 1) * Number(limit);
  const [leads, total] = await Promise.all([
    Lead.find(filter)
      .populate('interestedProductId', 'name price category')
      .sort({ updatedAt: -1 })
      .skip(skip)
      .limit(Number(limit))
      .lean(),
    Lead.countDocuments(filter),
  ]);

  return { leads, total, page: Number(page), limit: Number(limit) };
}

async function getLeadById(id) {
  const lead = await Lead.findById(id)
    .populate('interestedProductId', 'name price duration category')
    .populate('recommendedProductIds', 'name price')
    .populate('convertedProductId', 'name price')
    .lean();
  if (!lead) {
    const err = new Error('Lead not found');
    err.statusCode = 404;
    throw err;
  }

  const [conversations, followUps] = await Promise.all([
    Conversation.find({ leadId: lead._id }).sort({ updatedAt: -1 }).lean(),
    FollowUp.find({ leadId: lead._id }).sort({ scheduledFor: -1 }).lean(),
  ]);

  return { lead, conversations, followUps };
}

async function createLead(data) {
  const existing = await Lead.findOne({ email: data.email.toLowerCase() });
  if (existing) {
    const err = new Error('A lead with this email already exists');
    err.statusCode = 409;
    throw err;
  }
  const lead = await Lead.create({ ...data, isSynthetic: true });
  await evaluateLeadQualification(lead._id);
  return Lead.findById(lead._id).lean();
}

async function updateLead(id, updates) {
  const lead = await Lead.findById(id);
  if (!lead) {
    const err = new Error('Lead not found');
    err.statusCode = 404;
    throw err;
  }

  const allowedFields = [
    'name',
    'phone',
    'source',
    'persona',
    'interestedProductId',
    'interestedProductName',
    'budget',
    'careerGoal',
    'skills',
    'purchaseTimeline',
    'status',
    'lostReason',
    'purchaseIntent',
    'aiSummary',
    'nextFollowUpAt',
  ];

  for (const field of allowedFields) {
    if (updates[field] !== undefined) {
      lead[field] = updates[field];
    }
  }

  if (updates.consent) {
    lead.consent = { ...lead.consent.toObject(), ...updates.consent };
  }

  await lead.save();

  if (lead.consent?.optedOut || lead.status === 'opted_out') {
    await cancelFollowUpsForLead(lead._id, 'skipped_opt_out', 'Lead opted out of further communications');
  }

  await evaluateLeadQualification(lead._id);
  return Lead.findById(lead._id).populate('interestedProductId', 'name price').lean();
}

async function addLeadNote(leadId, content, authorName = 'Sales Rep', authorId = null) {
  const lead = await Lead.findById(leadId);
  if (!lead) {
    const err = new Error('Lead not found');
    err.statusCode = 404;
    throw err;
  }
  lead.internalNotes.push({ content, authorName, authorId });
  await lead.save();
  return lead.toObject();
}

async function optOutLead(leadId, reason = 'Customer requested no further communication') {
  const lead = await Lead.findById(leadId);
  if (!lead) {
    const err = new Error('Lead not found');
    err.statusCode = 404;
    throw err;
  }
  lead.consent.marketingAllowed = false;
  lead.consent.optedOut = true;
  lead.consent.optedOutAt = new Date();
  lead.consent.optOutReason = reason;
  lead.status = 'opted_out';
  lead.nextFollowUpAt = null;
  await lead.save();

  const cancelledCount = await cancelFollowUpsForLead(lead._id, 'skipped_opt_out', reason);
  await evaluateLeadQualification(lead._id);

  return {
    lead: await Lead.findById(lead._id).lean(),
    cancelledFollowUps: cancelledCount,
  };
}

async function cancelFollowUpsForLead(leadId, newStatus = 'cancelled', reason = 'Cancelled') {
  const result = await FollowUp.updateMany(
    { leadId, status: { $in: ['pending', 'processing'] } },
    { $set: { status: newStatus, errorReason: reason } }
  );
  return result.modifiedCount || 0;
}

async function exportLeadsCsv(filters = {}) {
  const { leads } = await listLeads({ ...filters, limit: 1000 });
  const headers = [
    'Name',
    'Email',
    'Phone',
    'Status',
    'Temperature',
    'Score',
    'Interested Product',
    'Budget (INR)',
    'Career Goal',
    'Purchase Intent',
    'Opted Out',
    'Last Interaction',
  ];
  const escape = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const rows = leads.map((l) =>
    [
      l.name,
      l.email,
      l.phone,
      l.status,
      l.temperature,
      l.score,
      l.interestedProductName || l.interestedProductId?.name || '',
      l.budget ?? '',
      l.careerGoal,
      l.purchaseIntent,
      l.consent?.optedOut ? 'Yes' : 'No',
      l.lastInteractionAt ? new Date(l.lastInteractionAt).toISOString() : '',
    ]
      .map(escape)
      .join(',')
  );
  return [headers.join(','), ...rows].join('\n');
}

module.exports = {
  listLeads,
  getLeadById,
  createLead,
  updateLead,
  addLeadNote,
  optOutLead,
  cancelFollowUpsForLead,
  exportLeadsCsv,
};
