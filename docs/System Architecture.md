# SkillBridge AI – System Architecture, Database Schema, API Design & 5-Day Plan

## 1. Executive Summary
**SkillBridge AI** is an autonomous, end-to-end AI sales automation and CRM platform built for **SkillBridge Academy** (a fictional EdTech company selling Full Stack Development at ₹12,000, AI & GenAI Engineering at ₹15,000, and Data Science at ₹10,000). The architecture cleanly separates **LLM reasoning** (Google Gemini with native function calling and LangChain RAG) from **deterministic backend validation and business rules** (pricing integrity, discount authorization limits, consent/opt-out enforcement, and lead qualification scoring).

---

## 2. System Architecture

```mermaid
flowchart TB
    subgraph Client["Frontend (React + Vite + Tailwind CSS + Recharts)"]
        UI_Chat["AI Sales Chat & Tool Inspector"]
        UI_Dash["Sales & Analytics Dashboard"]
        UI_Leads["Leads Management & Lead Details"]
        UI_Prod["Product Knowledge & RAG Manager"]
        UI_Follow["Follow-ups & Escalation Queue"]
        UI_Eval["Reports & AI Evaluation Lab"]
        UI_Set["Configurable Scoring & Policy Settings"]
    end

    subgraph API["Backend API Layer (Node.js + Express.js)"]
        AuthMW["JWT Auth & RBAC Middleware"]
        Controllers["Thin REST Controllers"]
        Validators["Zod Payload & Tool-Arg Validators"]
    end

    subgraph Services["Domain & AI Services"]
        AgentSvc["Gemini Autonomous Sales Agent\n(Retry, Timeout, Fallback, Memory)"]
        ToolsSvc["11 Verified Backend Tools\n+ ToolExecutionLog"]
        RAGSvc["LangChain RAG Service\n(Gemini Embeddings + Local Vector Store + Hybrid Fallback)"]
        QualSvc["Configurable 6-Signal\nLead Qualification Engine (0-100)"]
        FollowSvc["Autonomous Follow-up Queue\n& Opt-Out Guardrails"]
        EscSvc["Human Escalation Service"]
        ReportSvc["Automated Daily Management\nReport Engine"]
        EvalSvc["30+ Scenario AI Evaluation Runner"]
    end

    subgraph Automation["Background Schedulers (node-cron)"]
        CronFollow["Follow-Up Queue Processor\n(Every minute / configurable)"]
        CronReport["Daily Management Report Generator\n(Daily 23:55 / on-demand)"]
    end

    subgraph Data["Persistence & External AI"]
        Mongo[(MongoDB + Mongoose)]
        Gemini["Google Gemini API\n(Reasoning, Tool Calling, Embeddings)"]
    end

    Client -->|Axios REST + JWT| API
    API --> Services
    Automation --> FollowSvc
    Automation --> ReportSvc
    Services --> Mongo
    AgentSvc -->|Function Calling| Gemini
    RAGSvc -->|Embeddings| Gemini
    AgentSvc --> ToolsSvc
    AgentSvc --> RAGSvc
    ToolsSvc --> QualSvc
    ToolsSvc --> FollowSvc
    ToolsSvc --> EscSvc
```

---

## 3. Agent Decision & Guardrail Flow

```mermaid
sequenceDiagram
    actor Customer
    participant ChatUI as AI Sales Chat
    participant Agent as AgentService
    participant Memory as MongoDB Memory
    participant RAG as LangChain RAG
    participant Gemini as Google Gemini API
    participant Tools as ToolExecutor (Validated)

    Customer->>ChatUI: Sends message
    ChatUI->>Agent: POST /api/agent/chat
    Agent->>Memory: Load Lead, Conversation History, Objections, Pending Follow-ups
    Agent->>RAG: Semantic + Hybrid Search for relevant Product Knowledge
    RAG-->>Agent: Verified Product Chunks (Price, Curriculum, Policies)
    Agent->>Gemini: System Prompt + Separate Customer Memory + RAG Context + 11 Tool Declarations
    loop Tool Execution Loop (Max 5 iterations)
        Gemini-->>Agent: FunctionCall (e.g. qualify_lead, recommend_product, schedule_followup)
        Agent->>Tools: Validate args with Zod & check business policies
        alt Unauthorized Discount or Policy Violation
            Tools-->>Agent: Rejected / Escalate required
        else Valid Operation
            Tools->>Memory: Persist state + ToolExecutionLog
            Tools-->>Agent: Structured tool result
        end
        Agent->>Gemini: Send FunctionResponse
    end
    Gemini-->>Agent: Final grounded natural-language reply
    Agent->>Memory: Persist assistant message, latency, token cost
    Agent-->>ChatUI: Reply + Tool Logs + RAG Citations + Updated Lead State
```

---

## 4. Database Schema (MongoDB + Mongoose)

| Collection | Key Fields | Purpose |
|---|---|---|
| **users** | `name`, `email`, `passwordHash`, `role` (`admin` \| `sales_rep`), `isActive` | Authenticated CRM & dashboard access |
| **products** | `name`, `slug`, `category`, `price`, `currency`, `description`, `features[]`, `curriculum[]`, `duration`, `eligibility`, `benefits[]`, `faqs[]`, `policies`, `discountPolicy` (`maxPercent`, `requiresApproval`), `competitorComparisons[]`, `knowledgeChunks[]` (`chunkText`, `embedding[]`) | Dynamic product catalog & RAG vector storage editable without touching code |
| **leads** | `name`, `email`, `phone` (synthetic), `source`, `interestedProductId`, `budget`, `careerGoal`, `skills[]`, `experienceLevel`, `purchaseTimeline`, `score` (0–100), `temperature` (`hot`\|`warm`\|`cold`), `qualificationBreakdown` (6 signals), `qualificationReason`, `status` (`new`\|`contacted`\|`qualified`\|`negotiating`\|`escalated`\|`converted`\|`lost`\|`opted_out`), `purchaseIntent`, `objections[]`, `aiSummary`, `internalNotes[]`, `consent` (`marketingAllowed`, `optedOut`, `optedOutAt`, `preferredChannel`), `lastInteractionAt`, `nextFollowUpAt`, `assignedTo`, `isSynthetic` | Single source of truth for CRM pipeline & qualification |
| **conversations** | `leadId`, `sessionId`, `channel`, `status`, `messages[]` (`role`, `content`, `toolCalls[]`, `ragSources[]`, `latencyMs`, `tokensUsed`, `estimatedCostUsd`, `timestamp`), `memorySnapshot` (`preferences`, `recommendedProducts`, `summary`) | Persistent multi-session customer memory |
| **toolexecutionlogs** | `conversationId`, `leadId`, `toolName`, `arguments`, `status` (`success`\|`validation_error`\|`policy_blocked`\|`failed`), `result`, `errorDetails`, `latencyMs`, `createdAt` | Full auditability of every AI tool invocation |
| **followups** | `leadId`, `conversationId`, `scheduledFor`, `channel` (`in_app`\|`email_sim`\|`whatsapp_sim`), `reason`, `context`, `status` (`pending`\|`processing`\|`sent`\|`completed`\|`cancelled`\|`failed`\|`skipped_opt_out`), `retryCount`, `maxRetries`, `nextRetryAt`, `notificationBody`, `createdBy` | Autonomous follow-up queue & simulated notifications |
| **escalations** | `leadId`, `conversationId`, `reason`, `category`, `priority`, `status` (`open`\|`accepted`\|`resolved`), `aiSummary`, `assignedTo`, `internalNotes[]`, `resolvedAt` | Human handoff queue for reps |
| **sales** | `leadId`, `productId`, `listPrice`, `discountApplied`, `finalAmount`, `paymentVerificationStatus` (`verified`\|`pending_manual`), `paymentReference`, `convertedBy`, `convertedAt` | Verified revenue & conversion tracking |
| **reports** | `type` (`daily_management`\|`on_demand`), `periodStart`, `periodEnd`, `measuredData` (funnel, revenue, demand, objections, AI metrics), `aiInterpretation` (`whatHappened`, `whyItHappened`, `nextActions[]`), `generatedBy` | Automated daily & on-demand management reports |
| **evaluationruns** | `runId`, `modelUsed`, `totalScenarios`, `passedScenarios`, `metrics` (11 measured KPIs), `scenarioResults[]`, `executedAt` | Reproducible 30+ scenario evaluation benchmarks |
| **settings** | `key` (`global`), `scoringWeights` (6 signals summing to 100), `temperatureThresholds` (`hotMin`, `warmMin`), `discountPolicy` (`maxAutonomousPercent`), `aiConfig` (`primaryModel`, `fallbackModels`, `timeoutMs`, `maxRetries`), `followupConfig` (`defaultDelayHours`, `maxRetries`, `cronEnabled`) | Zero-code business & scoring configuration |

---

## 5. REST API Design

- **Auth (`/api/auth`)**: `POST /login`, `POST /register`, `GET /me`
- **Products (`/api/products`)**: `GET /`, `GET /:id`, `POST /`, `PUT /:id`, `DELETE /:id`, `POST /:id/reindex`, `POST /search` (RAG semantic test endpoint)
- **Leads (`/api/leads`)**: `GET /` (filter/search/paginate), `GET /:id`, `POST /`, `PUT /:id`, `PATCH /:id/status`, `POST /:id/notes`, `POST /:id/qualify`, `POST /:id/opt-out`, `GET /export`
- **Conversations (`/api/conversations`)**: `GET /lead/:leadId`, `GET /:id`, `POST /session`
- **AI Agent (`/api/agent`)**: `POST /chat` (autonomous agent turn), `GET /tools/logs` (tool execution audit logs)
- **Follow-ups (`/api/followups`)**: `GET /`, `POST /`, `PATCH /:id/status`, `POST /process-due` (manual trigger + cron target), `POST /:id/retry`
- **Escalations (`/api/escalations`)**: `GET /`, `POST /:id/accept`, `POST /:id/notes`, `PATCH /:id/resolve`
- **Sales (`/api/sales`)**: `GET /`, `POST /verify-conversion`
- **Analytics (`/api/analytics`)**: `GET /overview` (all KPIs + funnel + trends + sources + demand + objections + AI cost/latency)
- **Reports (`/api/reports`)**: `GET /`, `GET /:id`, `POST /generate`, `GET /:id/download`
- **Evaluation (`/api/evaluation`)**: `GET /runs`, `GET /scenarios`, `POST /run`
- **Settings (`/api/settings`)**: `GET /`, `PUT /`

---

## 6. Five-Day Implementation Plan

| Day | Phase | Deliverables & Verification |
|---|---|---|
| **Day 1** | **Architecture & Core Backend** | Project setup, MongoDB schemas, JWT auth, Settings, Products CRUD, Leads CRUD, Conversations persistence, Demo Seeder, API smoke tests. |
| **Day 2** | **AI Sales Agent, RAG & Tool Calling** | LangChain + Gemini Embeddings RAG pipeline, 11 Zod-validated tools with ToolExecutionLog, 6-signal Lead Qualification Engine, Gemini Agent loop with retry/timeout/fallback, objection handling & pricing guardrails. |
| **Day 3** | **Frontend SaaS CRM & Live AI Chat** | React + Vite + Tailwind layout, Login, Dashboard (KPIs + 6 Recharts visualizations), AI Sales Chat with Tool Inspector & Memory panel, Leads Management & Lead Details, Products & Settings. |
| **Day 4** | **Automation, Escalations & Reporting** | `node-cron` Follow-up scheduler with retry, consent & opt-out enforcement, Human Escalation Queue, Daily & On-Demand Management Report Engine (measured vs AI insights) + download. |
| **Day 5** | **Evaluation, 7 Scenarios, QA & Docs** | 30+ scenario Evaluation Suite, end-to-end verification of all 7 mandatory scenarios (including Gemini API failure recovery & opt-out), all 9 markdown docs, deployment readiness check. |
