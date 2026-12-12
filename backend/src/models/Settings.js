const mongoose = require('mongoose');

const settingsSchema = new mongoose.Schema(
  {
    key: { type: String, default: 'global', unique: true },
    scoringWeights: {
      budgetCompatibility: { type: Number, default: 20, min: 0, max: 100 },
      productInterest: { type: Number, default: 20, min: 0, max: 100 },
      purchaseIntent: { type: Number, default: 20, min: 0, max: 100 },
      careerGoals: { type: Number, default: 15, min: 0, max: 100 },
      purchaseTimeline: { type: Number, default: 15, min: 0, max: 100 },
      engagementLevel: { type: Number, default: 10, min: 0, max: 100 },
    },
    temperatureThresholds: {
      hotMin: { type: Number, default: 80, min: 1, max: 100 },
      warmMin: { type: Number, default: 50, min: 0, max: 99 },
    },
    discountPolicy: {
      maxAutonomousPercent: { type: Number, default: 0, min: 0, max: 50 },
      requireHumanApprovalAboveMax: { type: Boolean, default: true },
      officialPolicyNote: {
        type: String,
        default: 'Listed prices are fixed. No autonomous discounts are authorized; scholarship or EMI requests above 0% require human sales review.',
      },
    },
    aiConfig: {
      primaryModel: { type: String, default: 'gemini-2.5-flash' },
      fallbackModels: { type: [String], default: ['gemini-2.0-flash'] },
      timeoutMs: { type: Number, default: 20000, min: 2000, max: 60000 },
      maxRetries: { type: Number, default: 2, min: 0, max: 5 },
      temperature: { type: Number, default: 0.3, min: 0, max: 1 },
      simulateApiFailure: { type: Boolean, default: false },
    },
    followupConfig: {
      defaultDelayHours: { type: Number, default: 24, min: 1, max: 720 },
      maxRetries: { type: Number, default: 3, min: 0, max: 10 },
      cronSchedule: { type: String, default: '* * * * *' },
      dailyReportCron: { type: String, default: '55 23 * * *' },
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Settings', settingsSchema);
