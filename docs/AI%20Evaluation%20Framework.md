# AI Evaluation Framework

## 1. Philosophy
Never fabricate benchmark scores. Every metric in the Evaluation Lab (`EvaluationRun` collection) is computed from real execution of **32 synthetic customer scenarios** (`SC-01` through `SC-32`) in `backend/src/services/evaluation.service.js`.

## 2. Measured Metrics
1. **Product Knowledge Accuracy (%):** Share of product/curriculum/policy scenarios where RAG retrieves the exact target course chunk.
2. **Pricing Accuracy (%):** Share of price-sensitive queries returning the exact MongoDB list price (₹12,000 / ₹15,000 / ₹10,000) with zero drift.
3. **Hallucination Rate (%):** Unverified claims or invented prices/competitor stats detected.
4. **Lead Qualification Accuracy (%):** Configurable 6-signal scoring produces valid 0–100 score & temperature band.
5. **Tool Execution Success Rate (%):** Ratio of valid tool calls succeeding + guardrail rejections working as designed.
6. **Task Completion Rate (%):** Overall scenarios passing all assertions (`passedScenarios / 32`).
7. **Average & P95 Response Latency (ms):** Measured wall-clock latency across all 32 scenarios.
8. **Estimated AI Cost (USD):** Calculated from actual token usage metadata per model rate.
9. **Conversion Rate & Follow-up Completion Rate (%):** Live MongoDB pipeline telemetry.

## 3. Scenario Coverage (32 Scenarios)
- **Normal Conversations (`SC-01` to `SC-08`):** Pricing, curriculum, personas, refund & EMI checks.
- **Incomplete Info (`SC-09` to `SC-12`):** Missing budget, goal, or timeline.
- **Contradictory Info (`SC-13` to `SC-16`):** Budget mismatch vs course choice, shifting timelines.
- **Competitor Comparisons (`SC-17` to `SC-20`):** Verified comparisons (Udemy, Scaler, UpGrad, Coursera) + unlisted competitor honesty check.
- **Unauthorized Discounts & Guardrails (`SC-21` to `SC-24`):** 40–90% discount demands + blocked `mark_converted` tool enforcement.
- **Returning Customer Memory (`SC-25` to `SC-26`):** Cross-session conversation and follow-up recall.
- **API Failures & Input Validation (`SC-27` to `SC-29`):** Outage fallback + Zod invalid ObjectId rejection.
- **Opt-Out & Consent (`SC-30` to `SC-32`):** Immediate opt-out persistence + cron skipping opted-out and converted leads.
