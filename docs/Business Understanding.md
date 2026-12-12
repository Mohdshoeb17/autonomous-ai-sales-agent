# Business Understanding — SkillBridge Academy

## 1. Business & Product Offerings
**SkillBridge Academy** is a fictional B2C EdTech company offering cohort-based, mentor-supported online technical programs in India:

| Course | Listed Price | Duration | Target Outcomes |
|---|---|---|---|
| **Full Stack Development** | ₹12,000 | 16 Weeks | HTML, CSS, JS, React.js, Node.js/Express, MongoDB, 3 production capstone projects |
| **AI & GenAI Engineering** | ₹15,000 | 14 Weeks | Python, LLMs, Prompt Engineering, LangChain, RAG, AI app deployment |
| **Data Science** | ₹10,000 | 12 Weeks | Python, SQL, Statistics, Machine Learning, business Data Analytics |

## 2. Target Customer Segments
- **College Students:** Final-year B.Tech/BCA/B.Sc learners seeking real projects for campus placements.
- **Fresh Graduates:** Recent graduates bridging the gap between academic theory and SDE/Analyst interviews.
- **Working Professionals:** QA/Support/Ops engineers upskilling into Full Stack or GenAI engineering.
- **Career Switchers & Job Seekers:** Non-CS or early-career professionals needing structured accountability.

## 3. Existing Sales Journey Map (Manual vs. AI-Automated)

```mermaid
flowchart LR
    S1["1. Lead Capture\n(Web/Ad/Webinar)"] --> S2["2. Instant AI Discovery\n(Goal, Skills, Budget)"]
    S2 --> S3["3. Dynamic Qualification\n(6-Signal Score 0-100)"]
    S3 --> S4["4. Grounded Pitch & RAG\n(Curriculum & Verified Price)"]
    S4 --> S5{"5. Objection / Decision?"}
    S5 -->|Budget/Competitor/Time| S6["6a. Objection Logged +\nAutonomous Follow-up"]
    S5 -->|Unauthorized Discount/Complex| S6b["6b. Human Advisor Escalation"]
    S5 -->|Verified Checkout| S7["7. Verified Conversion +\nStop Follow-ups"]
    S6 --> S8["8. Daily Management Report"]
    S6b --> S8
    S7 --> S8
```

## 4. Customer Pain Points & Common Objections
| Pain Point / Objection | Underlying Root Cause | AI Strategy & Policy |
|---|---|---|
| *"Course is expensive / Insufficient budget"* | Upfront ₹10k–₹15k cashflow concern | Highlight 3-month no-cost EMI & 7-day refund policy; never invent discounts |
| *"I want a discount"* | Price anchoring / bargain expectation | Cite official fixed price; escalate requests above 0% policy limit to human rep |
| *"Comparing Udemy / Coursera / UpGrad / Scaler"* | Uncertainty about ROI vs cheap videos or expensive bootcamps | Cite verified competitor comparison chunks from RAG (mentor code reviews, 14–16 week focus) |
| *"Need time / Discuss with parents"* | Family financial sign-off required | Log objection, schedule consent-compliant follow-up with retained context |
| *"Don't trust online courses / Unsure fit"* | Fear of passive video courses with no guidance | Explain live mentor feedback, eligibility, and 7-day refund safety net |

## 5. Definition of Successful Conversion
A lead is marked **Converted (`Sale`)** ONLY when:
1. Selected course matches official catalog pricing (no unauthorized AI discounts).
2. A valid checkout/payment verification reference (`paymentReference`) is recorded (or approved by an authenticated human advisor).
3. All pending automated follow-ups for that lead are immediately halted (`skipped_converted`).

## 6. Where AI Creates Measurable Business Value
- **Zero-Wait Speed-to-Lead:** Engages inbound prospects 24/7 in <2 seconds instead of next-day callback lag.
- **Advisor Leverage:** Filters cold browsers (`<50`) from Hot leads (`80–100`), routing only high-leverage discount/complex cases to humans.
- **Zero Price Drift:** Grounded RAG + Zod backend tool guardrails eliminate unapproved discount promises.
- **Executive Feedback Loop:** Converts raw chat logs into daily structured management reports with actionable funnel recommendations.
