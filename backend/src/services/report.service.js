const { GoogleGenerativeAI } = require('@google/generative-ai');
const Report = require('../models/Report');
const Lead = require('../models/Lead');
const FollowUp = require('../models/FollowUp');
const env = require('../config/env');
const { getAnalyticsOverview } = require('./analytics.service');

async function generateManagementReport({ type = 'on_demand', generatedBy = 'manual_request' } = {}) {
  const now = new Date();
  const periodStart = new Date(now.getTime() - 24 * 3600 * 1000);
  const overview = await getAnalyticsOverview();

  const [followUpStatsRaw, lostLeadsRaw, dispositionRaw] = await Promise.all([
    FollowUp.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }]),
    Lead.find({ status: 'lost' }).select('name lostReason interestedProductName objections').lean(),
    Lead.aggregate([{ $group: { _id: '$salesDisposition', count: { $sum: 1 } } }]),
  ]);

  const followupStats = {};
  for (const row of followUpStatsRaw) {
    followupStats[row._id] = row.count;
  }

  const salesDispositions = {};
  for (const row of dispositionRaw) {
    salesDispositions[row._id || 'pending_discovery'] = row.count;
  }

  const lostReasons = {};
  for (const l of lostLeadsRaw) {
    const reason = l.lostReason || l.objections?.[0]?.category || 'unspecified';
    lostReasons[reason] = (lostReasons[reason] || 0) + 1;
  }

  const measuredData = {
    salesPerformance: {
      totalLeads: overview.kpis.totalLeads,
      qualifiedLeads: overview.kpis.qualifiedLeads,
      hotLeads: overview.kpis.hotLeads,
      convertedLeads: overview.kpis.convertedLeads,
      conversionRatePercent: overview.kpis.conversionRate,
      totalRevenueInr: overview.kpis.totalRevenue,
      avgLeadScore: overview.kpis.avgLeadScore,
    },
    salesDispositions,
    conversionTrends: overview.charts.trends,
    productDemand: overview.charts.productDemand,
    objectionAnalysis: overview.charts.objectionDistribution,
    lostLeadsAnalysis: {
      lostCount: overview.kpis.lostLeads,
      optedOutCount: overview.kpis.optedOutLeads,
      reasonsBreakdown: lostReasons,
    },
    followupStats,
    aiSystemPerformance: overview.aiMetrics,
  };

  // Build AI interpretation (distinct from measuredData)
  let aiInterpretation = buildDeterministicInterpretation(measuredData);

  if (env.geminiApiKey && env.geminiApiKey !== 'your_google_gemini_api_key_here') {
    try {
      const genAI = new GoogleGenerativeAI(env.geminiApiKey);
      const model = genAI.getGenerativeModel({ model: env.geminiPrimaryModel });
      const prompt = `You are a Sales Operations Analyst for SkillBridge Academy.
Given ONLY the following measured MongoDB metrics JSON, produce a JSON object with keys:
- "whatHappened": 2-3 sentence executive summary citing exact numbers from the JSON.
- "whyItHappened": 2-3 sentence root-cause interpretation referencing top objections, product demand, and funnel drop-offs.
- "followUpRecommendations": array of 3 specific follow-up actions.
- "businessRecommendations": array of 3 actionable business recommendations.

Do NOT invent any numbers not present in the JSON. Return valid JSON only.

MEASURED DATA:
${JSON.stringify(measuredData)}`;
      const res = await model.generateContent(prompt);
      const text = res.response.text().replace(/```json|```/g, '').trim();
      const parsed = JSON.parse(text);
      aiInterpretation = {
        whatHappened: parsed.whatHappened || aiInterpretation.whatHappened,
        whyItHappened: parsed.whyItHappened || aiInterpretation.whyItHappened,
        followUpRecommendations: Array.isArray(parsed.followUpRecommendations)
          ? parsed.followUpRecommendations
          : aiInterpretation.followUpRecommendations,
        businessRecommendations: Array.isArray(parsed.businessRecommendations)
          ? parsed.businessRecommendations
          : aiInterpretation.businessRecommendations,
        modelUsed: env.geminiPrimaryModel,
        isAiGenerated: true,
      };
    } catch (err) {
      console.warn(`[Report] Gemini synthesis skipped, using analytical fallback: ${err.message}`);
    }
  }

  const report = await Report.create({
    title: `${type === 'daily_management' ? 'Daily Management Report' : 'On-Demand Sales & AI Report'} — ${now
      .toISOString()
      .slice(0, 10)}`,
    type,
    periodStart,
    periodEnd: now,
    measuredData,
    aiInterpretation,
    generatedBy,
  });

  return report.toObject();
}

function buildDeterministicInterpretation(m) {
  const sp = m.salesPerformance;
  const topProd = [...(m.productDemand || [])].sort((a, b) => b.interestedLeads - a.interestedLeads)[0];
  const topObj = m.objectionAnalysis?.[0];

  const whatHappened = `SkillBridge Academy currently tracks ${sp.totalLeads} total leads with ${sp.qualifiedLeads} qualified (${sp.hotLeads} hot), achieving ${sp.convertedLeads} verified conversions (${sp.conversionRatePercent}% conversion rate) and ₹${sp.totalRevenueInr.toLocaleString(
    'en-IN'
  )} in verified revenue. Average lead score stands at ${sp.avgLeadScore}/100.`;

  const whyItHappened = `${
    topProd
      ? `Demand is led by ${topProd.product} (${topProd.interestedLeads} interested leads, ₹${topProd.revenue.toLocaleString('en-IN')} revenue). `
      : ''
  }${
    topObj
      ? `The primary friction point is "${topObj.category}" (${topObj.count} recorded objections), impacting mid-funnel progression.`
      : 'Objection volume remains low across active conversations.'
  }`;

  const followUpRecommendations = [
    `Prioritize ${sp.hotLeads} hot leads with pending follow-ups using personalized curriculum breakdowns and 3-month no-cost EMI options.`,
    `Ensure all ${m.lostLeadsAnalysis.optedOutCount} opted-out contacts remain strictly suppressed from automated cron outreach.`,
    `Schedule advisor callbacks within 24 hours for leads raising "${topObj ? topObj.category : 'pricing'}" objections.`,
  ];

  const businessRecommendations = [
    'Highlight 3-month no-cost EMI and 7-day refund policy early when budget concerns surface.',
    'Equip human advisors with competitor comparison briefs for escalated discount/competitor threads.',
    `Monitor AI tool execution rate (${m.aiSystemPerformance.toolSuccessRate}%) and fallback turns (${m.aiSystemPerformance.fallbackTurns}) to keep response latency under 3 seconds.`,
  ];

  return {
    whatHappened,
    whyItHappened,
    followUpRecommendations,
    businessRecommendations,
    modelUsed: 'deterministic-analytical-engine',
    isAiGenerated: false,
  };
}

async function listReports() {
  return Report.find().sort({ createdAt: -1 }).limit(50).lean();
}

async function getReportById(id) {
  const report = await Report.findById(id).lean();
  if (!report) {
    const err = new Error('Report not found');
    err.statusCode = 404;
    throw err;
  }
  return report;
}

function formatReportAsMarkdown(report) {
  const m = report.measuredData || {};
  const sp = m.salesPerformance || {};
  const ai = report.aiInterpretation || {};

  return `# ${report.title}
Generated: ${new Date(report.createdAt).toISOString()} (${report.generatedBy})

---

## 1. MEASURED DATA (Verified MongoDB Aggregations)

### Sales Performance
- **Total Leads:** ${sp.totalLeads ?? 0}
- **Qualified Leads:** ${sp.qualifiedLeads ?? 0}
- **Hot Leads:** ${sp.hotLeads ?? 0}
- **Converted Leads:** ${sp.convertedLeads ?? 0}
- **Conversion Rate:** ${sp.conversionRatePercent ?? 0}%
- **Total Revenue:** ₹${(sp.totalRevenueInr ?? 0).toLocaleString('en-IN')}
- **Average Lead Score:** ${sp.avgLeadScore ?? 0}/100

### Sales Dispositions
${Object.entries(m.salesDispositions || {})
  .map(([disp, count]) => `- **${disp.replace(/_/g, ' ')}**: ${count}`)
  .join('\n') || '- None recorded'}

### Product Demand
${(m.productDemand || [])
  .map((p) => `- **${p.product}**: ${p.interestedLeads} interested | ${p.conversions} converted | ₹${p.revenue.toLocaleString('en-IN')}`)
  .join('\n')}

### Top Objections
${(m.objectionAnalysis || []).map((o) => `- **${o.category}**: ${o.count}`).join('\n') || '- None recorded'}

### AI System Performance
- **Total Assistant Turns:** ${m.aiSystemPerformance?.totalAssistantTurns ?? 0}
- **Tool Execution Success Rate:** ${m.aiSystemPerformance?.toolSuccessRate ?? 100}%
- **Avg Latency:** ${m.aiSystemPerformance?.avgLatencyMs ?? 0} ms (P95: ${m.aiSystemPerformance?.p95LatencyMs ?? 0} ms)
- **Estimated AI Cost:** $${m.aiSystemPerformance?.totalAiCostUsd ?? 0}

---

## 2. INTERPRETATION & RECOMMENDATIONS (${ai.isAiGenerated ? `AI: ${ai.modelUsed}` : `Analytical Engine: ${ai.modelUsed}`})

### What Happened
${ai.whatHappened || ''}

### Why It Happened
${ai.whyItHappened || ''}

### Follow-Up Recommendations
${(ai.followUpRecommendations || []).map((r) => `- ${r}`).join('\n')}

### Business Next Steps
${(ai.businessRecommendations || []).map((r) => `- ${r}`).join('\n')}
`;
}

module.exports = {
  generateManagementReport,
  listReports,
  getReportById,
  formatReportAsMarkdown,
};
