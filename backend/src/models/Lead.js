const mongoose = require('mongoose');

const objectionRecordSchema = new mongoose.Schema(
  {
    category: {
      type: String,
      enum: [
        'expensive',
        'need_time',
        'comparing_competitors',
        'dont_trust_online',
        'insufficient_budget',
        'unsure_fit',
        'want_discount',
        'discuss_with_parents',
        'other',
      ],
      required: true,
    },
    rawText: { type: String, required: true },
    aiResponseSummary: { type: String, default: '' },
    resolved: { type: Boolean, default: false },
    recordedAt: { type: Date, default: Date.now },
  },
  { _id: true }
);

const noteSchema = new mongoose.Schema(
  {
    authorName: { type: String, default: 'Sales Rep' },
    authorId: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    content: { type: String, required: true },
    createdAt: { type: Date, default: Date.now },
  },
  { _id: true }
);

const leadSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    phone: { type: String, default: '+91-90000-00000', trim: true },
    source: {
      type: String,
      enum: ['web_chat', 'organic_search', 'referral', 'social_ad', 'webinar', 'manual'],
      default: 'web_chat',
    },
    persona: {
      type: String,
      enum: ['college_student', 'fresh_graduate', 'working_professional', 'career_switcher', 'job_seeker', 'unknown'],
      default: 'unknown',
    },
    interestedProductId: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', default: null },
    interestedProductName: { type: String, default: '' },
    recommendedProductIds: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Product' }],
    budget: { type: Number, default: null },
    budgetCurrency: { type: String, default: 'INR' },
    careerGoal: { type: String, default: '' },
    skills: { type: [String], default: [] },
    purchaseTimeline: {
      type: String,
      enum: ['immediate', 'within_2_weeks', 'within_1_month', '1_to_3_months', 'exploring', 'unknown'],
      default: 'unknown',
    },
    score: { type: Number, default: 0, min: 0, max: 100 },
    temperature: { type: String, enum: ['hot', 'warm', 'cold'], default: 'cold' },
    qualificationBreakdown: {
      budgetCompatibility: { type: Number, default: 0 },
      productInterest: { type: Number, default: 0 },
      purchaseIntent: { type: Number, default: 0 },
      careerGoals: { type: Number, default: 0 },
      purchaseTimeline: { type: Number, default: 0 },
      engagementLevel: { type: Number, default: 0 },
    },
    qualificationReason: { type: String, default: 'Initial lead created; pending qualification signals.' },
    status: {
      type: String,
      enum: ['new', 'contacted', 'qualified', 'negotiating', 'escalated', 'converted', 'lost', 'opted_out'],
      default: 'new',
    },
    salesDisposition: {
      type: String,
      enum: [
        'pending_discovery',
        'nurturing',
        'callback_scheduled',
        'price_objection',
        'competitor_evaluation',
        'escalated_to_advisor',
        'enrolled',
        'disqualified_budget',
        'do_not_contact',
      ],
      default: 'pending_discovery',
    },
    lostReason: { type: String, default: '' },
    purchaseIntent: { type: String, enum: ['high', 'medium', 'low', 'none', 'unknown'], default: 'unknown' },
    objections: { type: [objectionRecordSchema], default: [] },
    aiSummary: { type: String, default: '' },
    internalNotes: { type: [noteSchema], default: [] },
    consent: {
      marketingAllowed: { type: Boolean, default: true },
      optedOut: { type: Boolean, default: false },
      optedOutAt: { type: Date, default: null },
      optOutReason: { type: String, default: '' },
      preferredChannel: { type: String, enum: ['in_app', 'email_sim', 'whatsapp_sim'], default: 'in_app' },
    },
    lastInteractionAt: { type: Date, default: Date.now },
    nextFollowUpAt: { type: Date, default: null },
    assignedTo: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    convertedProductId: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', default: null },
    convertedAt: { type: Date, default: null },
    isSynthetic: { type: Boolean, default: true },
    demoScenarioTag: { type: String, default: '' },
  },
  { timestamps: true }
);

leadSchema.index({ status: 1, temperature: 1, score: -1 });
leadSchema.index({ name: 'text', email: 'text', careerGoal: 'text' });

module.exports = mongoose.model('Lead', leadSchema);
