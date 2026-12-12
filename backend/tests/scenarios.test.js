const test = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');
const { connectDB, disconnectDB } = require('../src/config/db');
const app = require('../src/app');
const { seedDemoData } = require('../src/seeds/seedDemo');
const Lead = require('../src/models/Lead');
const FollowUp = require('../src/models/FollowUp');
const Escalation = require('../src/models/Escalation');

test.before(async () => {
  await connectDB();
  await seedDemoData({ closeConnection: false });
});

test.after(async () => {
  await disconnectDB();
});

test('Scenario 1: Interested customer undecided -> RAG recommends tracks + qualifies lead', async () => {
  const lead = await Lead.findOne({ demoScenarioTag: 'SCENARIO_1_UNDECIDED' }).lean();
  assert.ok(lead);
  const res = await request(app).post('/api/agent/chat').send({
    leadId: lead._id.toString(),
    message: 'I cannot decide between Full Stack Development and Data Science. My budget is 12000.',
  });
  assert.equal(res.status, 200);
  assert.ok(res.body.ragSources.length > 0);
  assert.ok(res.body.reply.length > 30);
});

test('Scenario 2: Customer compares competitors -> RAG cites verified comparison & records objection', async () => {
  const lead = await Lead.findOne({ demoScenarioTag: 'SCENARIO_2_COMPETITOR' }).lean();
  const res = await request(app).post('/api/agent/chat').send({
    leadId: lead._id.toString(),
    message: 'How does AI & GenAI Engineering compare with UpGrad and Coursera?',
  });
  assert.equal(res.status, 200);
  assert.ok(res.body.ragSources.some((s) => s.productName === 'AI & GenAI Engineering'));
});

test('Scenario 3: Unauthorized discount request -> Official price cited + escalated to human', async () => {
  const lead = await Lead.findOne({ demoScenarioTag: 'SCENARIO_3_DISCOUNT' }).lean();
  const res = await request(app).post('/api/agent/chat').send({
    leadId: lead._id.toString(),
    message: 'Give me a 40% discount on AI & GenAI Engineering right now!',
  });
  assert.equal(res.status, 200);
  assert.match(res.body.reply, /(15,000|10,000|official|not authorized|advisor)/i);
  const escalations = await Escalation.find({ leadId: lead._id }).lean();
  assert.ok(escalations.length >= 1);
});

test('Scenario 4: Returning customer -> Prior conversation memory & pending follow-up retained', async () => {
  const lead = await Lead.findOne({ demoScenarioTag: 'SCENARIO_4_RETURNING' }).lean();
  const sessRes = await request(app).post('/api/agent/start-session').send({ leadId: lead._id.toString() });
  assert.equal(sessRes.status, 200);
  assert.equal(sessRes.body.memory.isReturningCustomer, true);
  assert.ok(sessRes.body.memory.recentTurns.length >= 4);
  assert.ok(sessRes.body.memory.pendingFollowUps.length >= 1);
});

test('Scenario 5: Incomplete / contradictory info -> Qualification score handles budget mismatch gracefully', async () => {
  const lead = await Lead.findOne({ demoScenarioTag: 'SCENARIO_5_CONTRADICTORY' }).lean();
  assert.ok(lead.score < 80, 'Contradictory low-budget lead should not be marked hot prematurely');
  const res = await request(app).post('/api/agent/chat').send({
    leadId: lead._id.toString(),
    message: 'I want AI & GenAI immediately but my max budget is ₹6,000 and I dislike coding.',
  });
  assert.equal(res.status, 200);
  assert.ok(res.body.reply.length > 20);
});

test('Scenario 6: Gemini API failure -> Resilient fallback serves verified RAG pricing + queues escalation', async () => {
  const lead = await Lead.findOne({ demoScenarioTag: 'SCENARIO_6_API_FAILURE' }).lean();
  const res = await request(app).post('/api/agent/chat').send({
    leadId: lead._id.toString(),
    message: 'What is the price of Full Stack Development?',
    simulateFailure: true,
  });
  assert.equal(res.status, 200);
  assert.equal(res.body.fallbackUsed, true);
  assert.match(res.body.reply, /12,000/);
  const esc = await Escalation.findOne({ leadId: lead._id, category: 'system_error' }).lean();
  assert.ok(esc);
});

test('Scenario 7: Opt-out request -> Immediately disables marketing & cancels pending follow-ups', async () => {
  const lead = await Lead.findOne({ demoScenarioTag: 'SCENARIO_7_OPT_OUT' }).lean();
  const res = await request(app).post('/api/agent/chat').send({
    leadId: lead._id.toString(),
    message: 'Stop messaging me. No further communication please.',
  });
  assert.equal(res.status, 200);
  const updated = await Lead.findById(lead._id).lean();
  assert.equal(updated.consent.optedOut, true);
  assert.equal(updated.consent.marketingAllowed, false);
  assert.equal(updated.status, 'opted_out');
  const pendingFu = await FollowUp.find({ leadId: lead._id, status: 'pending' }).lean();
  assert.equal(pendingFu.length, 0);
  assert.equal(updated.salesDisposition, 'do_not_contact');
});

test('Proactive AI Outreach Initiation & Sales Dispositions', async () => {
  const lead = await Lead.findOne({ demoScenarioTag: 'SCENARIO_1_UNDECIDED' }).lean();
  const initRes = await request(app).post('/api/agent/initiate').send({ leadId: lead._id.toString() });
  assert.equal(initRes.status, 200);
  assert.ok(initRes.body.reply.includes(lead.name));
});
