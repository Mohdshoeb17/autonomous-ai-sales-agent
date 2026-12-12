# API Documentation — SkillBridge AI

Base URL: `http://localhost:5000/api`
Authentication: `Authorization: Bearer <JWT_TOKEN>` (required on CRM/management routes; `/health`, `/auth/login`, `/auth/register`, `/products`, `/agent/start-session`, and `/agent/chat` support public/customer access).

## 1. Health & Auth
- `GET /health` — Service, MongoDB, and Gemini configuration status.
- `POST /auth/login` — `{ email, password }` → `{ token, user }`.
- `POST /auth/register` — `{ name, email, password, role? }` → `{ token, user }`.
- `GET /auth/me` — Current authenticated user.

## 2. Products & RAG Knowledge
- `GET /products` — List active courses.
- `GET /products/:id` — Detailed course specification.
- `POST /products` *(Auth)* — Create course & auto-index RAG chunks.
- `PUT /products/:id` *(Auth)* — Update course/pricing/curriculum & auto-reindex RAG chunks.
- `POST /products/reindex-all` *(Auth)* — Re-embed all active courses.
- `POST /products/search` — `{ query, topK, productId? }` → Semantic + hybrid RAG chunks.

## 3. Leads & Qualification
- `GET /leads` *(Auth)* — Filter by `search`, `temperature`, `status`, `productId`, `optedOut`, `page`, `limit`.
- `GET /leads/:id` *(Auth)* — Full lead 360° profile + conversations + follow-ups.
- `POST /leads` *(Auth)* — Create & auto-qualify lead.
- `PUT /leads/:id` *(Auth)* — Update profile/status & re-qualify.
- `POST /leads/:id/qualify` *(Auth)* — Trigger 6-signal qualification engine.
- `POST /leads/:id/notes` *(Auth)* — Add internal advisor note.
- `POST /leads/:id/opt-out` *(Auth)* — Immediately opt out & cancel pending follow-ups.
- `GET /leads/export` *(Auth)* — Download leads CSV.

## 4. AI Sales Agent & Tools
- `POST /agent/start-session` — `{ name?, email?, leadId? }` → Initializes or resumes customer memory session.
- `POST /agent/chat` — `{ leadId, sessionId?, message, simulateFailure? }` → Runs RAG + Gemini tool-calling turn + fallback resilience.
- `GET /agent/tools/logs` *(Auth)* — Audit log of all tool calls, validation errors, and policy blocks.
- `POST /agent/tools/invoke` *(Auth)* — Direct tool invocation for testing guardrails.

## 5. Follow-ups, Escalations & Sales
- `GET /followups` *(Auth)* — List follow-up queue.
- `POST /followups` *(Auth)* — Schedule manual follow-up (blocked if opted out or converted).
- `POST /followups/process-due` *(Auth)* — Execute due queue items with consent/conversion checks.
- `POST /followups/:id/retry` *(Auth)* — Retry failed follow-up.
- `GET /escalations` *(Auth)* — Human escalation queue.
- `POST /escalations/:id/accept` *(Auth)* — Claim escalation.
- `POST /escalations/:id/notes` *(Auth)* — Add advisor note.
- `PATCH /escalations/:id/resolve` *(Auth)* — Resolve & update lead status.
- `GET /sales` *(Auth)* / `POST /sales/verify-conversion` *(Auth)*.

## 6. Analytics, Reports, Evaluation & Settings
- `GET /analytics/overview` *(Auth)* — Real MongoDB KPIs, funnel, trends, sources, demand, objections, AI cost/latency.
- `GET /reports` *(Auth)* / `POST /reports/generate` *(Auth)* / `GET /reports/:id/download?format=md|json` *(Auth)*.
- `GET /evaluation/scenarios` *(Auth)* / `GET /evaluation/runs` *(Auth)* / `POST /evaluation/run` *(Auth)*.
- `GET /settings` *(Auth)* / `PUT /settings` *(Auth)*.
