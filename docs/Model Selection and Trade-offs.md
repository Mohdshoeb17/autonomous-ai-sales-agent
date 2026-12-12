# Model Selection and Trade-offs

## 1. Primary Reasoning & Tool-Calling Model: `gemini-2.5-flash`
- **Why chosen:** Low latency (sub-2s typical turn), native structured `functionDeclarations` support for our 11 backend tools, strong instruction adherence for commercial guardrails, and highly favorable B2C EdTech unit economics (~$0.15/1M input tokens, ~$0.60/1M output tokens).
- **Trade-off vs. Pro/Reasoning models:** A heavier frontier model offers marginally stronger multi-step nuance on ambiguous prompts at 5–10x higher cost and +1.5s–3s latency. For 90%+ of B2C course advisory turns, Flash + strict backend Zod validation outperforms heavier models on speed and ROI, while complex edge cases escalate cleanly to human reps.

## 2. Fallback Model Chain: `gemini-2.0-flash` → `deterministic-resilient-fallback`
- **Model Fallback:** If `gemini-2.5-flash` hits a 429 rate limit or transient timeout, `agent.service.js` retries with backoff and falls over to `gemini-2.0-flash`.
- **Total Outage Fallback:** If the Gemini API key is missing, quota is exhausted, or network fails (Scenario 6), the platform drops into `deterministic-resilient-fallback`—preserving opt-out compliance, discount escalation, RAG price retrieval, and human escalation queue creation without crashing.

## 3. Embeddings & RAG: `@langchain/google-genai` (`text-embedding-004`) + Local Hybrid Vector Store
- **Why chosen:** Zero external vector DB infrastructure cost at prototype scale—embeddings are stored directly on `Product.knowledgeChunks` in MongoDB and scored with cosine similarity + keyword/synonym overlap.
- **Trade-off vs. Managed Pinecone:** Local MongoDB chunk vectors handle up to a few thousand course chunks in `<10ms`. When SkillBridge scales to 500+ courses or multi-tenant docs, the `rag.service.js` abstraction can swap to Pinecone (`PINECONE_API_KEY`) without changing controllers or prompts.
