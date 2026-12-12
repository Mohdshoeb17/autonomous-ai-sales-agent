const mongoose = require('mongoose');
const { z } = require('zod');
const Product = require('../models/Product');
const Lead = require('../models/Lead');
const ToolExecutionLog = require('../models/ToolExecutionLog');
const { evaluateLeadQualification } = require('./qualification.service');
const { retrieveProductKnowledge } = require('./rag.service');
const { scheduleFollowUp } = require('./followup.service');
const { createEscalation } = require('./escalation.service');
const { recordVerifiedConversion } = require('./sales.service');
const { getConversationsByLead } = require('./conversation.service');
const { optOutLead, cancelFollowUpsForLead } = require('./lead.service');

const isValidObjectId = (v) => typeof v === 'string' && mongoose.Types.ObjectId.isValid(v);

async function resolveProduct(productIdOrName) {
  if (isValidObjectId(productIdOrName)) {
    const p = await Product.findById(productIdOrName).select('-knowledgeChunks.embedding').lean();
    if (p) return p;
  }
  const regex = new RegExp(String(productIdOrName || '').trim(), 'i');
  return Product.findOne({ $or: [{ slug: regex }, { name: regex }] })
    .select('-knowledgeChunks.embedding')
    .lean();
}

// Strict Zod schemas for all 11 required tools + opt_out helper
const toolSchemas = {
  get_products: z.object({
    category: z.string().optional(),
  }),
  get_product_details: z.object({
    productId: z.string().min(1, 'productId or product name is required'),
  }),
  create_lead: z.object({
    name: z.string().min(1),
    email: z.string().email(),
    phone: z.string().optional(),
    persona: z
      .enum(['college_student', 'fresh_graduate', 'working_professional', 'career_switcher', 'job_seeker', 'unknown'])
      .optional(),
    budget: z.number().nonnegative().optional(),
    careerGoal: z.string().optional(),
    skills: z.array(z.string()).optional(),
    purchaseTimeline: z
      .enum(['immediate', 'within_2_weeks', 'within_1_month', '1_to_3_months', 'exploring', 'unknown'])
      .optional(),
    purchaseIntent: z.enum(['high', 'medium', 'low', 'none', 'unknown']).optional(),
  }),
  update_lead: z.object({
    leadId: z.string().refine(isValidObjectId, 'Valid MongoDB leadId is required'),
    data: z.object({
      name: z.string().optional(),
      persona: z
        .enum(['college_student', 'fresh_graduate', 'working_professional', 'career_switcher', 'job_seeker', 'unknown'])
        .optional(),
      interestedProductId: z.string().optional(),
      interestedProductName: z.string().optional(),
      budget: z.number().nonnegative().optional(),
      careerGoal: z.string().optional(),
      skills: z.array(z.string()).optional(),
      purchaseTimeline: z
        .enum(['immediate', 'within_2_weeks', 'within_1_month', '1_to_3_months', 'exploring', 'unknown'])
        .optional(),
      purchaseIntent: z.enum(['high', 'medium', 'low', 'none', 'unknown']).optional(),
      status: z.enum(['new', 'contacted', 'qualified', 'negotiating', 'escalated', 'lost', 'opted_out']).optional(),
      aiSummary: z.string().optional(),
      optOutRequested: z.boolean().optional(),
      optOutReason: z.string().optional(),
    }),
  }),
  qualify_lead: z.object({
    leadId: z.string().refine(isValidObjectId, 'Valid MongoDB leadId is required'),
  }),
  recommend_product: z.object({
    requirements: z.object({
      careerGoal: z.string().optional(),
      skills: z.array(z.string()).optional(),
      budget: z.number().nonnegative().optional(),
      experienceLevel: z.string().optional(),
      query: z.string().optional(),
    }),
  }),
  record_objection: z.object({
    leadId: z.string().refine(isValidObjectId, 'Valid MongoDB leadId is required'),
    objection: z.object({
      category: z.enum([
        'expensive',
        'need_time',
        'comparing_competitors',
        'dont_trust_online',
        'insufficient_budget',
        'unsure_fit',
        'want_discount',
        'discuss_with_parents',
        'other',
      ]),
      rawText: z.string().min(1),
      aiResponseSummary: z.string().optional(),
      resolved: z.boolean().optional(),
    }),
  }),
  schedule_followup: z.object({
    leadId: z.string().refine(isValidObjectId, 'Valid MongoDB leadId is required'),
    date: z.string().min(1, 'ISO date string is required'),
    reason: z.string().min(2),
    channel: z.enum(['in_app', 'email_sim', 'whatsapp_sim']).optional(),
    context: z.string().optional(),
  }),
  mark_converted: z.object({
    leadId: z.string().refine(isValidObjectId, 'Valid MongoDB leadId is required'),
    productId: z.string().min(1),
    paymentReference: z.string().optional(),
    discountPercent: z.number().min(0).max(100).optional(),
  }),
  escalate_to_human: z.object({
    leadId: z.string().refine(isValidObjectId, 'Valid MongoDB leadId is required'),
    reason: z.string().min(3),
    category: z
      .enum(['customer_request', 'unauthorized_discount', 'low_confidence', 'payment_issue', 'complex_requirement', 'system_error'])
      .optional(),
    priority: z.enum(['high', 'medium', 'low']).optional(),
    aiSummary: z.string().optional(),
  }),
  get_conversation_history: z.object({
    leadId: z.string().refine(isValidObjectId, 'Valid MongoDB leadId is required'),
  }),
};

// Gemini Function Declarations for native tool calling
const geminiFunctionDeclarations = [
  {
    name: 'get_products',
    description: 'Fetch all active SkillBridge Academy courses with verified official prices, durations, and summaries.',
    parameters: {
      type: 'OBJECT',
      properties: {
        category: { type: 'STRING', description: 'Optional category filter' },
      },
    },
  },
  {
    name: 'get_product_details',
    description:
      'Retrieve verified details for a specific course including curriculum, features, eligibility, benefits, FAQs, refund/EMI/discount policies, and competitor comparisons.',
    parameters: {
      type: 'OBJECT',
      properties: {
        productId: { type: 'STRING', description: 'Product MongoDB ID or exact course name/slug' },
      },
      required: ['productId'],
    },
  },
  {
    name: 'create_lead',
    description: 'Create a new lead record in MongoDB for a customer not yet registered.',
    parameters: {
      type: 'OBJECT',
      properties: {
        name: { type: 'STRING' },
        email: { type: 'STRING' },
        phone: { type: 'STRING' },
        persona: {
          type: 'STRING',
          enum: ['college_student', 'fresh_graduate', 'working_professional', 'career_switcher', 'job_seeker', 'unknown'],
        },
        budget: { type: 'NUMBER' },
        careerGoal: { type: 'STRING' },
        skills: { type: 'ARRAY', items: { type: 'STRING' } },
        purchaseTimeline: {
          type: 'STRING',
          enum: ['immediate', 'within_2_weeks', 'within_1_month', '1_to_3_months', 'exploring', 'unknown'],
        },
      },
      required: ['name', 'email'],
    },
  },
  {
    name: 'update_lead',
    description:
      'Update lead profile, budget, career goal, interested product, timeline, purchase intent, AI summary, or process a customer opt-out request.',
    parameters: {
      type: 'OBJECT',
      properties: {
        leadId: { type: 'STRING', description: 'MongoDB ObjectId of the lead' },
        data: {
          type: 'OBJECT',
          properties: {
            persona: { type: 'STRING' },
            interestedProductId: { type: 'STRING' },
            interestedProductName: { type: 'STRING' },
            budget: { type: 'NUMBER' },
            careerGoal: { type: 'STRING' },
            skills: { type: 'ARRAY', items: { type: 'STRING' } },
            purchaseTimeline: { type: 'STRING' },
            purchaseIntent: { type: 'STRING', enum: ['high', 'medium', 'low', 'none', 'unknown'] },
            status: { type: 'STRING' },
            aiSummary: { type: 'STRING' },
            optOutRequested: { type: 'BOOLEAN', description: 'Set true if customer requests no further communication' },
            optOutReason: { type: 'STRING' },
          },
        },
      },
      required: ['leadId', 'data'],
    },
  },
  {
    name: 'qualify_lead',
    description: 'Run the configurable 6-signal lead qualification scoring engine (0-100) and persist updated score and temperature.',
    parameters: {
      type: 'OBJECT',
      properties: {
        leadId: { type: 'STRING' },
      },
      required: ['leadId'],
    },
  },
  {
    name: 'recommend_product',
    description: 'Recommend the best-fit SkillBridge Academy course(s) based on customer goals, skills, and budget using RAG and catalog rules.',
    parameters: {
      type: 'OBJECT',
      properties: {
        requirements: {
          type: 'OBJECT',
          properties: {
            careerGoal: { type: 'STRING' },
            skills: { type: 'ARRAY', items: { type: 'STRING' } },
            budget: { type: 'NUMBER' },
            experienceLevel: { type: 'STRING' },
            query: { type: 'STRING' },
          },
        },
      },
      required: ['requirements'],
    },
  },
  {
    name: 'record_objection',
    description: 'Record a customer sales objection category and summary in MongoDB for CRM tracking and reporting.',
    parameters: {
      type: 'OBJECT',
      properties: {
        leadId: { type: 'STRING' },
        objection: {
          type: 'OBJECT',
          properties: {
            category: {
              type: 'STRING',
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
            },
            rawText: { type: 'STRING' },
            aiResponseSummary: { type: 'STRING' },
            resolved: { type: 'BOOLEAN' },
          },
          required: ['category', 'rawText'],
        },
      },
      required: ['leadId', 'objection'],
    },
  },
  {
    name: 'schedule_followup',
    description: 'Schedule an automated future follow-up in the queue (blocked automatically if customer opted out or converted).',
    parameters: {
      type: 'OBJECT',
      properties: {
        leadId: { type: 'STRING' },
        date: { type: 'STRING', description: 'ISO 8601 date/time string' },
        reason: { type: 'STRING' },
        channel: { type: 'STRING', enum: ['in_app', 'email_sim', 'whatsapp_sim'] },
        context: { type: 'STRING' },
      },
      required: ['leadId', 'date', 'reason'],
    },
  },
  {
    name: 'mark_converted',
    description: 'Mark a lead as converted after verified payment reference and authorized pricing.',
    parameters: {
      type: 'OBJECT',
      properties: {
        leadId: { type: 'STRING' },
        productId: { type: 'STRING' },
        paymentReference: { type: 'STRING', description: 'Verified checkout payment reference ID' },
        discountPercent: { type: 'NUMBER' },
      },
      required: ['leadId', 'productId'],
    },
  },
  {
    name: 'escalate_to_human',
    description: 'Escalate a lead to the human sales representative queue (e.g., unauthorized discount, human request, payment issue, low AI confidence).',
    parameters: {
      type: 'OBJECT',
      properties: {
        leadId: { type: 'STRING' },
        reason: { type: 'STRING' },
        category: {
          type: 'STRING',
          enum: ['customer_request', 'unauthorized_discount', 'low_confidence', 'payment_issue', 'complex_requirement', 'system_error'],
        },
        priority: { type: 'STRING', enum: ['high', 'medium', 'low'] },
        aiSummary: { type: 'STRING' },
      },
      required: ['leadId', 'reason'],
    },
  },
  {
    name: 'get_conversation_history',
    description: 'Retrieve prior conversation messages and memory for a lead across sessions.',
    parameters: {
      type: 'OBJECT',
      properties: {
        leadId: { type: 'STRING' },
      },
      required: ['leadId'],
    },
  },
];

async function executeTool(toolName, rawArgs = {}, context = {}) {
  const start = Date.now();
  const schema = toolSchemas[toolName];
  const safeLogLeadId = isValidObjectId(rawArgs?.leadId)
    ? rawArgs.leadId
    : isValidObjectId(context?.leadId)
    ? context.leadId
    : null;

  if (!schema) {
    const errMsg = `Unknown tool requested: ${toolName}`;
    await ToolExecutionLog.create({
      conversationId: context.conversationId || null,
      leadId: safeLogLeadId,
      toolName,
      arguments: rawArgs,
      status: 'validation_error',
      errorDetails: errMsg,
      latencyMs: Date.now() - start,
    });
    return { ok: false, status: 'validation_error', error: errMsg };
  }

  // Validate arguments strictly with Zod
  const parsed = schema.safeParse(rawArgs);
  if (!parsed.success) {
    const errMsg = parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ');
    await ToolExecutionLog.create({
      conversationId: context.conversationId || null,
      leadId: safeLogLeadId,
      toolName,
      arguments: rawArgs,
      status: 'validation_error',
      errorDetails: errMsg,
      latencyMs: Date.now() - start,
    });
    return { ok: false, status: 'validation_error', error: `Argument validation failed: ${errMsg}` };
  }

  const args = parsed.data;
  let result = null;
  let status = 'success';
  let errorDetails = '';

  try {
    switch (toolName) {
      case 'get_products': {
        const filter = { isActive: true };
        if (args.category) filter.category = new RegExp(args.category, 'i');
        const products = await Product.find(filter)
          .select('name slug category price currency duration eligibility features')
          .sort({ price: 1 })
          .lean();
        result = { count: products.length, products };
        break;
      }

      case 'get_product_details': {
        const product = await resolveProduct(args.productId);
        if (!product) {
          throw new Error(`Product not found: ${args.productId}`);
        }
        result = product;
        break;
      }

      case 'create_lead': {
        const existing = await Lead.findOne({ email: args.email.toLowerCase() });
        if (existing) {
          result = { alreadyExists: true, lead: existing.toObject() };
        } else {
          const lead = await Lead.create({ ...args, source: 'web_chat', isSynthetic: true });
          const qual = await evaluateLeadQualification(lead._id);
          result = { created: true, leadId: lead._id, qualification: qual };
        }
        break;
      }

      case 'update_lead': {
        const lead = await Lead.findById(args.leadId);
        if (!lead) throw new Error('Lead not found');

        const d = args.data;
        if (d.optOutRequested) {
          const optRes = await optOutLead(lead._id, d.optOutReason || 'Customer requested no further communication');
          result = { optedOut: true, cancelledFollowUps: optRes.cancelledFollowUps, lead: optRes.lead };
          break;
        }

        if (d.name) lead.name = d.name;
        if (d.persona) lead.persona = d.persona;
        if (typeof d.budget === 'number') lead.budget = d.budget;
        if (d.careerGoal) lead.careerGoal = d.careerGoal;
        if (Array.isArray(d.skills)) {
          lead.skills = Array.from(new Set([...(lead.skills || []), ...d.skills]));
        }
        if (d.purchaseTimeline) lead.purchaseTimeline = d.purchaseTimeline;
        if (d.purchaseIntent) lead.purchaseIntent = d.purchaseIntent;
        if (d.aiSummary) lead.aiSummary = d.aiSummary;

        // Guardrail: never allow update_lead to set status='converted' directly (must go through mark_converted)
        if (d.status && d.status !== 'converted') {
          lead.status = d.status;
          if (d.status === 'opted_out') {
            lead.consent.optedOut = true;
            lead.consent.marketingAllowed = false;
            lead.consent.optedOutAt = new Date();
            await cancelFollowUpsForLead(lead._id, 'skipped_opt_out', 'Status updated to opted_out');
          }
        }

        if (d.interestedProductId || d.interestedProductName) {
          const prod = await resolveProduct(d.interestedProductId || d.interestedProductName);
          if (prod) {
            lead.interestedProductId = prod._id;
            lead.interestedProductName = prod.name;
            if (!lead.recommendedProductIds.some((id) => id.toString() === prod._id.toString())) {
              lead.recommendedProductIds.push(prod._id);
            }
          }
        }

        lead.lastInteractionAt = new Date();
        await lead.save();
        const qualification = await evaluateLeadQualification(lead._id);
        result = { updated: true, leadId: lead._id, qualification };
        break;
      }

      case 'qualify_lead': {
        result = await evaluateLeadQualification(args.leadId, { engagementBoost: true });
        break;
      }

      case 'recommend_product': {
        const reqs = args.requirements;
        const queryStr = [
          reqs.query || '',
          reqs.careerGoal || '',
          (reqs.skills || []).join(' '),
          reqs.experienceLevel || '',
        ]
          .filter(Boolean)
          .join(' ');

        const [products, ragHits] = await Promise.all([
          Product.find({ isActive: true }).select('-knowledgeChunks.embedding').lean(),
          retrieveProductKnowledge(queryStr || 'software engineering web ai data science course', { topK: 6 }),
        ]);

        const scoredProducts = products.map((p) => {
          const text = `${p.name} ${p.description} ${p.curriculum.join(' ')} ${p.features.join(' ')}`.toLowerCase();
          let fitScore = 0;
          const reqTokens = queryStr.toLowerCase().split(/\s+/).filter((w) => w.length > 2);
          for (const tok of reqTokens) {
            if (text.includes(tok)) fitScore += 10;
          }
          const ragMatch = ragHits.filter((h) => h.productId === p._id.toString());
          if (ragMatch.length) fitScore += ragMatch[0].score * 40;

          const budgetNote =
            typeof reqs.budget === 'number'
              ? reqs.budget >= p.price
                ? 'Within budget'
                : `Exceeds stated budget by ₹${(p.price - reqs.budget).toLocaleString('en-IN')} (EMI available)`
              : 'Budget not specified';

          return {
            productId: p._id.toString(),
            name: p.name,
            price: p.price,
            currency: p.currency,
            duration: p.duration,
            fitScore: Math.round(fitScore),
            budgetFit: budgetNote,
            topReasons: p.features.slice(0, 3),
          };
        });

        scoredProducts.sort((a, b) => b.fitScore - a.fitScore);
        result = { recommendations: scoredProducts, ragEvidence: ragHits.slice(0, 3) };
        break;
      }

      case 'record_objection': {
        const lead = await Lead.findById(args.leadId);
        if (!lead) throw new Error('Lead not found');
        lead.objections.push({
          category: args.objection.category,
          rawText: args.objection.rawText,
          aiResponseSummary: args.objection.aiResponseSummary || '',
          resolved: Boolean(args.objection.resolved),
          recordedAt: new Date(),
        });
        if (lead.status === 'new' || lead.status === 'qualified') {
          lead.status = 'negotiating';
        }
        await lead.save();
        result = { recorded: true, totalObjections: lead.objections.length, category: args.objection.category };
        break;
      }

      case 'schedule_followup': {
        const fu = await scheduleFollowUp({
          leadId: args.leadId,
          conversationId: context.conversationId || null,
          scheduledFor: args.date,
          channel: args.channel || 'in_app',
          reason: args.reason,
          context: args.context || '',
          createdBy: 'ai_agent',
        });
        result = { scheduled: true, followUpId: fu._id, scheduledFor: fu.scheduledFor, channel: fu.channel };
        break;
      }

      case 'mark_converted': {
        const prod = await resolveProduct(args.productId);
        if (!prod) throw new Error('Product not found');
        const sale = await recordVerifiedConversion({
          leadId: args.leadId,
          productId: prod._id,
          paymentReference: args.paymentReference || '',
          discountPercent: args.discountPercent || 0,
          convertedBy: 'ai_assisted',
          isHumanApproved: false,
        });
        result = { converted: true, sale };
        break;
      }

      case 'escalate_to_human': {
        const esc = await createEscalation({
          leadId: args.leadId,
          conversationId: context.conversationId || null,
          reason: args.reason,
          category: args.category || 'complex_requirement',
          priority: args.priority || 'high',
          aiSummary: args.aiSummary || '',
        });
        result = { escalated: true, escalationId: esc._id, status: esc.status };
        break;
      }

      case 'get_conversation_history': {
        const history = await getConversationsByLead(args.leadId);
        result = {
          conversationCount: history.length,
          messages: history.flatMap((c) =>
            (c.messages || []).slice(-10).map((m) => ({
              sessionId: c.sessionId,
              role: m.role,
              content: m.content,
              timestamp: m.timestamp,
            }))
          ),
        };
        break;
      }
    }
  } catch (err) {
    status = err.statusCode === 403 ? 'policy_blocked' : 'failed';
    errorDetails = err.message;
    result = { ok: false, blocked: status === 'policy_blocked', error: err.message };
  }

  await ToolExecutionLog.create({
    conversationId: context.conversationId || null,
    leadId: isValidObjectId(args?.leadId) ? args.leadId : safeLogLeadId,
    toolName,
    arguments: args,
    status,
    result,
    errorDetails,
    latencyMs: Date.now() - start,
  });

  return { ok: status === 'success', status, data: result, error: errorDetails || undefined };
}

module.exports = {
  geminiFunctionDeclarations,
  executeTool,
  toolSchemas,
};
