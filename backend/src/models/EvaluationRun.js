const mongoose = require('mongoose');

const scenarioResultSchema = new mongoose.Schema(
  {
    scenarioId: { type: String, required: true },
    category: { type: String, required: true },
    title: { type: String, required: true },
    passed: { type: Boolean, required: true },
    checks: { type: mongoose.Schema.Types.Mixed, default: {} },
    latencyMs: { type: Number, default: 0 },
    estimatedCostUsd: { type: Number, default: 0 },
    toolsInvoked: { type: [String], default: [] },
    notes: { type: String, default: '' },
  },
  { _id: false }
);

const evaluationRunSchema = new mongoose.Schema(
  {
    runId: { type: String, required: true, unique: true },
    mode: { type: String, enum: ['live_gemini', 'hybrid_resilience'], default: 'hybrid_resilience' },
    modelUsed: { type: String, default: 'gemini-2.5-flash' },
    totalScenarios: { type: Number, required: true },
    passedScenarios: { type: Number, required: true },
    metrics: {
      productKnowledgeAccuracy: { type: Number, default: 0 },
      pricingAccuracy: { type: Number, default: 0 },
      hallucinationRate: { type: Number, default: 0 },
      leadQualificationAccuracy: { type: Number, default: 0 },
      toolExecutionSuccessRate: { type: Number, default: 0 },
      taskCompletionRate: { type: Number, default: 0 },
      avgResponseLatencyMs: { type: Number, default: 0 },
      p95ResponseLatencyMs: { type: Number, default: 0 },
      estimatedTotalCostUsd: { type: Number, default: 0 },
      conversionRate: { type: Number, default: 0 },
      followUpCompletionRate: { type: Number, default: 0 },
    },
    scenarioResults: { type: [scenarioResultSchema], default: [] },
    executedBy: { type: String, default: 'system' },
  },
  { timestamps: true }
);

module.exports = mongoose.model('EvaluationRun', evaluationRunSchema);
