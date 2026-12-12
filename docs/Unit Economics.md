# Unit Economics — SkillBridge AI

## 1. Transparent Pricing & Token Assumptions
- **Primary Model:** `gemini-2.5-flash` ($0.15 / 1M input tokens, $0.60 / 1M output tokens)
- **Average Interaction Turn:**
  - System Prompt + Separate Customer Memory + Top-5 RAG Chunks + History: **~1,400 input tokens**
  - Tool declaration overhead + 1 tool round-trip: **~400 additional input tokens** (Total: **~1,800 input tokens**)
  - Assistant reply + tool call args: **~220 output tokens**
- **INR Conversion Assumption:** 1 USD = ₹85.00

## 2. Estimated AI Cost per Interaction
- Input cost per turn: `(1,800 / 1,000,000) × $0.15 = $0.000270`
- Output cost per turn: `(220 / 1,000,000) × $0.60 = $0.000132`
- **Total Cost per Turn:** **$0.000402 (~₹0.034 per turn)**
- **Average Sales Conversation (6 turns):** **~$0.0024 (~₹0.21 per lead conversation)**

## 3. Estimated AI Cost per Conversion
Assuming a conservative **5%–10% lead-to-enrollment conversion rate** (10 to 20 AI-handled leads per conversion, plus 1 follow-up/report summary generation):
- At **10% conversion (10 leads):** `10 × $0.0024 = $0.024` (**~₹2.05 per conversion**)
- At **5% conversion (20 leads):** `20 × $0.0024 = $0.048` (**~₹4.10 per conversion**)
- **Average Course Ticket (AOV):** ₹12,333 (average of ₹10,000, ₹12,000, ₹15,000)
- **AI Inference Cost as % of Revenue:** **< 0.04% of AOV**

## 4. Infrastructure & Scaling Assumptions (Monthly at 5,000 Leads/Month)
- Gemini API (5,000 leads × 6 turns): **~$12 / month**
- MongoDB Atlas M0/M2 + Render Starter + Vercel Hobby/Pro: **$0–$27 / month**
- **Net Margin Impact:** Replaces manual Tier-1 qualification calls while escalating only high-leverage discount/complex edge cases (~10–15% of leads) to human sales reps.
