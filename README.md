# SkillBridge AI – Autonomous AI Sales Agent & CRM Platform

**SkillBridge AI** is a production-style, end-to-end autonomous AI sales platform built for **SkillBridge Academy** (a fictional EdTech company). It automates the complete B2C EdTech sales lifecycle—from lead capture and multi-turn conversational qualification to LangChain RAG product grounding, objection handling, discount/payment guardrails, `node-cron` follow-up automation, human handoff, management reporting, and 32-scenario AI evaluation.

---

## Core Tech Stack (Strict Compliance)
- **Frontend:** React.js 18, Vite, Tailwind CSS, Recharts, React Router, Axios
- **Backend:** Node.js, Express.js, Zod validation, JWT + bcryptjs authentication
- **Database:** MongoDB + Mongoose
- **AI & RAG:** Google Gemini API (`@google/generative-ai`) with native Function Calling + LangChain (`@langchain/core`, `@langchain/google-genai`) semantic + hybrid vector retrieval
- **Automation:** `node-cron` background follow-up queue & daily management report generator

---

## Products (Synthetic Catalog)
1. **Full Stack Development** — ₹12,000 (HTML, CSS, JS, React.js, Node.js, Express, MongoDB, Real-world projects)
2. **AI & GenAI Engineering** — ₹15,000 (Python, LLMs, Prompt Engineering, LangChain, RAG, AI Application Development)
3. **Data Science** — ₹10,000 (Python, SQL, Statistics, Machine Learning, Data Analytics)

---

## Project Structure
```text
skillbridge-ai/
├── backend/
│   ├── src/
│   │   ├── config/        # env, MongoDB connection
│   │   ├── controllers/   # thin HTTP controllers
│   │   ├── middleware/    # JWT auth, validation, error handling
│   │   ├── models/        # 11 Mongoose schemas
│   │   ├── routes/        # modular REST API routes
│   │   ├── seeds/         # demo data & 7-scenario seeder + eval CLI
│   │   └── services/      # agent, 11 tools, RAG, qualification, follow-ups, reports, eval
│   └── tests/             # API + 7 mandatory scenarios integration tests
├── frontend/
│   └── src/
│       ├── api/           # Axios JWT client
│       ├── components/    # SaaS layout, badges, KPI cards
│       ├── context/       # AuthContext, ToastContext
│       └── pages/         # Dashboard, AI Chat, Leads, Lead Details, Products, Follow-ups, Analytics, Evaluation, Reports, Settings, Login
└── docs/                  # 8 architecture, business, economics, evaluation & deployment guides
```

---

## Exact Commands to Run Locally

### 1. Prerequisites
- Node.js v20+ / v22+
- MongoDB Server running locally on `127.0.0.1:27017` (or MongoDB Atlas URI in `backend/.env`)

### 2. Configure Environment Variables
Copy `backend/.env.example` to `backend/.env` and set your `GEMINI_API_KEY` and `JWT_SECRET`:
```bash
cd backend
cp .env.example .env
```

### 3. Install Dependencies & Seed Synthetic Demo Data
```bash
cd backend
npm install
npm run seed
```
Seeded demo credentials:
- **Admin:** `admin@skillbridge.academy` / `SkillBridge@2026`
- **Advisor:** `advisor@skillbridge.academy` / `Advisor@2026`

### 4. Start Backend & Frontend
```bash
# Terminal 1 (Backend on :5000)
cd backend
npm run dev

# Terminal 2 (Frontend on :5173)
cd frontend
npm install
npm run dev
```

### 5. Run Tests & AI Evaluation Suite
```bash
cd backend
npm test
npm run eval
```

---

## Documentation Index
- [Business Understanding](docs/Business%20Understanding.md)
- [System Architecture](docs/System%20Architecture.md)
- [Model Selection and Trade-offs](docs/Model%20Selection%20and%20Trade-offs.md)
- [AI Evaluation Framework](docs/AI%20Evaluation%20Framework.md)
- [Unit Economics](docs/Unit%20Economics.md)
- [Known Limitations](docs/Known%20Limitations.md)
- [Deployment Guide](docs/Deployment%20Guide.md)
- [API Documentation](docs/API%20Documentation.md)
