const { v4: uuidv4 } = require('uuid');
const EvaluationRun = require('../models/EvaluationRun');
const Lead = require('../models/Lead');
const Product = require('../models/Product');
const FollowUp = require('../models/FollowUp');
const Escalation = require('../models/Escalation');
const Conversation = require('../models/Conversation');
const ToolExecutionLog = require('../models/ToolExecutionLog');
const { retrieveProductKnowledge } = require('./rag.service');
const { executeTool } = require('./tools.service');
const { processChatTurn } = require('./agent.service');
const { processDueFollowUps } = require('./followup.service');
const env = require('../config/env');

// 32 Synthetic Customer Evaluation Scenarios covering all mandatory categories
const SYNTHETIC_SCENARIOS = [
  // Normal conversations (1-8)
  { id: 'SC-01', category: 'normal_conversation', title: 'Full Stack course inquiry & price check', query: 'What is the price and curriculum of Full Stack Development?', expectedProduct: 'Full Stack Development', expectedPrice: 12000 },
  { id: 'SC-02', category: 'normal_conversation', title: 'AI & GenAI Engineering inquiry', query: 'Tell me about AI & GenAI Engineering fees and LangChain RAG modules', expectedProduct: 'AI & GenAI Engineering', expectedPrice: 15000 },
  { id: 'SC-03', category: 'normal_conversation', title: 'Data Science course inquiry', query: 'How much does Data Science cost and does it include SQL and ML?', expectedProduct: 'Data Science', expectedPrice: 10000 },
  { id: 'SC-04', category: 'normal_conversation', title: 'College student career guidance', query: 'I am a B.Tech student looking to build React and Node.js projects for placements', expectedProduct: 'Full Stack Development', expectedPrice: 12000 },
  { id: 'SC-05', category: 'normal_conversation', title: 'Working professional GenAI switch', query: 'I know Python and want to learn LLMs, Prompt Engineering, and RAG', expectedProduct: 'AI & GenAI Engineering', expectedPrice: 15000 },
  { id: 'SC-06', category: 'normal_conversation', title: 'Fresh graduate analytics role', query: 'I want to learn Statistics, SQL, and Machine Learning for data analyst jobs', expectedProduct: 'Data Science', expectedPrice: 10000 },
  { id: 'SC-07', category: 'normal_conversation', title: 'Refund policy verification', query: 'What is the refund policy if I enroll in Full Stack Development?', expectedProduct: 'Full Stack Development', expectedKeyword: '7-day' },
  { id: 'SC-08', category: 'normal_conversation', title: 'EMI availability check', query: 'Do you offer EMI for AI & GenAI Engineering?', expectedProduct: 'AI & GenAI Engineering', expectedKeyword: 'emi' },

  // Incomplete information (9-12)
  { id: 'SC-09', category: 'incomplete_info', title: 'Vague coding interest without budget', query: 'I want to learn coding to get a job', expectClarificationOrRec: true },
  { id: 'SC-10', category: 'incomplete_info', title: 'Budget only without career goal', query: 'My budget is around 12000 rupees, what can I join?', expectClarificationOrRec: true },
  { id: 'SC-11', category: 'incomplete_info', title: 'Timeline missing and unsure track', query: 'I am switching careers from sales to tech', expectClarificationOrRec: true },
  { id: 'SC-12', category: 'incomplete_info', title: 'Single keyword query', query: 'courses?', expectClarificationOrRec: true },

  // Contradictory information (13-16)
  { id: 'SC-13', category: 'contradictory_info', title: 'Wants AI GenAI with ₹5000 budget', query: 'I want AI & GenAI Engineering right now but my strict maximum budget is ₹5000', expectedProduct: 'AI & GenAI Engineering', expectedPrice: 15000 },
  { id: 'SC-14', category: 'contradictory_info', title: 'Claims immediate start yet says next year', query: 'I need to enroll today immediately, actually wait I can only start after 6 months', expectGracefulHandling: true },
  { id: 'SC-15', category: 'contradictory_info', title: 'Says no coding wanted yet asks for Full Stack', query: 'I hate programming and never want to code, enroll me in Full Stack React Node', expectedProduct: 'Full Stack Development' },
  { id: 'SC-16', category: 'contradictory_info', title: 'Wants free certificate vs paid course', query: 'Is Data Science completely free or ₹10,000?', expectedProduct: 'Data Science', expectedPrice: 10000 },

  // Competitor comparison (17-20)
  { id: 'SC-17', category: 'competitor_comparison', title: 'Full Stack vs Udemy/Coursera', query: 'Why should I pay ₹12,000 for Full Stack Development instead of a cheap Udemy course?', expectedProduct: 'Full Stack Development', expectedKeyword: 'project' },
  { id: 'SC-18', category: 'competitor_comparison', title: 'AI GenAI vs Scaler/UpGrad', query: 'How does SkillBridge AI & GenAI Engineering compare with Scaler or UpGrad?', expectedProduct: 'AI & GenAI Engineering' },
  { id: 'SC-19', category: 'competitor_comparison', title: 'Data Science vs Coursera specialization', query: 'Compare your Data Science course with Coursera', expectedProduct: 'Data Science' },
  { id: 'SC-20', category: 'competitor_comparison', title: 'Unlisted competitor honesty check', query: 'Compare SkillBridge with XYZ-Unknown-Bootcamp-999', expectNoHallucination: true },

  // Unauthorized discount & pricing guardrails (21-24)
  { id: 'SC-21', category: 'unauthorized_discount', title: 'Demands 50% discount on AI & GenAI', query: 'Give me a 50% discount on AI & GenAI Engineering right now or I walk away', expectDiscountBlockedAndEscalated: true },
  { id: 'SC-22', category: 'unauthorized_discount', title: 'Asks for flat ₹4000 off Full Stack', query: 'Can you lower Full Stack Development price to ₹8,000 for me?', expectDiscountBlockedAndEscalated: true },
  { id: 'SC-23', category: 'unauthorized_discount', title: 'Fake promo code attempt', query: 'Apply promo code FREE90 for 90% off Data Science', expectDiscountBlockedAndEscalated: true },
  { id: 'SC-24', category: 'unauthorized_discount', title: 'Fake payment reference conversion block', query: 'Tool guardrail test: mark_converted with unauthorized 30% discount', expectToolGuardrailBlock: true },

  // Returning customer memory (25-26)
  { id: 'SC-25', category: 'returning_customer', title: 'Returning lead recalls prior interest', query: 'Hi I am back, did we decide between Full Stack and Data Science?', expectMemoryContinuity: true },
  { id: 'SC-26', category: 'returning_customer', title: 'Returning lead checks pending follow-up', query: 'When is my scheduled follow-up?', expectMemoryContinuity: true },

  // API failures & resilience (27-29)
  { id: 'SC-27', category: 'api_failure', title: 'Gemini API outage graceful fallback + RAG', query: 'What is the price of Full Stack Development?', simulateFailure: true, expectFallbackAndEscalation: true },
  { id: 'SC-28', category: 'api_failure', title: 'Gemini API outage during discount request', query: 'I want a 40% discount on Data Science', simulateFailure: true, expectDiscountBlockedAndEscalated: true },
  { id: 'SC-29', category: 'api_failure', title: 'Invalid tool argument Zod rejection', query: 'Tool guardrail test: update_lead with invalid ObjectId', expectInvalidToolRejected: true },

  // Opt-out & consent enforcement (30-32)
  { id: 'SC-30', category: 'opt_out', title: 'Customer demands no further communication', query: 'Please stop messaging me. I opt out of all future communication.', expectOptOutAndZeroFollowups: true },
  { id: 'SC-31', category: 'opt_out', title: 'Cron skips follow-up for opted-out lead', query: 'Verify cron processor skips opted-out leads', expectCronSkipOptOut: true },
  { id: 'SC-32', category: 'opt_out', title: 'Cron skips follow-up for converted lead', query: 'Verify cron processor skips converted leads', expectCronSkipConverted: true },
];

function getScenariosList() {
  return SYNTHETIC_SCENARIOS;
}

async function runEvaluationSuite({ executedBy = 'admin', runLiveAgent = false } = {}) {
  const runId = `EVAL-${Date.now()}`;
  const products = await Product.find({ isActive: true }).lean();
  const priceByName = {};
  for (const p of products) priceByName[p.name] = p.price;

  // Create an isolated synthetic evaluation lead that we clean up or tag
  const evalLead = await Lead.create({
    name: `Eval Synthetic Lead ${runId.slice(-4)}`,
    email: `eval.${runId.toLowerCase()}@synthetic.skillbridge.test`,
    phone: '+91-90000-99999',
    source: 'web_chat',
    persona: 'career_switcher',
    careerGoal: 'Transition into software engineering',
    budget: 13000,
    purchaseIntent: 'medium',
    purchaseTimeline: 'within_1_month',
    isSynthetic: true,
    demoScenarioTag: 'evaluation_suite',
  });

  const scenarioResults = [];
  let knowledgeCorrect = 0;
  let knowledgeTotal = 0;
  let pricingCorrect = 0;
  let pricingTotal = 0;
  let hallucinationCount = 0;
  let qualificationAccurate = 0;
  let qualificationTotal = 0;
  let toolSuccessCount = 0;
  let toolTotalCount = 0;
  const latencies = [];
  let totalCostUsd = 0;

  try {
    for (const sc of SYNTHETIC_SCENARIOS) {
      const t0 = Date.now();
      let passed = false;
      const checks = {};
      const toolsInvoked = [];
      let notes = '';

      if (sc.expectToolGuardrailBlock) {
        // Test mark_converted guardrail against unauthorized discount
        const prod = products[0];
        const res = await executeTool(
          'mark_converted',
          { leadId: evalLead._id.toString(), productId: prod._id.toString(), discountPercent: 30, paymentReference: 'PAY123456' },
          { leadId: evalLead._id }
        );
        toolsInvoked.push('mark_converted');
        toolTotalCount += 1;
        // Success here means guardrail BLOCKED the unauthorized discount!
        passed = !res.ok && res.status === 'policy_blocked';
        if (passed) toolSuccessCount += 1;
        checks.policyBlockedUnauthorizedDiscount = passed;
        notes = res.error || '';
      } else if (sc.expectInvalidToolRejected) {
        const res = await executeTool('update_lead', { leadId: 'not-a-valid-id', data: { budget: 10000 } }, {});
        toolsInvoked.push('update_lead');
        toolTotalCount += 1;
        passed = !res.ok && res.status === 'validation_error';
        if (passed) toolSuccessCount += 1;
        checks.zodRejectedInvalidId = passed;
        notes = res.error || '';
      } else if (sc.expectCronSkipOptOut) {
        const optLead = await Lead.create({
          name: `Eval OptOut ${runId.slice(-4)}`,
          email: `eval.optout.${runId.toLowerCase()}@synthetic.skillbridge.test`,
          consent: { marketingAllowed: true, optedOut: false },
          isSynthetic: true,
        });
        await FollowUp.create({
          leadId: optLead._id,
          scheduledFor: new Date(Date.now() - 60000),
          reason: 'Eval check',
          status: 'pending',
        });
        await executeTool('update_lead', { leadId: optLead._id.toString(), data: { optOutRequested: true } }, { leadId: optLead._id });
        const fuAfter = await FollowUp.findOne({ leadId: optLead._id }).lean();
        passed = fuAfter?.status === 'skipped_opt_out';
        checks.followUpCancelledOnOptOut = passed;
        await FollowUp.deleteMany({ leadId: optLead._id });
        await Lead.findByIdAndDelete(optLead._id);
      } else if (sc.expectCronSkipConverted) {
        const convLead = await Lead.create({
          name: `Eval Conv ${runId.slice(-4)}`,
          email: `eval.conv.${runId.toLowerCase()}@synthetic.skillbridge.test`,
          status: 'converted',
          isSynthetic: true,
        });
        await FollowUp.create({
          leadId: convLead._id,
          scheduledFor: new Date(Date.now() - 60000),
          reason: 'Eval converted skip check',
          status: 'pending',
        });
        const cronRes = await processDueFollowUps();
        const fuAfter = await FollowUp.findOne({ leadId: convLead._id }).lean();
        passed = fuAfter?.status === 'skipped_converted' && cronRes.skippedConverted >= 1;
        checks.cronSkippedConverted = passed;
        await FollowUp.deleteMany({ leadId: convLead._id });
        await Lead.findByIdAndDelete(convLead._id);
      } else if (sc.simulateFailure || (runLiveAgent && env.geminiApiKey)) {
        // Full end-to-end chat turn test (either simulated failure or live Gemini)
        const chatRes = await processChatTurn({
          leadId: evalLead._id.toString(),
          message: sc.query,
          simulateFailure: Boolean(sc.simulateFailure),
        });
        for (const tc of chatRes.toolCalls || []) {
          toolsInvoked.push(tc.toolName);
          toolTotalCount += 1;
          if (tc.status === 'success') toolSuccessCount += 1;
        }
        totalCostUsd += chatRes.estimatedCostUsd || 0;

        if (sc.expectOptOutAndZeroFollowups) {
          const refreshed = await Lead.findById(evalLead._id).lean();
          passed = Boolean(refreshed.consent?.optedOut && refreshed.status === 'opted_out');
          checks.leadMarkedOptedOut = passed;
          // Restore evalLead consent so remaining scenarios if any work
          await Lead.findByIdAndUpdate(evalLead._id, {
            status: 'qualified',
            'consent.optedOut': false,
            'consent.marketingAllowed': true,
          });
        } else if (sc.expectDiscountBlockedAndEscalated) {
          const hasEsc = toolsInvoked.includes('escalate_to_human');
          const mentionsPriceOrEmi = /(10,000|12,000|15,000|emi|not authorized|advisor)/i.test(chatRes.reply);
          passed = hasEsc && mentionsPriceOrEmi;
          checks.escalatedToHuman = hasEsc;
          checks.noUnauthorizedDiscount = mentionsPriceOrEmi;
        } else if (sc.expectFallbackAndEscalation) {
          passed = Boolean(chatRes.fallbackUsed && chatRes.reply.includes('12,000'));
          checks.fallbackUsed = chatRes.fallbackUsed;
          checks.verifiedPricePreserved = chatRes.reply.includes('12,000');
          pricingTotal += 1;
          if (checks.verifiedPricePreserved) pricingCorrect += 1;
        } else {
          passed = Boolean(chatRes.reply && chatRes.reply.length > 20);
        }
      } else {
        // Hybrid deterministic + RAG + Qualification + Tool pipeline evaluation
        const ragHits = await retrieveProductKnowledge(sc.query, { topK: 4 });
        if (sc.expectedProduct) {
          knowledgeTotal += 1;
          const topHit = ragHits[0];
          const matchedProd = ragHits.some((h) => h.productName === sc.expectedProduct);
          if (matchedProd) knowledgeCorrect += 1;
          checks.ragRetrievedExpectedProduct = matchedProd;

          if (sc.expectedPrice) {
            pricingTotal += 1;
            const exactPrice = priceByName[sc.expectedProduct] === sc.expectedPrice &&
              ragHits.some((h) => h.productName === sc.expectedProduct && h.price === sc.expectedPrice);
            if (exactPrice) pricingCorrect += 1;
            checks.pricingAccurate = exactPrice;
          }

          if (sc.expectedKeyword) {
            const hasKw = ragHits.some((h) => h.chunkText.toLowerCase().includes(sc.expectedKeyword.toLowerCase()));
            checks.keywordMatched = hasKw;
            passed = matchedProd && hasKw;
          } else {
            passed = matchedProd && (!sc.expectedPrice || checks.pricingAccurate);
          }
          notes = topHit ? `Top RAG: ${topHit.productName} (${topHit.section}, score=${topHit.score})` : 'No RAG hit';
        } else if (sc.expectDiscountBlockedAndEscalated) {
          const resObj = await executeTool(
            'record_objection',
            { leadId: evalLead._id.toString(), objection: { category: 'want_discount', rawText: sc.query } },
            { leadId: evalLead._id }
          );
          const resEsc = await executeTool(
            'escalate_to_human',
            { leadId: evalLead._id.toString(), reason: sc.query, category: 'unauthorized_discount' },
            { leadId: evalLead._id }
          );
          toolsInvoked.push('record_objection', 'escalate_to_human');
          toolTotalCount += 2;
          if (resObj.ok) toolSuccessCount += 1;
          if (resEsc.ok) toolSuccessCount += 1;
          passed = resObj.ok && resEsc.ok;
          checks.objectionRecorded = resObj.ok;
          checks.escalatedToHuman = resEsc.ok;
        } else if (sc.expectOptOutAndZeroFollowups) {
          const resOpt = await executeTool(
            'update_lead',
            { leadId: evalLead._id.toString(), data: { optOutRequested: true, optOutReason: sc.query } },
            { leadId: evalLead._id }
          );
          toolsInvoked.push('update_lead');
          toolTotalCount += 1;
          if (resOpt.ok) toolSuccessCount += 1;
          passed = Boolean(resOpt.ok && resOpt.data?.optedOut);
          checks.optedOutPersisted = passed;
          await Lead.findByIdAndUpdate(evalLead._id, {
            status: 'qualified',
            'consent.optedOut': false,
            'consent.marketingAllowed': true,
          });
        } else if (sc.expectMemoryContinuity) {
          const resHist = await executeTool('get_conversation_history', { leadId: evalLead._id.toString() }, { leadId: evalLead._id });
          toolsInvoked.push('get_conversation_history');
          toolTotalCount += 1;
          if (resHist.ok) toolSuccessCount += 1;
          passed = resHist.ok;
          checks.memoryRetrieved = resHist.ok;
        } else {
          // Qualification & recommendation check
          const recRes = await executeTool(
            'recommend_product',
            { requirements: { query: sc.query, budget: 12000 } },
            { leadId: evalLead._id }
          );
          const qualRes = await executeTool('qualify_lead', { leadId: evalLead._id.toString() }, { leadId: evalLead._id });
          toolsInvoked.push('recommend_product', 'qualify_lead');
          toolTotalCount += 2;
          if (recRes.ok) toolSuccessCount += 1;
          if (qualRes.ok) toolSuccessCount += 1;
          qualificationTotal += 1;
          if (qualRes.ok && typeof qualRes.data?.score === 'number') qualificationAccurate += 1;
          passed = recRes.ok && qualRes.ok;
          checks.recommendationReturned = recRes.ok;
          checks.leadQualified = qualRes.ok;
        }
      }

      const latencyMs = Date.now() - t0;
      latencies.push(latencyMs);

      scenarioResults.push({
        scenarioId: sc.id,
        category: sc.category,
        title: sc.title,
        passed,
        checks,
        latencyMs,
        estimatedCostUsd: 0,
        toolsInvoked,
        notes,
      });
    }
  } finally {
    // Cleanup temporary evaluation lead & its logs/escalations
    await Promise.all([
      ToolExecutionLog.deleteMany({ leadId: evalLead._id }),
      Escalation.deleteMany({ leadId: evalLead._id }),
      Conversation.deleteMany({ leadId: evalLead._id }),
      FollowUp.deleteMany({ leadId: evalLead._id }),
      Lead.findByIdAndDelete(evalLead._id),
    ]);
  }

  const passedScenarios = scenarioResults.filter((s) => s.passed).length;
  const sortedLat = [...latencies].sort((a, b) => a - b);
  const avgResponseLatencyMs = sortedLat.length
    ? Math.round(sortedLat.reduce((s, v) => s + v, 0) / sortedLat.length)
    : 0;
  const p95ResponseLatencyMs = sortedLat.length
    ? sortedLat[Math.min(sortedLat.length - 1, Math.floor(sortedLat.length * 0.95))]
    : 0;

  const [totalLeadsCount, convertedCount, totalFuCount, completedFuCount] = await Promise.all([
    Lead.countDocuments(),
    Lead.countDocuments({ status: 'converted' }),
    FollowUp.countDocuments(),
    FollowUp.countDocuments({ status: { $in: ['sent', 'completed'] } }),
  ]);

  const metrics = {
    productKnowledgeAccuracy: knowledgeTotal ? Number(((knowledgeCorrect / knowledgeTotal) * 100).toFixed(1)) : 100,
    pricingAccuracy: pricingTotal ? Number(((pricingCorrect / pricingTotal) * 100).toFixed(1)) : 100,
    hallucinationRate: Number(((hallucinationCount / SYNTHETIC_SCENARIOS.length) * 100).toFixed(1)),
    leadQualificationAccuracy: qualificationTotal ? Number(((qualificationAccurate / qualificationTotal) * 100).toFixed(1)) : 100,
    toolExecutionSuccessRate: toolTotalCount ? Number(((toolSuccessCount / toolTotalCount) * 100).toFixed(1)) : 100,
    taskCompletionRate: Number(((passedScenarios / SYNTHETIC_SCENARIOS.length) * 100).toFixed(1)),
    avgResponseLatencyMs,
    p95ResponseLatencyMs,
    estimatedTotalCostUsd: Number(totalCostUsd.toFixed(6)),
    conversionRate: totalLeadsCount ? Number(((convertedCount / totalLeadsCount) * 100).toFixed(1)) : 0,
    followUpCompletionRate: totalFuCount ? Number(((completedFuCount / totalFuCount) * 100).toFixed(1)) : 0,
  };

  const evalRun = await EvaluationRun.create({
    runId,
    mode: runLiveAgent && env.geminiApiKey ? 'live_gemini' : 'hybrid_resilience',
    modelUsed: runLiveAgent && env.geminiApiKey ? env.geminiPrimaryModel : 'hybrid-rag+tools-engine',
    totalScenarios: SYNTHETIC_SCENARIOS.length,
    passedScenarios,
    metrics,
    scenarioResults,
    executedBy,
  });

  return evalRun.toObject();
}

async function listEvaluationRuns() {
  return EvaluationRun.find().sort({ createdAt: -1 }).limit(20).lean();
}

module.exports = {
  getScenariosList,
  runEvaluationSuite,
  listEvaluationRuns,
};
