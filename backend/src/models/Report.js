const mongoose = require('mongoose');

const reportSchema = new mongoose.Schema(
  {
    title: { type: String, required: true },
    type: { type: String, enum: ['daily_management', 'on_demand'], default: 'daily_management' },
    periodStart: { type: Date, required: true },
    periodEnd: { type: Date, required: true },
    measuredData: {
      salesPerformance: { type: mongoose.Schema.Types.Mixed, default: {} },
      conversionTrends: { type: mongoose.Schema.Types.Mixed, default: {} },
      productDemand: { type: mongoose.Schema.Types.Mixed, default: [] },
      objectionAnalysis: { type: mongoose.Schema.Types.Mixed, default: [] },
      lostLeadsAnalysis: { type: mongoose.Schema.Types.Mixed, default: {} },
      followupStats: { type: mongoose.Schema.Types.Mixed, default: {} },
      aiSystemPerformance: { type: mongoose.Schema.Types.Mixed, default: {} },
    },
    aiInterpretation: {
      whatHappened: { type: String, default: '' },
      whyItHappened: { type: String, default: '' },
      followUpRecommendations: { type: [String], default: [] },
      businessRecommendations: { type: [String], default: [] },
      modelUsed: { type: String, default: 'deterministic-analyst' },
      isAiGenerated: { type: Boolean, default: false },
    },
    generatedBy: { type: String, enum: ['cron_scheduler', 'manual_request'], default: 'manual_request' },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Report', reportSchema);
