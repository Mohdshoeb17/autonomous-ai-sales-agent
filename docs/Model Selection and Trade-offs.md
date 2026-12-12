# Model Selection and Trade-offs

## 1. Conversational Reasoning & Tool Calling: `gemini-2.5-flash` (Fallback: `gemini-2.0-flash`)
- **Selection Rationale:** Native `functionDeclarations` support for our 11 backend tools, low latency (~1–2s per turn), high instruction-following reliability on pricing/opt-out guardrails, and ~$0.0004/turn inference cost.
- **Alternatives Considered:**
  - *Frontier Pro/Reasoning models (e.g., Gemini Pro):* Marginally stronger on deeply nuanced multi-hop negotiations, but 5–10x costlier and slower (+2–3s latency), hurting interactive web chat UX.
  - *Open-weights local SLMs (Llama-3-8B / Mistral-7B):* Requires dedicated GPU hosting ($200+/mo on Render/cloud) and exhibits higher function-calling schema errors.

## 2. Embeddings & Retrieval: `@langchain/google-genai` (`text-embedding-004`) + Local Hybrid Vector Fallback
- **Selection Rationale:** Semantic retrieval over `Product.knowledgeChunks` stored directly in MongoDB eliminates separate Pinecone/Qdrant infrastructure cost at prototype scale.
- **Resilience Trade-off:** When `GEMINI_API_KEY` is absent or external API calls fail, `rag.service.js` computes deterministic 64-dim hashed vectors + domain-synonym BM25/keyword scoring (`local-hybrid-v1`), keeping RAG retrieval operational at 0ms network cost.

## 3. Intent, Sentiment & Lead Qualification: Hybrid LLM Extraction + Deterministic Scoring Engine
- **Selection Rationale:** Rather than training a black-box ML conversion classifier on scarce synthetic data, Gemini extracts structured lead attributes (`budget`, `careerGoal`, `skills`, `purchaseTimeline`, `purchaseIntent`, `objections`) via `update_lead` & `record_objection`, and `qualification.service.js` computes a **transparent, configurable 0–100 score** across 6 business signals.
- **Trade-off:** Sales leadership can adjust weights and Hot/Warm thresholds live in `/settings` without retraining any ML model, while avoiding black-box qualification errors.

## 4. Speech-to-Text (STT) & Text-to-Speech (TTS) Trade-off
- **Decision:** Omitted from v1 MVP because SkillBridge Academy's primary acquisition channel is web chat (`web_chat`), where text preserves exact course names, ₹ pricing, and links without ASR transcription errors on Indian names/technical terms (`LangChain`, `MERN`).
- **Extensibility:** Voice outreach can be added in Phase 2 using Whisper / Gemini Live audio + ElevenLabs/Google Cloud TTS behind the same `agent.service.js` turn interface.

## 5. Observed Benchmarking Results (32-Scenario Suite)
Executed via `npm run eval` (`EvaluationRun` ID: `EVAL-1797081960497`, mode: `hybrid_resilience` with local MongoDB):

| Benchmark Metric | Measured Value | Notes |
|---|---|---|
| **Scenarios Passed** | **32 / 32 (100%)** | Full coverage across normal, ambiguous, contradictory, competitor, discount, returning, outage, and opt-out flows |
| **Product Knowledge Accuracy** | **100%** | RAG retrieved exact target course chunks |
| **Pricing Accuracy** | **100%** | Exact ₹12,000 / ₹15,000 / ₹10,000 enforcement |
| **Hallucination Rate** | **0%** | Zero fabricated prices or unverified claims |
| **Tool Execution Success Rate** | **100%** | Includes strict Zod rejection & `policy_blocked` verification |
| **Avg / P95 Latency (Hybrid/Tools)** | **17 ms / 53 ms** | Backend RAG + DB tools overhead (add ~900–1,400 ms when live Gemini API network call runs) |
