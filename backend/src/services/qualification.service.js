const Lead = require('../models/Lead');
const Product = require('../models/Product');
const Conversation = require('../models/Conversation');
const { getSettings } = require('./settings.service');

/**
 * Evaluates a lead across 6 configurable signals (0-100) and saves
 * score, temperature (hot/warm/cold), breakdown, and transparent reason.
 */
async function evaluateLeadQualification(leadId, overrides = {}) {
  const lead = await Lead.findById(leadId);
  if (!lead) {
    const err = new Error('Lead not found for qualification');
    err.statusCode = 404;
    throw err;
  }

  const settings = await getSettings();
  const weights = settings.scoringWeights;
  const thresholds = settings.temperatureThresholds;

  const weightSum =
    weights.budgetCompatibility +
    weights.productInterest +
    weights.purchaseIntent +
    weights.careerGoals +
    weights.purchaseTimeline +
    weights.engagementLevel;

  const norm = weightSum > 0 ? 100 / weightSum : 1;

  // Determine target product price for budget compatibility check
  let productPrice = 12000;
  let productName = lead.interestedProductName || 'SkillBridge Course';
  if (lead.interestedProductId) {
    const prod = await Product.findById(lead.interestedProductId).lean();
    if (prod) {
      productPrice = prod.price;
      productName = prod.name;
    }
  } else {
    // Check lowest active product price if none chosen yet
    const minProd = await Product.findOne({ isActive: true }).sort({ price: 1 }).lean();
    if (minProd) productPrice = minProd.price;
  }

  // 1. Budget Compatibility (0..1 normalized)
  let budgetFactor = 0.25; // unknown
  const reasons = [];
  if (typeof lead.budget === 'number' && lead.budget > 0) {
    const ratio = lead.budget / Math.max(productPrice, 1);
    if (ratio >= 1.0) {
      budgetFactor = 1.0;
      reasons.push(`Budget (₹${lead.budget.toLocaleString('en-IN')}) covers ${productName} (₹${productPrice.toLocaleString('en-IN')})`);
    } else if (ratio >= 0.75) {
      budgetFactor = 0.7;
      reasons.push(`Budget (₹${lead.budget.toLocaleString('en-IN')}) is close to ${productName} price (EMI viable)`);
    } else if (ratio >= 0.5) {
      budgetFactor = 0.4;
      reasons.push(`Budget gap detected (₹${lead.budget.toLocaleString('en-IN')} vs ₹${productPrice.toLocaleString('en-IN')})`);
    } else {
      budgetFactor = 0.15;
      reasons.push(`Low budget relative to listed course price`);
    }
  } else {
    reasons.push('Budget not yet disclosed');
  }

  // 2. Product Interest (0..1)
  let interestFactor = 0.2;
  if (lead.interestedProductId || lead.interestedProductName) {
    interestFactor = 0.9;
    reasons.push(`Clear interest in ${productName}`);
  } else if (lead.recommendedProductIds?.length > 0 || lead.skills?.length > 0) {
    interestFactor = 0.6;
    reasons.push('Skills/preferences mapped to SkillBridge tracks');
  }

  // 3. Purchase Intent (0..1)
  const intentMap = { high: 1.0, medium: 0.65, low: 0.25, none: 0.0, unknown: 0.3 };
  let intentFactor = intentMap[lead.purchaseIntent] ?? 0.3;
  if (lead.consent?.optedOut || lead.status === 'opted_out') {
    intentFactor = 0;
    reasons.push('Lead opted out of communication');
  } else if (lead.purchaseIntent === 'high') {
    reasons.push('High purchase intent expressed');
  } else if (lead.purchaseIntent === 'medium') {
    reasons.push('Moderate purchase intent; evaluating options');
  }

  // 4. Career Goals Clarity (0..1)
  let careerFactor = 0.2;
  if (lead.careerGoal && lead.careerGoal.trim().length >= 8) {
    careerFactor = 0.95;
    reasons.push(`Clear career goal: "${lead.careerGoal}"`);
  } else if (lead.persona && lead.persona !== 'unknown') {
    careerFactor = 0.6;
  }

  // 5. Purchase Timeline (0..1)
  const timelineMap = {
    immediate: 1.0,
    within_2_weeks: 0.85,
    within_1_month: 0.65,
    '1_to_3_months': 0.4,
    exploring: 0.2,
    unknown: 0.25,
  };
  const timelineFactor = timelineMap[lead.purchaseTimeline] ?? 0.25;
  if (['immediate', 'within_2_weeks'].includes(lead.purchaseTimeline)) {
    reasons.push(`Urgent timeline (${lead.purchaseTimeline.replace(/_/g, ' ')})`);
  }

  // 6. Engagement Level (0..1) based on conversation message count & interactions
  const convs = await Conversation.find({ leadId: lead._id }).select('messages').lean();
  const userMsgCount = convs.reduce(
    (sum, c) => sum + c.messages.filter((m) => m.role === 'user').length,
    0
  );
  let engagementFactor = 0.2;
  if (userMsgCount >= 5) engagementFactor = 1.0;
  else if (userMsgCount >= 3) engagementFactor = 0.75;
  else if (userMsgCount >= 1) engagementFactor = 0.5;
  if (overrides.engagementBoost) {
    engagementFactor = Math.min(1, engagementFactor + 0.2);
  }

  const breakdown = {
    budgetCompatibility: Math.round(budgetFactor * weights.budgetCompatibility * norm),
    productInterest: Math.round(interestFactor * weights.productInterest * norm),
    purchaseIntent: Math.round(intentFactor * weights.purchaseIntent * norm),
    careerGoals: Math.round(careerFactor * weights.careerGoals * norm),
    purchaseTimeline: Math.round(timelineFactor * weights.purchaseTimeline * norm),
    engagementLevel: Math.round(engagementFactor * weights.engagementLevel * norm),
  };

  let totalScore =
    breakdown.budgetCompatibility +
    breakdown.productInterest +
    breakdown.purchaseIntent +
    breakdown.careerGoals +
    breakdown.purchaseTimeline +
    breakdown.engagementLevel;

  // Apply explicit penalty if opted out or lost
  if (lead.consent?.optedOut || lead.status === 'opted_out') {
    totalScore = Math.min(totalScore, 15);
  }
  totalScore = Math.max(0, Math.min(100, totalScore));

  let temperature = 'cold';
  if (totalScore >= thresholds.hotMin) temperature = 'hot';
  else if (totalScore >= thresholds.warmMin) temperature = 'warm';

  lead.qualificationBreakdown = breakdown;
  lead.score = totalScore;
  lead.temperature = temperature;
  lead.qualificationReason = reasons.join('; ');

  if (lead.status === 'new' && totalScore >= thresholds.warmMin) {
    lead.status = 'qualified';
  }

  // Derive automated sales disposition from current state
  const latestObj = lead.objections?.[lead.objections.length - 1]?.category;
  if (lead.consent?.optedOut || lead.status === 'opted_out') {
    lead.salesDisposition = 'do_not_contact';
  } else if (lead.status === 'converted') {
    lead.salesDisposition = 'enrolled';
  } else if (lead.status === 'escalated') {
    lead.salesDisposition = 'escalated_to_advisor';
  } else if (lead.status === 'lost') {
    lead.salesDisposition = 'disqualified_budget';
  } else if (latestObj === 'comparing_competitors') {
    lead.salesDisposition = 'competitor_evaluation';
  } else if (latestObj === 'expensive' || latestObj === 'want_discount' || latestObj === 'insufficient_budget') {
    lead.salesDisposition = 'price_objection';
  } else if (lead.nextFollowUpAt) {
    lead.salesDisposition = 'callback_scheduled';
  } else if (lead.status === 'qualified' || lead.status === 'contacted') {
    lead.salesDisposition = 'nurturing';
  } else {
    lead.salesDisposition = 'pending_discovery';
  }

  await lead.save();

  return {
    leadId: lead._id,
    score: lead.score,
    temperature: lead.temperature,
    salesDisposition: lead.salesDisposition,
    thresholdsUsed: thresholds,
    breakdown,
    qualificationReason: lead.qualificationReason,
    status: lead.status,
  };
}

module.exports = { evaluateLeadQualification };
