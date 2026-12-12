const mongoose = require('mongoose');

const knowledgeChunkSchema = new mongoose.Schema(
  {
    section: { type: String, required: true },
    chunkText: { type: String, required: true },
    embedding: { type: [Number], default: [] },
    embeddingModel: { type: String, default: 'local-hybrid' },
  },
  { _id: false }
);

const faqSchema = new mongoose.Schema(
  {
    question: { type: String, required: true },
    answer: { type: String, required: true },
  },
  { _id: false }
);

const competitorComparisonSchema = new mongoose.Schema(
  {
    competitorName: { type: String, required: true },
    comparisonSummary: { type: String, required: true },
    skillbridgeAdvantages: { type: [String], default: [] },
    verifiedFactsOnly: { type: Boolean, default: true },
  },
  { _id: false }
);

const productSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
    category: { type: String, required: true, trim: true },
    price: { type: Number, required: true, min: 0 },
    currency: { type: String, default: 'INR' },
    description: { type: String, required: true },
    features: { type: [String], default: [] },
    curriculum: { type: [String], default: [] },
    duration: { type: String, required: true },
    eligibility: { type: String, required: true },
    benefits: { type: [String], default: [] },
    faqs: { type: [faqSchema], default: [] },
    policies: {
      refundPolicy: { type: String, default: '7-day no-questions-asked refund policy from enrollment date.' },
      emiPolicy: { type: String, default: 'Flexible 3-month no-cost EMI available on request through verified checkout.' },
      discountPolicy: { type: String, default: 'Standard listed tuition applies. Merit/corporate requests require human advisor review.' },
      maxAutonomousDiscountPercent: { type: Number, default: 0, min: 0, max: 50 },
    },
    competitorComparisons: { type: [competitorComparisonSchema], default: [] },
    targetPersonas: { type: [String], default: [] },
    isActive: { type: Boolean, default: true },
    knowledgeChunks: { type: [knowledgeChunkSchema], default: [] },
    lastIndexedAt: { type: Date },
  },
  { timestamps: true }
);

productSchema.index({ name: 'text', description: 'text', features: 'text', curriculum: 'text' });

module.exports = mongoose.model('Product', productSchema);
