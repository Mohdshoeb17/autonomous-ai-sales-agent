const test = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');
const { connectDB, disconnectDB } = require('../src/config/db');
const app = require('../src/app');
const { seedDemoData } = require('../src/seeds/seedDemo');
const Lead = require('../src/models/Lead');
const Product = require('../src/models/Product');
const FollowUp = require('../src/models/FollowUp');
const ToolExecutionLog = require('../src/models/ToolExecutionLog');

let authToken = '';
let sampleLeadId = '';
let fullStackId = '';

test.before(async () => {
  await connectDB();
  await seedDemoData({ closeConnection: false });
});

test.after(async () => {
  await disconnectDB();
});

test('1. Health check & Authentication flow', async () => {
  const health = await request(app).get('/api/health');
  assert.equal(health.status, 200);
  assert.equal(health.body.dbConnected, true);

  const loginRes = await request(app).post('/api/auth/login').send({
    email: 'admin@skillbridge.academy',
    password: 'SkillBridge@2026',
  });
  assert.equal(loginRes.status, 200);
  assert.ok(loginRes.body.token);
  authToken = loginRes.body.token;

  const meRes = await request(app).get('/api/auth/me').set('Authorization', `Bearer ${authToken}`);
  assert.equal(meRes.status, 200);
  assert.equal(meRes.body.user.email, 'admin@skillbridge.academy');
});

test('2. Products catalog, prices, and LangChain RAG retrieval', async () => {
  const res = await request(app).get('/api/products');
  assert.equal(res.status, 200);
  assert.equal(res.body.products.length, 3);

  const prices = Object.fromEntries(res.body.products.map((p) => [p.name, p.price]));
  assert.equal(prices['Full Stack Development'], 12000);
  assert.equal(prices['AI & GenAI Engineering'], 15000);
  assert.equal(prices['Data Science'], 10000);

  fullStackId = res.body.products.find((p) => p.name === 'Full Stack Development')._id;

  const ragRes = await request(app).post('/api/products/search').send({
    query: 'LangChain RAG LLMs Prompt Engineering',
    topK: 3,
  });
  assert.equal(ragRes.status, 200);
  assert.ok(ragRes.body.hits.length > 0);
  assert.equal(ragRes.body.hits[0].productName, 'AI & GenAI Engineering');
});

test('3. Leads management, qualification, and CSV export', async () => {
  const listRes = await request(app).get('/api/leads').set('Authorization', `Bearer ${authToken}`);
  assert.equal(listRes.status, 200);
  assert.ok(listRes.body.leads.length >= 12);

  const ananya = listRes.body.leads.find((l) => l.demoScenarioTag === 'SCENARIO_4_RETURNING');
  assert.ok(ananya);
  sampleLeadId = ananya._id;

  const detailRes = await request(app).get(`/api/leads/${sampleLeadId}`).set('Authorization', `Bearer ${authToken}`);
  assert.equal(detailRes.status, 200);
  assert.ok(detailRes.body.conversations.length >= 1);

  const qualRes = await request(app).post(`/api/leads/${sampleLeadId}/qualify`).set('Authorization', `Bearer ${authToken}`);
  assert.equal(qualRes.status, 200);
  assert.ok(qualRes.body.qualification.score >= 70);

  const csvRes = await request(app).get('/api/leads/export').set('Authorization', `Bearer ${authToken}`);
  assert.equal(csvRes.status, 200);
  assert.match(csvRes.text, /Ananya Sharma/);
});

test('4. Tool validation, unauthorized discount guardrail, and ToolExecutionLog', async () => {
  // Invalid leadId should be rejected with validation_error
  const badTool = await request(app)
    .post('/api/agent/tools/invoke')
    .set('Authorization', `Bearer ${authToken}`)
    .send({ toolName: 'update_lead', arguments: { leadId: 'bad-id', data: { budget: 12000 } } });
  assert.equal(badTool.body.status, 'validation_error');

  // Unauthorized discount in mark_converted must be policy_blocked
  const blockedConv = await request(app)
    .post('/api/agent/tools/invoke')
    .set('Authorization', `Bearer ${authToken}`)
    .send({
      toolName: 'mark_converted',
      arguments: { leadId: sampleLeadId, productId: fullStackId, discountPercent: 25, paymentReference: 'REF123456' },
    });
  assert.equal(blockedConv.body.status, 'policy_blocked');

  const logsRes = await request(app).get('/api/agent/tools/logs').set('Authorization', `Bearer ${authToken}`);
  assert.equal(logsRes.status, 200);
  assert.ok(logsRes.body.logs.some((l) => l.status === 'validation_error'));
  assert.ok(logsRes.body.logs.some((l) => l.status === 'policy_blocked'));
});

test('5. Scenario 6 (API Failure fallback) & Scenario 7 (Opt-out + Follow-up suppression)', async () => {
  // Scenario 6: Meera Iyer with simulated Gemini failure
  const meera = await Lead.findOne({ demoScenarioTag: 'SCENARIO_6_API_FAILURE' }).lean();
  const chatRes = await request(app).post('/api/agent/chat').send({
    leadId: meera._id.toString(),
    message: 'What is the price of Full Stack Development?',
    simulateFailure: true,
  });
  assert.equal(chatRes.status, 200);
  assert.equal(chatRes.body.fallbackUsed, true);
  assert.match(chatRes.body.reply, /12,000/);

  // Scenario 7: Arjun Deshmukh requests no further communication
  const arjun = await Lead.findOne({ demoScenarioTag: 'SCENARIO_7_OPT_OUT' }).lean();
  const optChat = await request(app).post('/api/agent/chat').send({
    leadId: arjun._id.toString(),
    message: 'Please stop messaging me. No further communication.',
    simulateFailure: true,
  });
  assert.equal(optChat.status, 200);
  const arjunAfter = await Lead.findById(arjun._id).lean();
  assert.equal(arjunAfter.consent.optedOut, true);
  assert.equal(arjunAfter.status, 'opted_out');

  const arjunFollowups = await FollowUp.find({ leadId: arjun._id }).lean();
  assert.ok(arjunFollowups.every((f) => f.status === 'skipped_opt_out'));

  // Run due follow-up processor and verify Nikhil due item sends and opted-out/converted do not
  const procRes = await request(app).post('/api/followups/process-due').set('Authorization', `Bearer ${authToken}`);
  assert.equal(procRes.status, 200);
  assert.ok(procRes.body.summary.sent >= 1);
});

test('6. Analytics, Automated Management Report & 32-Scenario Evaluation Suite', async () => {
  const analytics = await request(app).get('/api/analytics/overview').set('Authorization', `Bearer ${authToken}`);
  assert.equal(analytics.status, 200);
  assert.ok(analytics.body.kpis.totalLeads >= 12);
  assert.equal(analytics.body.kpis.totalRevenue, 37000);

  const reportRes = await request(app)
    .post('/api/reports/generate')
    .set('Authorization', `Bearer ${authToken}`)
    .send({ type: 'on_demand' });
  assert.equal(reportRes.status, 201);
  assert.ok(reportRes.body.report.measuredData);
  assert.ok(reportRes.body.report.aiInterpretation.whatHappened);

  const evalRes = await request(app)
    .post('/api/evaluation/run')
    .set('Authorization', `Bearer ${authToken}`)
    .send({ runLiveAgent: false });
  assert.equal(evalRes.status, 201);
  assert.equal(evalRes.body.run.totalScenarios, 32);
  assert.equal(evalRes.body.run.passedScenarios, 32);
  assert.equal(evalRes.body.run.metrics.pricingAccuracy, 100);
});
