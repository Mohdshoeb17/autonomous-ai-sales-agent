# Sample Automated Management Report — SkillBridge AI
*(Exported from MongoDB `Report` engine via `report.service.js`)*

---

## 1. MEASURED DATA (Verified MongoDB Aggregations)

### Sales Performance
- **Total Leads:** 12
- **Qualified Leads:** 7
- **Hot Leads:** 4
- **Converted Leads:** 3
- **Conversion Rate:** 25%
- **Total Revenue:** ₹37,000
- **Average Lead Score:** 60.8 / 100

### Sales Dispositions
- **enrolled:** 3
- **nurturing:** 3
- **callback_scheduled:** 2
- **price_objection:** 2
- **competitor_evaluation:** 1
- **disqualified_budget:** 1

### Product Demand
- **Full Stack Development (₹12,000):** 4 interested | 1 converted | ₹12,000 revenue
- **AI & GenAI Engineering (₹15,000):** 4 interested | 1 converted | ₹15,000 revenue
- **Data Science (₹10,000):** 3 interested | 1 converted | ₹10,000 revenue

### Top Objections
- **want_discount:** 1
- **comparing_competitors:** 1
- **need_time:** 1
- **insufficient_budget:** 1
- **discuss_with_parents:** 1

### AI System Performance
- **Tool Execution Success Rate:** 100% (across valid tool operations; invalid IDs and unauthorized discounts blocked cleanly)
- **Automated Follow-up Queue:** Opted-out and converted leads automatically suppressed (`skipped_opt_out` / `skipped_converted`)

---

## 2. INTERPRETATION & STRATEGIC RECOMMENDATIONS

### What Happened
SkillBridge Academy tracks 12 active synthetic leads across three core programs, converting 3 leads (25% conversion rate) for ₹37,000 in verified revenue with an average qualification score of 60.8/100.

### Why It Happened
Demand is balanced between Full Stack Development and AI & GenAI Engineering. Mid-funnel friction stems primarily from pricing/discount objections (upfront ₹10k–₹15k cashflow concerns) and competitor comparisons (UpGrad, Coursera, Udemy).

### Follow-Up Recommendations
- Prioritize Hot leads (score ≥ 80) with pending follow-ups using tailored curriculum highlights and 3-month no-cost EMI breakdowns.
- Maintain strict cron suppression for opted-out and converted contacts.
- Route advisor callbacks within 24 hours for leads raising discount or competitor comparison objections.

### Business Next Steps
- Introduce 3-month no-cost EMI messaging earlier in discovery when budget gaps appear.
- Arm advisors with structured comparison sheets for escalated UpGrad/Scaler threads.
- Run the 32-scenario evaluation suite (`npm run eval`) whenever product pricing or qualification weights are updated.
