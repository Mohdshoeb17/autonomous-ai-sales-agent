const Lead = require('../models/Lead');
const Sale = require('../models/Sale');
const FollowUp = require('../models/FollowUp');
const Escalation = require('../models/Escalation');
const ToolExecutionLog = require('../models/ToolExecutionLog');
const Conversation = require('../models/Conversation');
const Product = require('../models/Product');

async function getAnalyticsOverview() {
  const [
    totalLeads,
    newLeads,
    qualifiedLeads,
    hotLeads,
    convertedLeads,
    lostLeads,
    optedOutLeads,
    pendingFollowUps,
    openEscalations,
    leads,
    sales,
    toolLogs,
    conversations,
    products,
  ] = await Promise.all([
    Lead.countDocuments(),
    Lead.countDocuments({ status: 'new' }),
    Lead.countDocuments({ status: { $in: ['qualified', 'negotiating', 'escalated', 'converted'] } }),
    Lead.countDocuments({ temperature: 'hot' }),
    Lead.countDocuments({ status: 'converted' }),
    Lead.countDocuments({ status: 'lost' }),
    Lead.countDocuments({ $or: [{ status: 'opted_out' }, { 'consent.optedOut': true }] }),
    FollowUp.countDocuments({ status: 'pending' }),
    Escalation.countDocuments({ status: { $in: ['open', 'accepted'] } }),
    Lead.find().select('score temperature status source interestedProductName objections createdAt').lean(),
    Sale.find().sort({ convertedAt: 1 }).lean(),
    ToolExecutionLog.find().select('toolName status latencyMs').lean(),
    Conversation.find().select('messages').lean(),
    Product.find({ isActive: true }).select('name price').lean(),
  ]);

  const totalRevenue = sales.reduce((sum, s) => sum + (s.finalAmount || 0), 0);
  const avgLeadScore = leads.length
    ? Number((leads.reduce((s, l) => s + (l.score || 0), 0) / leads.length).toFixed(1))
    : 0;
  const conversionRate = totalLeads > 0 ? Number(((convertedLeads / totalLeads) * 100).toFixed(1)) : 0;

  // Sales Funnel
  const funnel = [
    { stage: 'Total Leads', count: totalLeads },
    { stage: 'Engaged / Contacted', count: leads.filter((l) => l.status !== 'new').length },
    { stage: 'Qualified (Warm/Hot)', count: qualifiedLeads },
    { stage: 'Hot Leads', count: hotLeads },
    { stage: 'Converted', count: convertedLeads },
  ];

  // Lead Sources
  const sourceCounts = {};
  for (const l of leads) {
    const src = l.source || 'web_chat';
    sourceCounts[src] = (sourceCounts[src] || 0) + 1;
  }
  const leadSources = Object.entries(sourceCounts).map(([source, count]) => ({
    source: source.replace(/_/g, ' '),
    count,
  }));

  // Product Demand (interested leads + sales revenue per product)
  const productMap = {};
  for (const p of products) {
    productMap[p.name] = { product: p.name, interestedLeads: 0, conversions: 0, revenue: 0 };
  }
  for (const l of leads) {
    if (l.interestedProductName) {
      if (!productMap[l.interestedProductName]) {
        productMap[l.interestedProductName] = {
          product: l.interestedProductName,
          interestedLeads: 0,
          conversions: 0,
          revenue: 0,
        };
      }
      productMap[l.interestedProductName].interestedLeads += 1;
    }
  }
  for (const s of sales) {
    if (!productMap[s.productName]) {
      productMap[s.productName] = { product: s.productName, interestedLeads: 0, conversions: 0, revenue: 0 };
    }
    productMap[s.productName].conversions += 1;
    productMap[s.productName].revenue += s.finalAmount || 0;
  }
  const productDemand = Object.values(productMap);

  // Objection Distribution
  const objCounts = {};
  for (const l of leads) {
    for (const o of l.objections || []) {
      const cat = o.category || 'other';
      objCounts[cat] = (objCounts[cat] || 0) + 1;
    }
  }
  const objectionDistribution = Object.entries(objCounts)
    .map(([category, count]) => ({
      category: category.replace(/_/g, ' '),
      rawCategory: category,
      count,
    }))
    .sort((a, b) => b.count - a.count);

  // Conversion & Revenue Trends grouped by date
  const trendMap = {};
  for (const l of leads) {
    const day = new Date(l.createdAt).toISOString().slice(0, 10);
    if (!trendMap[day]) trendMap[day] = { date: day, leads: 0, conversions: 0, revenue: 0 };
    trendMap[day].leads += 1;
  }
  for (const s of sales) {
    const day = new Date(s.convertedAt || s.createdAt).toISOString().slice(0, 10);
    if (!trendMap[day]) trendMap[day] = { date: day, leads: 0, conversions: 0, revenue: 0 };
    trendMap[day].conversions += 1;
    trendMap[day].revenue += s.finalAmount || 0;
  }
  const trends = Object.values(trendMap).sort((a, b) => a.date.localeCompare(b.date));

  // AI System Performance & Cost
  const assistantMsgs = conversations.flatMap((c) => (c.messages || []).filter((m) => m.role === 'assistant'));
  const latencies = assistantMsgs.map((m) => m.latencyMs || 0).filter((v) => v > 0).sort((a, b) => a - b);
  const avgLatencyMs = latencies.length
    ? Math.round(latencies.reduce((s, v) => s + v, 0) / latencies.length)
    : 0;
  const p95LatencyMs = latencies.length
    ? latencies[Math.min(latencies.length - 1, Math.floor(latencies.length * 0.95))]
    : 0;
  const totalAiCostUsd = Number(
    assistantMsgs.reduce((s, m) => s + (m.estimatedCostUsd || 0), 0).toFixed(6)
  );
  const totalTokens = assistantMsgs.reduce((s, m) => s + (m.tokensUsed?.totalTokens || 0), 0);
  const successfulTools = toolLogs.filter((t) => t.status === 'success').length;
  const toolSuccessRate = toolLogs.length
    ? Number(((successfulTools / toolLogs.length) * 100).toFixed(1))
    : 100;

  return {
    kpis: {
      totalLeads,
      newLeads,
      qualifiedLeads,
      hotLeads,
      convertedLeads,
      lostLeads,
      optedOutLeads,
      conversionRate,
      pendingFollowUps,
      openEscalations,
      totalRevenue,
      avgLeadScore,
    },
    charts: {
      funnel,
      trends,
      leadSources,
      productDemand,
      objectionDistribution,
    },
    aiMetrics: {
      totalAssistantTurns: assistantMsgs.length,
      totalToolCalls: toolLogs.length,
      toolSuccessRate,
      avgLatencyMs,
      p95LatencyMs,
      totalTokens,
      totalAiCostUsd,
      fallbackTurns: assistantMsgs.filter((m) => m.fallbackUsed).length,
    },
  };
}

module.exports = { getAnalyticsOverview };
