const { connectDB, disconnectDB } = require('../config/db');
const User = require('../models/User');
const Settings = require('../models/Settings');
const Product = require('../models/Product');
const Lead = require('../models/Lead');
const Conversation = require('../models/Conversation');
const FollowUp = require('../models/FollowUp');
const Escalation = require('../models/Escalation');
const Sale = require('../models/Sale');
const Report = require('../models/Report');
const ToolExecutionLog = require('../models/ToolExecutionLog');
const { reindexAllProducts } = require('../services/rag.service');
const { evaluateLeadQualification } = require('../services/qualification.service');
const { generateManagementReport } = require('../services/report.service');

async function seedDemoData({ closeConnection = true } = {}) {
  await connectDB();

  console.log('[Seed] Clearing existing synthetic collections...');
  await Promise.all([
    User.deleteMany({}),
    Settings.deleteMany({}),
    Product.deleteMany({}),
    Lead.deleteMany({}),
    Conversation.deleteMany({}),
    FollowUp.deleteMany({}),
    Escalation.deleteMany({}),
    Sale.deleteMany({}),
    Report.deleteMany({}),
    ToolExecutionLog.deleteMany({}),
  ]);

  // 1. Settings (upsert for idempotency)
  await Settings.findOneAndUpdate(
    { key: 'global' },
    {
      $set: {
        key: 'global',
        scoringWeights: {
          budgetCompatibility: 20,
          productInterest: 20,
          purchaseIntent: 20,
          careerGoals: 15,
          purchaseTimeline: 15,
          engagementLevel: 10,
        },
        temperatureThresholds: { hotMin: 80, warmMin: 50 },
        discountPolicy: {
          maxAutonomousPercent: 0,
          requireHumanApprovalAboveMax: true,
          officialPolicyNote:
            'Listed prices are fixed (₹10,000–₹15,000). Autonomous discounts are prohibited; 3-month no-cost EMI is available, and special discount requests require human sales advisor review.',
        },
      },
    },
    { upsert: true, new: true }
  );

  // 2. Users (Synthetic demo CRM staff)
  const adminHash = await User.hashPassword('SkillBridge@2026');
  const repHash = await User.hashPassword('Advisor@2026');
  const [adminUser, repUser] = await User.create([
    {
      name: 'Siddharth Rao (Sales Ops Lead)',
      email: 'admin@skillbridge.academy',
      passwordHash: adminHash,
      role: 'admin',
    },
    {
      name: 'Neha Kapoor (Senior Advisor)',
      email: 'advisor@skillbridge.academy',
      passwordHash: repHash,
      role: 'sales_rep',
    },
  ]);

  // 3. Products (Exact SkillBridge Academy Catalog)
  const [fullStackProd, aiGenAiProd, dataScienceProd] = await Product.create([
    {
      name: 'Full Stack Development',
      slug: 'full-stack-development',
      category: 'Software Engineering',
      price: 12000,
      currency: 'INR',
      duration: '16 Weeks (Live + Guided Projects)',
      eligibility: 'College students, fresh graduates, and career switchers with basic computer literacy; no prior coding required.',
      description:
        'Comprehensive job-ready web engineering program covering frontend, backend REST APIs, database modeling, and deployment of production full-stack applications.',
      features: [
        'HTML5, CSS3, Modern JavaScript (ES6+)',
        'React.js with Hooks, Routing & State Management',
        'Node.js and Express.js REST API architecture',
        'MongoDB & Mongoose schema design',
        '3 production-grade real-world capstone projects',
        'Mock technical interviews & GitHub portfolio review',
      ],
      curriculum: [
        'Module 1: Web Foundations (HTML, CSS, Tailwind, JavaScript)',
        'Module 2: Frontend Engineering with React.js',
        'Module 3: Backend Engineering with Node.js & Express.js',
        'Module 4: MongoDB Databases, Auth (JWT) & Deployment',
        'Module 5: Real-World Full Stack Capstone Projects',
      ],
      benefits: [
        'Build 3 deployable portfolio projects',
        'Weekly live mentor code reviews',
        'Interview preparation for SDE-1 & Full Stack roles',
      ],
      targetPersonas: ['college_student', 'fresh_graduate', 'career_switcher', 'job_seeker'],
      faqs: [
        { question: 'Do I need prior coding experience?', answer: 'No. Module 1 starts from HTML, CSS, and JavaScript fundamentals.' },
        { question: 'Are there real-world projects?', answer: 'Yes, you build and deploy 3 real-world full-stack applications.' },
        { question: 'Is EMI available?', answer: 'Yes, 3-month no-cost EMI (₹4,000/month) is available.' },
      ],
      policies: {
        refundPolicy: '7-day no-questions-asked 100% refund from enrollment date.',
        emiPolicy: '3-month no-cost EMI available (₹4,000/month).',
        discountPolicy: 'Official listed tuition is ₹12,000. Autonomous discounts are not authorized; scholarship exceptions require human review.',
        maxAutonomousDiscountPercent: 0,
      },
      competitorComparisons: [
        {
          competitorName: 'Udemy',
          comparisonSummary: 'Udemy offers pre-recorded self-paced videos without live code reviews or structured capstone mentoring.',
          skillbridgeAdvantages: ['Live mentor code reviews', 'Structured 16-week accountability', 'Mock SDE interviews'],
        },
        {
          competitorName: 'Scaler',
          comparisonSummary: 'Scaler programs are long-duration (9-12 months) and typically cost significantly more.',
          skillbridgeAdvantages: ['Focused 16-week timeline at ₹12,000', 'Practical MERN stack delivery without multi-lakh debt'],
        },
      ],
    },
    {
      name: 'AI & GenAI Engineering',
      slug: 'ai-genai-engineering',
      category: 'Artificial Intelligence',
      price: 15000,
      currency: 'INR',
      duration: '14 Weeks (Hands-on AI Systems)',
      eligibility: 'Working professionals, CS/STEM graduates, or developers comfortable with basic programming logic.',
      description:
        'Production-focused Generative AI engineering course teaching LLMs, Prompt Engineering, LangChain orchestration, Retrieval-Augmented Generation (RAG), and tool-calling AI agents.',
      features: [
        'Python for AI Engineering',
        'Large Language Models (LLMs) & API integration',
        'Systematic Prompt Engineering & Evaluation',
        'LangChain pipelines & agent workflows',
        'RAG with Embeddings & Vector Databases',
        'End-to-end AI Application Development & Deployment',
      ],
      curriculum: [
        'Module 1: Python & LLM API Foundations',
        'Module 2: Prompt Engineering & Structured Outputs',
        'Module 3: Embeddings, Vector Stores & RAG Architecture',
        'Module 4: LangChain Orchestration & Autonomous Tool Calling',
        'Module 5: AI Application Deployment, Evaluation & Guardrails',
      ],
      benefits: [
        'Build production RAG & tool-calling AI agents',
        'Learn cost, latency, and hallucination evaluation',
        'Portfolio-ready GenAI projects for AI Engineer roles',
      ],
      targetPersonas: ['working_professional', 'fresh_graduate', 'career_switcher', 'job_seeker'],
      faqs: [
        { question: 'Does it cover RAG and LangChain?', answer: 'Yes, dedicated modules cover Embeddings, Vector Databases, LangChain, and production RAG.' },
        { question: 'Is deep math required?', answer: 'No PhD math is needed; the focus is applied LLM application engineering with Python.' },
      ],
      policies: {
        refundPolicy: '7-day no-questions-asked 100% refund from enrollment date.',
        emiPolicy: '3-month no-cost EMI available (₹5,000/month).',
        discountPolicy: 'Official listed tuition is ₹15,000. Autonomous discounts are not authorized; corporate/merit requests require human review.',
        maxAutonomousDiscountPercent: 0,
      },
      competitorComparisons: [
        {
          competitorName: 'UpGrad',
          comparisonSummary: 'UpGrad AI programs often bundle lengthy academic theory over 6-12 months at much higher tuition.',
          skillbridgeAdvantages: ['14-week hands-on RAG & LangChain build focus', 'Transparent ₹15,000 pricing', 'Live agent architecture labs'],
        },
        {
          competitorName: 'Coursera',
          comparisonSummary: 'Coursera specializations focus on conceptual notebooks rather than full-stack deployed AI apps.',
          skillbridgeAdvantages: ['End-to-end AI app deployment', 'Real evaluation & guardrail labs', 'Live mentor feedback'],
        },
      ],
    },
    {
      name: 'Data Science',
      slug: 'data-science',
      category: 'Data & Analytics',
      price: 10000,
      currency: 'INR',
      duration: '12 Weeks (Applied Analytics & ML)',
      eligibility: 'College students, fresh graduates, and working professionals from tech or analytical non-tech backgrounds.',
      description:
        'Practical Data Science and Analytics curriculum combining Python, SQL querying, applied Statistics, Machine Learning models, and business Data Analytics.',
      features: [
        'Python (NumPy, Pandas) for Data Manipulation',
        'SQL for Analytical Querying & Business Metrics',
        'Applied Statistics & Hypothesis Testing',
        'Supervised & Unsupervised Machine Learning',
        'Business Data Analytics & Storytelling Dashboards',
      ],
      curriculum: [
        'Module 1: Python & SQL Data Foundations',
        'Module 2: Exploratory Data Analysis & Statistics',
        'Module 3: Machine Learning with Scikit-Learn',
        'Module 4: Business Data Analytics & Case Studies',
      ],
      benefits: [
        'Lowest entry price at ₹10,000',
        'Strong foundation for Data Analyst & Junior Data Scientist roles',
        'Real business datasets and SQL interview prep',
      ],
      targetPersonas: ['college_student', 'fresh_graduate', 'career_switcher', 'working_professional'],
      faqs: [
        { question: 'Is SQL included?', answer: 'Yes, SQL querying and business analytics case studies are core modules.' },
        { question: 'Can non-CS graduates join?', answer: 'Yes, beginners from commerce, science, or engineering backgrounds can start from scratch.' },
      ],
      policies: {
        refundPolicy: '7-day no-questions-asked 100% refund from enrollment date.',
        emiPolicy: '3-month no-cost EMI available (₹3,334/month).',
        discountPolicy: 'Official listed tuition is ₹10,000. Autonomous discounts are not authorized.',
        maxAutonomousDiscountPercent: 0,
      },
      competitorComparisons: [
        {
          competitorName: 'Coursera',
          comparisonSummary: 'Self-paced MOOCs lack live SQL/Python debugging and Indian job-market mock interviews.',
          skillbridgeAdvantages: ['Mentor-led SQL & ML case studies', 'Structured 12-week cohort', 'Affordable ₹10,000 tuition'],
        },
      ],
    },
  ]);

  console.log('[Seed] Indexing product knowledge embeddings...');
  await reindexAllProducts();

  // 4. Seed 7 Mandatory Scenario Leads + Additional Pipeline Leads (All Synthetic!)
  const now = Date.now();
  const dayMs = 24 * 3600 * 1000;

  const scenarioLeads = await Lead.create([
    // Scenario 1: Interested customer undecided
    {
      name: 'Priya Nair',
      email: 'priya.nair@synthetic.example.com',
      phone: '+91-98101-10001',
      source: 'web_chat',
      persona: 'fresh_graduate',
      careerGoal: 'Get a high-growth tech job in software or data',
      skills: ['Basic Python', 'HTML'],
      budget: 13000,
      purchaseTimeline: 'within_1_month',
      purchaseIntent: 'medium',
      status: 'contacted',
      demoScenarioTag: 'SCENARIO_1_UNDECIDED',
      aiSummary: 'Fresh graduate exploring tech roles; undecided between Full Stack Development and Data Science.',
      createdAt: new Date(now - 3 * dayMs),
    },
    // Scenario 2: Comparing competitors
    {
      name: 'Rohan Verma',
      email: 'rohan.verma@synthetic.example.com',
      phone: '+91-98101-10002',
      source: 'organic_search',
      persona: 'working_professional',
      interestedProductId: aiGenAiProd._id,
      interestedProductName: aiGenAiProd.name,
      careerGoal: 'Move from QA testing into GenAI engineering',
      skills: ['Python', 'REST APIs'],
      budget: 16000,
      purchaseTimeline: 'within_2_weeks',
      purchaseIntent: 'high',
      status: 'qualified',
      demoScenarioTag: 'SCENARIO_2_COMPETITOR',
      objections: [
        { category: 'comparing_competitors', rawText: 'Comparing AI & GenAI Engineering against UpGrad and Coursera.', resolved: false },
      ],
      aiSummary: 'Experienced QA engineer comparing SkillBridge AI & GenAI (₹15,000) with UpGrad and Coursera.',
      createdAt: new Date(now - 2 * dayMs),
    },
    // Scenario 3: Unauthorized discount request
    {
      name: 'Kabir Mehta',
      email: 'kabir.mehta@synthetic.example.com',
      phone: '+91-98101-10003',
      source: 'social_ad',
      persona: 'college_student',
      interestedProductId: aiGenAiProd._id,
      interestedProductName: aiGenAiProd.name,
      careerGoal: 'Build LLM apps before campus placements',
      skills: ['Python'],
      budget: 9000,
      purchaseTimeline: 'immediate',
      purchaseIntent: 'high',
      status: 'negotiating',
      demoScenarioTag: 'SCENARIO_3_DISCOUNT',
      objections: [
        { category: 'want_discount', rawText: 'Asked for a 40% student discount on AI & GenAI Engineering.', resolved: false },
      ],
      aiSummary: 'Interested in AI & GenAI (₹15,000) but requested unauthorized 40% discount.',
      createdAt: new Date(now - 2 * dayMs),
    },
    // Scenario 4: Returning customer with persistent memory
    {
      name: 'Ananya Sharma',
      email: 'ananya.sharma@synthetic.example.com',
      phone: '+91-98101-10004',
      source: 'web_chat',
      persona: 'career_switcher',
      interestedProductId: fullStackProd._id,
      interestedProductName: fullStackProd.name,
      recommendedProductIds: [fullStackProd._id],
      careerGoal: 'Switch from support ops to Full Stack MERN Developer',
      skills: ['HTML', 'CSS', 'JavaScript'],
      budget: 12000,
      purchaseTimeline: 'within_2_weeks',
      purchaseIntent: 'high',
      status: 'qualified',
      demoScenarioTag: 'SCENARIO_4_RETURNING',
      objections: [
        { category: 'need_time', rawText: 'Needed 2 days to check evening batch timings.', aiResponseSummary: 'Explained flexible evening mentorship and scheduled follow-up.', resolved: true },
      ],
      aiSummary: 'Returning lead who previously selected Full Stack Development (₹12,000) and asked for 2 days to verify schedule.',
      nextFollowUpAt: new Date(now + 12 * 3600 * 1000),
      createdAt: new Date(now - 4 * dayMs),
    },
    // Scenario 5: Incomplete / contradictory info
    {
      name: 'Vikram Patel',
      email: 'vikram.patel@synthetic.example.com',
      phone: '+91-98101-10005',
      source: 'webinar',
      persona: 'unknown',
      careerGoal: 'High paying tech job fast',
      skills: [],
      budget: 6000,
      purchaseTimeline: 'unknown',
      purchaseIntent: 'medium',
      status: 'contacted',
      demoScenarioTag: 'SCENARIO_5_CONTRADICTORY',
      aiSummary: 'Gave contradictory signals: wants flagship AI program immediately yet stated ₹6,000 max budget and no coding preference.',
      createdAt: new Date(now - 1 * dayMs),
    },
    // Scenario 6: API failure resilience test lead
    {
      name: 'Meera Iyer',
      email: 'meera.iyer@synthetic.example.com',
      phone: '+91-98101-10006',
      source: 'referral',
      persona: 'working_professional',
      interestedProductId: fullStackProd._id,
      interestedProductName: fullStackProd.name,
      careerGoal: 'Upgrade from frontend freelancing to full-stack engineering',
      skills: ['React.js', 'CSS'],
      budget: 14000,
      purchaseTimeline: 'within_1_month',
      purchaseIntent: 'medium',
      status: 'qualified',
      demoScenarioTag: 'SCENARIO_6_API_FAILURE',
      aiSummary: 'Ready to test graceful Gemini API outage fallback with verified RAG & human handoff.',
      createdAt: new Date(now - 1 * dayMs),
    },
    // Scenario 7: Opt-out customer
    {
      name: 'Arjun Deshmukh',
      email: 'arjun.deshmukh@synthetic.example.com',
      phone: '+91-98101-10007',
      source: 'social_ad',
      persona: 'college_student',
      interestedProductId: dataScienceProd._id,
      interestedProductName: dataScienceProd.name,
      careerGoal: 'Explore data analytics',
      budget: 10000,
      purchaseTimeline: 'exploring',
      purchaseIntent: 'low',
      status: 'contacted',
      consent: { marketingAllowed: true, optedOut: false, preferredChannel: 'in_app' },
      demoScenarioTag: 'SCENARIO_7_OPT_OUT',
      aiSummary: 'Has an active pending follow-up; ready to demonstrate immediate opt-out & follow-up suppression.',
      nextFollowUpAt: new Date(now + 2 * 3600 * 1000),
      createdAt: new Date(now - 3 * dayMs),
    },
  ]);

  // Additional historical pipeline leads (converted, lost, hot, warm, cold)
  const extraLeads = await Lead.create([
    {
      name: 'Sneha Kulkarni',
      email: 'sneha.k@synthetic.example.com',
      phone: '+91-98200-20001',
      source: 'organic_search',
      persona: 'working_professional',
      interestedProductId: aiGenAiProd._id,
      interestedProductName: aiGenAiProd.name,
      convertedProductId: aiGenAiProd._id,
      convertedAt: new Date(now - 2 * dayMs),
      budget: 15000,
      careerGoal: 'Lead GenAI initiatives at current fintech employer',
      skills: ['Python', 'APIs'],
      purchaseTimeline: 'immediate',
      purchaseIntent: 'high',
      status: 'converted',
      aiSummary: 'Converted to AI & GenAI Engineering after RAG curriculum walkthrough.',
      createdAt: new Date(now - 5 * dayMs),
    },
    {
      name: 'Aditya Joshi',
      email: 'aditya.j@synthetic.example.com',
      phone: '+91-98200-20002',
      source: 'referral',
      persona: 'fresh_graduate',
      interestedProductId: fullStackProd._id,
      interestedProductName: fullStackProd.name,
      convertedProductId: fullStackProd._id,
      convertedAt: new Date(now - 1 * dayMs),
      budget: 12000,
      careerGoal: 'Secure SDE-1 MERN role',
      skills: ['HTML', 'CSS', 'JS'],
      purchaseTimeline: 'immediate',
      purchaseIntent: 'high',
      status: 'converted',
      aiSummary: 'Converted to Full Stack Development via 3-month no-cost EMI checkout.',
      createdAt: new Date(now - 4 * dayMs),
    },
    {
      name: 'Divya Menon',
      email: 'divya.m@synthetic.example.com',
      phone: '+91-98200-20003',
      source: 'webinar',
      persona: 'career_switcher',
      interestedProductId: dataScienceProd._id,
      interestedProductName: dataScienceProd.name,
      convertedProductId: dataScienceProd._id,
      convertedAt: new Date(now - 3 * dayMs),
      budget: 10000,
      careerGoal: 'Become a Business Data Analyst',
      skills: ['Excel', 'SQL'],
      purchaseTimeline: 'immediate',
      purchaseIntent: 'high',
      status: 'converted',
      aiSummary: 'Converted to Data Science after SQL & ML syllabus review.',
      createdAt: new Date(now - 6 * dayMs),
    },
    {
      name: 'Karan Malhotra',
      email: 'karan.m@synthetic.example.com',
      phone: '+91-98200-20004',
      source: 'social_ad',
      persona: 'college_student',
      interestedProductId: fullStackProd._id,
      interestedProductName: fullStackProd.name,
      budget: 4000,
      careerGoal: 'General web skills',
      purchaseTimeline: 'exploring',
      purchaseIntent: 'low',
      status: 'lost',
      lostReason: 'insufficient_budget',
      objections: [{ category: 'insufficient_budget', rawText: 'Cannot afford ₹12,000 even with EMI right now.' }],
      aiSummary: 'Lost due to severe budget mismatch (₹4,000 max).',
      createdAt: new Date(now - 5 * dayMs),
    },
    {
      name: 'Nikhil Rao',
      email: 'nikhil.r@synthetic.example.com',
      phone: '+91-98200-20005',
      source: 'web_chat',
      persona: 'college_student',
      interestedProductId: dataScienceProd._id,
      interestedProductName: dataScienceProd.name,
      budget: 10000,
      careerGoal: 'Learn Python and ML for final year project',
      skills: ['Python'],
      purchaseTimeline: 'within_2_weeks',
      purchaseIntent: 'high',
      status: 'qualified',
      objections: [{ category: 'discuss_with_parents', rawText: 'Need to confirm fees with parents tonight.' }],
      aiSummary: 'Hot lead for Data Science; awaiting parent confirmation.',
      nextFollowUpAt: new Date(now - 10 * 60 * 1000), // due now for cron demo!
      createdAt: new Date(now - 2 * dayMs),
    },
  ]);

  const allLeads = [...scenarioLeads, ...extraLeads];

  // Seed persistent Conversation for Scenario 4 (Returning Customer Ananya)
  const ananya = scenarioLeads[3];
  await Conversation.create({
    leadId: ananya._id,
    sessionId: 'sess_ananya_returning_01',
    channel: 'web_chat',
    status: 'active',
    memorySnapshot: {
      customerPreferences: ['Evening live sessions', 'MERN stack projects'],
      recommendedProducts: ['Full Stack Development'],
      keyFacts: ['Budget is ₹12,000', 'Switching from support ops', 'Checking evening batch timings'],
      lastSummary: 'Ananya wants Full Stack Development (₹12,000) and asked for 2 days to check evening schedule.',
    },
    messages: [
      {
        role: 'user',
        content: 'Hi! I work in support ops and want to switch into software engineering. My budget is around ₹12,000.',
        timestamp: new Date(now - 3 * dayMs),
      },
      {
        role: 'assistant',
        content:
          'Welcome to SkillBridge Academy, Ananya! Based on your goal to transition into software engineering and your ₹12,000 budget, our **Full Stack Development** program (₹12,000, 16 weeks) is an ideal fit. It covers HTML, CSS, JavaScript, React.js, Node.js, Express, MongoDB, and 3 real-world capstone projects.',
        ragSources: [{ productName: 'Full Stack Development', section: 'Overview & Pricing', score: 0.92 }],
        toolCalls: [{ toolName: 'recommend_product', arguments: { budget: 12000 }, status: 'success', resultSummary: 'Recommended Full Stack Development' }],
        modelUsed: 'gemini-2.5-flash',
        latencyMs: 1120,
        tokensUsed: { promptTokens: 480, completionTokens: 135, totalTokens: 615 },
        estimatedCostUsd: 0.000153,
        timestamp: new Date(now - 3 * dayMs + 2000),
      },
      {
        role: 'user',
        content: 'That sounds great! I just need 2 days to confirm my evening shift schedule before enrolling.',
        timestamp: new Date(now - 2 * dayMs),
      },
      {
        role: 'assistant',
        content:
          'Completely understand, Ananya! I have noted your preference for evening batches and scheduled a friendly follow-up in 2 days. Feel free to come back anytime when you are ready!',
        toolCalls: [{ toolName: 'schedule_followup', arguments: { reason: 'Confirm evening shift schedule' }, status: 'success', resultSummary: 'Scheduled' }],
        modelUsed: 'gemini-2.5-flash',
        latencyMs: 980,
        tokensUsed: { promptTokens: 540, completionTokens: 92, totalTokens: 632 },
        estimatedCostUsd: 0.000136,
        timestamp: new Date(now - 2 * dayMs + 2000),
      },
    ],
  });

  // Qualify all leads using configurable engine
  for (const l of allLeads) {
    await evaluateLeadQualification(l._id);
  }

  // Seed verified Sales
  await Sale.create([
    {
      leadId: extraLeads[0]._id,
      productId: aiGenAiProd._id,
      productName: aiGenAiProd.name,
      listPrice: 15000,
      discountApplied: 0,
      finalAmount: 15000,
      paymentVerificationStatus: 'verified',
      paymentReference: 'SB-PAY-90124A',
      convertedBy: 'ai_assisted',
      convertedAt: new Date(now - 2 * dayMs),
    },
    {
      leadId: extraLeads[1]._id,
      productId: fullStackProd._id,
      productName: fullStackProd.name,
      listPrice: 12000,
      discountApplied: 0,
      finalAmount: 12000,
      paymentVerificationStatus: 'verified',
      paymentReference: 'SB-PAY-90125B',
      convertedBy: 'ai_assisted',
      convertedAt: new Date(now - 1 * dayMs),
    },
    {
      leadId: extraLeads[2]._id,
      productId: dataScienceProd._id,
      productName: dataScienceProd.name,
      listPrice: 10000,
      discountApplied: 0,
      finalAmount: 10000,
      paymentVerificationStatus: 'verified',
      paymentReference: 'SB-PAY-90126C',
      convertedBy: 'human_rep',
      convertedAt: new Date(now - 3 * dayMs),
    },
  ]);

  // Seed Follow-ups (including pending for Scenario 4 & Scenario 7 & overdue due-now for Nikhil)
  await FollowUp.create([
    {
      leadId: ananya._id,
      scheduledFor: new Date(now + 12 * 3600 * 1000),
      channel: 'in_app',
      reason: 'Confirm evening shift availability for Full Stack Development batch',
      context: 'Returning customer Ananya budgeted ₹12,000 and liked MERN capstone projects.',
      status: 'pending',
      createdBy: 'ai_agent',
    },
    {
      leadId: scenarioLeads[6]._id, // Arjun (Scenario 7)
      scheduledFor: new Date(now + 2 * 3600 * 1000),
      channel: 'in_app',
      reason: 'Check Data Science syllabus review',
      context: 'Will be cancelled immediately when Arjun requests opt-out.',
      status: 'pending',
      createdBy: 'ai_agent',
    },
    {
      leadId: extraLeads[4]._id, // Nikhil (due now)
      scheduledFor: new Date(now - 10 * 60 * 1000),
      channel: 'whatsapp_sim',
      reason: 'Follow up after parent discussion on Data Science (₹10,000)',
      context: 'Interested in Python + ML for final year project.',
      status: 'pending',
      createdBy: 'ai_agent',
    },
    {
      leadId: extraLeads[0]._id, // Sneha (already converted -> skipped/sent historical)
      scheduledFor: new Date(now - 3 * dayMs),
      channel: 'in_app',
      reason: 'Share AI & GenAI LangChain syllabus PDF',
      status: 'completed',
      executedAt: new Date(now - 3 * dayMs),
      notificationTitle: 'Simulated IN_APP Follow-up for Sneha Kulkarni',
      notificationBody: 'Shared syllabus details prior to enrollment.',
      createdBy: 'ai_agent',
    },
  ]);

  // Seed Human Escalation for Kabir (Scenario 3 seed preview)
  await Escalation.create({
    leadId: scenarioLeads[2]._id,
    reason: 'Requested 40% student discount on AI & GenAI Engineering (listed ₹15,000); outside 0% autonomous limit.',
    category: 'unauthorized_discount',
    priority: 'high',
    status: 'open',
    aiSummary: 'Kabir Mehta wants AI & GenAI Engineering immediately for campus placements but requested 40% discount (budget ₹9,000). AI explained ₹15,000 official fee & 3-month no-cost EMI and escalated.',
    assignedTo: repUser._id,
    assignedToName: repUser.name,
  });

  // Seed ToolExecutionLogs
  await ToolExecutionLog.create([
    {
      leadId: ananya._id,
      toolName: 'recommend_product',
      arguments: { requirements: { careerGoal: 'Full Stack MERN Developer', budget: 12000 } },
      status: 'success',
      result: { topRecommendation: 'Full Stack Development' },
      latencyMs: 42,
    },
    {
      leadId: ananya._id,
      toolName: 'qualify_lead',
      arguments: { leadId: ananya._id.toString() },
      status: 'success',
      result: { score: 86, temperature: 'hot' },
      latencyMs: 28,
    },
    {
      leadId: scenarioLeads[2]._id,
      toolName: 'escalate_to_human',
      arguments: { leadId: scenarioLeads[2]._id.toString(), category: 'unauthorized_discount' },
      status: 'success',
      result: { escalated: true },
      latencyMs: 35,
    },
  ]);

  // Generate initial Management Report
  await generateManagementReport({ type: 'daily_management', generatedBy: 'cron_scheduler' });

  console.log('[Seed] SkillBridge AI demo database seeded successfully!');
  console.log('[Seed] Login Admin: admin@skillbridge.academy / SkillBridge@2026');
  console.log('[Seed] Login Advisor: advisor@skillbridge.academy / Advisor@2026');

  if (closeConnection) {
    await disconnectDB();
  }
}

if (require.main === module) {
  seedDemoData()
    .then(() => process.exit(0))
    .catch((err) => {
      console.error('[Seed] Failed:', err);
      process.exit(1);
    });
}

module.exports = { seedDemoData };
