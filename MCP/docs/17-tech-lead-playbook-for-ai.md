# Module 17: Tech lead playbook for AI

> **Why this matters for you:** As a tech lead you already pick projects, write RFCs, size teams and run incidents. AI changes the inputs to every one of those decisions: outputs are probabilistic, costs scale with tokens, quality must be measured statistically, and regulation is moving. This module is the operating manual for leading AI work, and the source of your answers in leadership and behavioural interview rounds.
> **Time:** 5-7 hours | **Prerequisites:** [Module 13: Evals](13-evaluation-and-observability.md), [Module 14: Security and responsible AI](14-ai-security-guardrails-and-responsible-ai.md), [Module 15: LLMOps](15-llmops-and-production-architecture.md), [Module 16: AI system design interviews](16-ai-system-design-interviews.md)

## Learning goals

After this module you can:

- Find, score and prioritise AI use cases, and decide whether an error rate is acceptable for a given workflow.
- Write an AI design doc (RFC) that covers evals, risks, cost and rollout, using the template here.
- Make build vs buy vs partner decisions and estimate ROI and total cost of ownership with a worked model.
- Plan for the prototype-to-production gap with a POC, pilot and GA roadmap and explicit exit criteria.
- Set quality bars and SLAs for non-deterministic systems and explain them to product and business leaders.
- Build, upskill and hire an AI team, and set engineering practices (evals-first, prompt reviews, model upgrades).
- Run AI governance (usage policy, risk review, model inventory) with working knowledge of the EU AI Act, GDPR and SOC 2.
- Answer behavioural and leadership questions with STAR stories adapted to AI.

## The big picture

```mermaid
flowchart LR
    A["Discover use cases"] --> B["Prioritise: value vs feasibility, error tolerance"]
    B --> C["Design doc / RFC + risk review"]
    C --> D["Build vs buy vs partner"]
    D --> E["POC: prove it can work"]
    E --> F["Pilot: prove it works for real users"]
    F --> G["GA: prove it works at scale, safely, affordably"]
    G --> H["Operate: evals, incidents, upgrades, cost"]
    H -->|"feedback, new use cases"| A
    GOV["Governance: policy, inventory, compliance"] -.-> C
    GOV -.-> G
    TEAM["Team, skills, practices"] -.-> E
    TEAM -.-> H
```

- AI initiatives fail far more often from **wrong problem choice, missing evaluation and unplanned production work** than from model weakness.
- The lifecycle looks like normal product delivery, but each gate needs AI-specific evidence: eval results, error analysis, cost per outcome, safety review.
- Governance is not a final checkbox; it shapes which use cases you pick and how you design them.
- The team you build and the practices you set (evals-first, versioned prompts, model upgrade process) determine whether you can sustain the system after launch.
- Your job as tech lead: turn hype into a portfolio of small, measurable bets, and kill the ones that do not work quickly.

---

## 1. Finding and prioritising AI use cases

### 1.1 Where good use cases come from

**In one line:** good AI use cases are painful, frequent, language-heavy workflows where a partly-correct draft still saves time.

**Analogy:** like picking what to cache: you look for hot paths with high repetition and tolerance for slight staleness, not every endpoint.

**How it works:**
1. Interview users and operations teams: where do people read, write, search, summarise, classify or copy-paste between systems?
2. Mine data: ticket categories, search logs with no clicks, time spent per workflow step, backlog of manual reviews.
3. Write each candidate as "For <user>, AI does <task> so that <outcome>, measured by <metric>".
4. Score on value and feasibility (section 1.2) and on error tolerance (section 1.3).

**Example candidates for a mid-size company:**
- Support: draft replies for agents (assist) vs full self-service agent (automate).
- Engineering: PR review bot, incident summaries, test generation.
- Finance: invoice extraction.
- Sales: call summaries into CRM.
- HR: policy Q&A assistant (low risk) vs CV screening (high risk, regulated in the EU).

**In production:** the best first projects are **internal, assistive and measurable**: humans stay in control, data is yours, and you learn evals and operations before you face customers.

### 1.2 Value vs feasibility matrix

```mermaid
flowchart TD
    subgraph HV["High value"]
        direction LR
        Q2["Invest and de-risk (low feasibility)<br/>Autonomous refunds<br/>Text-to-SQL for executives"]
        Q1["Do now (high feasibility)<br/>Support reply drafts<br/>Invoice extraction"]
    end
    subgraph LV["Low value"]
        direction LR
        Q3["Avoid (low feasibility)<br/>CV screening without compliance work"]
        Q4["Quick wins (high feasibility)<br/>Meeting summaries"]
    end
    HV --- LV
```

- **Value:** hours saved x volume, revenue impact, risk reduction, customer experience. Put a number on it, even rough.
- **Feasibility:** data availability and quality, error tolerance, integration complexity, latency and cost fit, regulatory risk, team skills.
- **Scoring sheet (1-5 each):** volume, time per task, measurable outcome, data readiness, error tolerance, integration effort (inverse), regulatory risk (inverse). Weight value and feasibility equally to start.
- Pick 1-2 "do now" items and at most one "invest and de-risk". Avoid starting five POCs at once.

### 1.3 "Is the error rate acceptable?"

**In one line:** the question is not "is the model accurate?" but "what does an error cost here, who catches it, and is that better than today?"

**How it works:**
1. Measure the **current process error rate** (humans make errors too; manual data entry often has a measurable error rate).
2. Estimate the **cost of each error type**: a wrong meeting summary costs little; a wrong refund costs money; a wrong medical summary can cause harm.
3. Ask **who catches errors**: the user (assistive), a reviewer (human in the loop), or nobody (full automation).
4. Compute expected cost: `error_rate x cost_per_error x volume` versus today.

| Task | Typical tolerance | Pattern |
|------|-------------------|---------|
| Draft email or summary for a human to edit | High | Assist, human always reviews |
| Internal Q&A with citations | Medium | Assist, user verifies via citations |
| Invoice field extraction feeding ERP | Low after review | Automate with confidence thresholds plus review queue |
| Refunds, account changes | Very low | Automate within hard limits, approval above |
| Credit, hiring, medical decisions | Very low, regulated | Decision support only, human decides, compliance review |

### 1.4 Human-in-the-loop design

**In one line:** design where the human sits (before, during or after the AI step) based on risk and volume.

**Patterns:**
- **Human does, AI assists:** AI suggests, human decides every time (support reply drafts, code suggestions).
- **AI does, human approves:** AI prepares the action, human clicks approve (refund above limit, production rollback).
- **AI does, human samples:** AI acts automatically; humans audit a sample and handle exceptions (invoice auto-posting with 1% audit).
- **AI does, human handles escalations:** AI handles routine, routes uncertain cases (support agent handoff).

**Design rules:**
- Make review fast: show sources, highlight uncertain fields, one-click accept or edit.
- Watch for **automation bias**: reviewers rubber-stamp when AI is usually right. Counter it with spot checks, occasional known-bad test items and review metrics (time per review, override rate).
- Capture every human correction as data for evals and training.

---

## 2. Writing an AI design doc / RFC

### 2.1 What is different about an AI RFC

- It must include an **evaluation plan** as concretely as a test plan, with a golden set and a release gate.
- It must state the **acceptable error rate** and what happens on errors.
- It must include **cost per request and per month**, with assumptions.
- It must include a **risk and compliance section**: data classification, provider terms, regulation, abuse cases.
- It must describe **model and prompt versioning** and the upgrade process.

### 2.2 Template

```text
Title: <Feature> AI design doc            Status: Draft | In review | Approved
Owner: <tech lead>    Reviewers: <eng, product, security, legal/privacy, data>

1. Summary (5 lines)
   Problem, proposed solution, expected impact, key risk, decision needed.

2. Problem and users
   Who, current workflow, pain, volume, current error rate and cost.

3. Goals, non-goals and success metrics
   Quality metric + target, business metric + target, operational metric (latency, cost) + target.
   Non-goals (what this will NOT do in v1).

4. Is AI needed? Alternatives considered
   Rules, search, classic ML, buy a product. Why the chosen approach wins.

5. Proposed design
   Architecture diagram (online + offline), data sources, retrieval, tools, model tier(s),
   prompt strategy, structured outputs, human-in-the-loop points.

6. Data
   Sources, owners, quality, classification (PII?), retention, licensing, consent.

7. Evaluation plan
   Golden set (size, source, labelling), metrics, judges and their calibration,
   release gates (e.g. correctness >= 85%, zero ACL leaks), online metrics, A/B plan.

8. Safety, security and compliance
   Threat model (prompt injection, data leakage, tool misuse), guardrails, permissions,
   regulatory classification (e.g. EU AI Act risk tier), DPIA needed?, provider terms.

9. Cost and capacity
   Tokens per request, volume, monthly cost range, infra, people. Levers if over budget.

10. Rollout plan
   POC -> pilot -> GA, exit criteria per phase, feature flags, kill switch, fallback.

11. Operations
   Observability, on-call, SLOs (incl. quality SLOs), incident playbook, model upgrade process.

12. Risks and open questions
   Top 5 risks with mitigations; decisions needed from reviewers.

Appendix: example inputs/outputs, error analysis from the prototype, prompt v0.
```

### 2.3 Review tips

- Attach **20-50 real examples of prototype outputs, including failures**. Reviewers learn more from examples than from architecture diagrams.
- Have security and privacy review early (week 1-2), not the week before launch.
- Keep a decision log: model choice, provider, why. You will be asked in six months.

---

## 3. Build vs buy vs partner

### 3.1 The options

| Option | What it means | Good when |
|--------|---------------|-----------|
| Buy a SaaS product | A finished AI product (support bot, code review, enterprise search) | Common use case, standard data sources, speed matters, not a differentiator |
| Build on hosted model APIs | Your code + provider models | Custom workflow or UX, your data and systems are the differentiator |
| Build on open-weight models | Self-host or managed hosting of open models | Data cannot leave your environment, high steady volume, need control or fine-tuning |
| Build on a cloud AI platform | Managed models, vector search, agents from your cloud provider | You want enterprise controls and integration with your existing cloud |
| Partner | Consultancy or vendor co-builds | You lack skills now and need to move fast, with knowledge transfer |

### 3.2 Decision criteria

1. **Differentiation:** is this core to your product or a commodity? Buy commodity, build differentiators.
2. **Data and compliance:** where can data go? Does the vendor offer zero retention, no training on your data, region choice, DPA, SOC 2 Type II report?
3. **Quality on your data:** run a bake-off on your golden set. Vendor demos use their best examples.
4. **Integration depth:** connectors, identity and permissions, your internal systems.
5. **Total cost of ownership:** licence or tokens + infra + people + evals + maintenance over 2-3 years.
6. **Time to value:** weeks (buy) vs months (build).
7. **Control and lock-in:** can you export data, prompts, evals, fine-tuned weights? Can you switch models?
8. **Team capability:** can you operate GPUs, run evals, respond to incidents?

### 3.3 Practical guidance

- The common winning pattern: **buy the commodity layers** (models via API, observability tools, maybe a gateway), **build the differentiating layers** (your workflow, retrieval over your data, tools into your systems, evals).
- Revisit decisions every 6-12 months; the market moves fast, and a build may become a buy (or the reverse when a product stalls).
- When buying, insist on a time-boxed pilot with your data and your metrics written into the contract terms where possible.

---

## 4. Estimating ROI and total cost of ownership

### 4.1 Cost components

- **Model usage:** tokens (input, cached input, output, reasoning tokens), embeddings, batch vs real-time pricing. Or GPUs if self-hosting (including idle time).
- **Infrastructure:** vector database or search cluster, gateway, storage, observability, queues.
- **People:** engineers, product, data and eval work, security and legal reviews. Usually the largest line.
- **Evaluation and labelling:** building golden sets, human review, LLM-judge costs, red teaming.
- **Human-in-the-loop operations:** reviewers, escalation handling.
- **Maintenance:** model upgrades and deprecations, prompt regressions, data pipeline upkeep, vendor changes. Plan about 20-30% of the build effort per year as a rough rule of thumb.

### 4.2 Worked example: support assistant (all numbers illustrative)

**Assumptions** (get the real ones from finance and operations):
- 100,000 support conversations/month.
- Fully loaded human cost per handled conversation: $6 (illustrative).
- AI resolves 35% end-to-end (containment), measured as resolved without re-contact in 7 days.
- Token cost about $0.08 per AI-handled conversation (illustrative, from a capacity estimate like Module 16, Design 2, after optimisation).

**Monthly benefit:**
- 35,000 conversations x $6 = **$210,000**.

**Monthly run cost:**
- Tokens: 100,000 conversations touched x $0.08 = $8,000.
- Infra (vector store, gateway, observability): $5,000.
- Team to run and improve: 5 FTE x $15,000 loaded = $75,000.
- QA sampling: 2% of conversations x 5 minutes = about 170 hours = about $5,000.
- Eval and labelling: $5,000.
- Vendor licences (observability, guardrails): $10,000.
- **Total: about $108,000/month.**

**Net:** $210,000 - $108,000 = **about $102,000/month**.

**One-off build:** 6 months x 5 FTE x $15,000 = $450,000. **Payback** = 450,000 / 102,000 = about 4.4 months after GA.

**Sensitivity (the slide that matters):**

| Containment | Monthly benefit | Net per month | Payback on $450k |
|-------------|-----------------|---------------|------------------|
| 20% | $120,000 | $12,000 | about 37 months |
| 35% | $210,000 | $102,000 | about 4.4 months |
| 50% | $300,000 | $192,000 | about 2.3 months |

- Lesson: **tokens are 7% of run cost here; people dominate**. ROI is most sensitive to the real resolution rate, so measure it honestly (re-contact rate, not "conversation ended").
- Also count non-financial value (24x7 coverage, faster first response) and risks (CSAT drop, brand incidents).

### 4.3 How to present ROI

- Show a range (pessimistic, expected, optimistic), not one number.
- State which assumption you will validate in the pilot (here: containment rate).
- Define a kill criterion: "If pilot containment is below 20% after 8 weeks of iteration, we stop or pivot to agent-assist."

---

## 5. The prototype-to-production gap

### 5.1 Why demos lie

**In one line:** a demo shows that something can work on chosen examples; production must work on all inputs, all the time, safely and affordably.

**Analogy:** like the difference between a working Spring Boot endpoint on your laptop and a service with auth, retries, monitoring, on-call, capacity planning and a migration plan.

- Demos use happy-path inputs; real users bring typos, ambiguity, other languages, adversarial prompts and edge cases.
- An 80% success rate feels magical in a demo; at 100,000 requests/day it is 20,000 failures a day.
- Moving from 80% to 95% often takes longer than going from 0 to 80%; 95% to 99% takes longer again, and some tasks never get there without a human in the loop.

### 5.2 What the gap contains

- **Quality:** golden sets, error analysis, retrieval tuning, prompt iteration, edge-case handling, fallbacks for unknowns.
- **Safety:** prompt injection defences, permission checks, PII handling, abuse monitoring, red teaming.
- **Integration:** identity, existing systems, idempotent tools, data pipelines and freshness.
- **Operations:** tracing, dashboards, alerts, on-call runbooks, cost controls, model upgrade process.
- **Compliance:** privacy review, vendor contracts, regulatory classification, documentation.
- **Change management:** training users, support processes, feedback channels.

### 5.3 How to plan for it

- Rule of thumb: after a working POC, plan **2-4x the POC effort** to reach GA for a medium-risk feature. Say this upfront.
- Make the **eval set the first deliverable**; track the quality curve weekly, so everyone sees progress and the plateau.
- Do **error analysis** every week: read 50 failures, cluster them, fix the biggest cluster. This is the core loop of AI engineering.
- Design for the residual error from day one: confidence thresholds, human review, graceful "I don't know".

---

## 6. Roadmap: POC to pilot to GA

```mermaid
flowchart LR
    P0["Discovery (1-2 weeks): use case, metrics, data check"] --> P1["POC (2-6 weeks): feasibility on 100-300 examples"]
    P1 -->|"exit criteria met"| P2["Pilot (6-12 weeks): real users, limited scope"]
    P2 -->|"exit criteria met"| P3["GA (staged rollout)"]
    P3 --> P4["Operate and improve"]
    P1 -->|"not met"| K["Kill or pivot"]
    P2 -->|"not met"| K
```

### 6.1 Exit criteria per phase (example for an internal RAG assistant)

**POC exit:**
- Golden set of at least 200 questions built with users.
- Correctness at least 70% and retrieval recall@20 at least 85% on the golden set.
- No blocking issue in data access, privacy or provider terms.
- Cost estimate at GA volume within budget.

**Pilot exit:**
- 100-500 real users for 4-8 weeks.
- Correctness at least 85% on golden set and on a weekly sample of real traffic.
- Zero ACL leaks in automated tests and audits.
- Positive feedback above an agreed threshold (for example 70% thumbs up) and measurable adoption (weekly active users retained).
- Observability, on-call runbook, kill switch and fallback in place.
- Security and privacy sign-off.

**GA exit (and ongoing):**
- Staged rollout (10%, 50%, 100%) with no regression in quality or SLOs.
- Quality SLOs defined and monitored; model upgrade process tested once.
- Cost per request at or below target.
- Support and feedback processes owned by named teams.

### 6.2 Roadmap tips

- Time-box each phase; avoid "POC purgatory" where demos never ship.
- Expand scope by **segment** (one department, one intent, one language) rather than everything at once.
- Keep a visible "kill list"; killing a weak use case early is a success of the process.

---

## 7. Quality bars and SLAs for non-deterministic systems

### 7.1 Three layers of targets

- **Classic SLOs:** availability (for example 99.9%), latency (p95 TTFT under 1.5 s, p95 total under 8 s), error rate of the service.
- **Quality SLOs:** measured on samples and golden sets, for example "at least 90% of weekly sampled answers rated correct; citation accuracy at least 97%; extraction field accuracy at least 98% on auto-posted docs".
- **Safety SLOs:** hard limits, for example "zero confirmed ACL leaks", "zero refunds outside policy", "PII redaction recall at least 99% on the test suite".

### 7.2 How to measure quality SLOs

1. Sample production traffic (for example 500 requests per week, stratified by intent).
2. Score with an LLM judge calibrated against human labels (check agreement regularly), plus human review on a subset.
3. Report with confidence intervals; with about 400 samples the 95% interval on a proportion near 50% is about plus or minus 5 points (narrower near 90%).
4. Alert on statistically meaningful drops; tie to an error budget that freezes risky changes when burned.

### 7.3 Explaining it to product and business

- "This system is like a very fast new hire: right most of the time, sometimes confidently wrong. We measure how often, we design so mistakes are caught, and we improve it every week."
- Translate numbers: "90% correct means 1 in 10 answers needs the user to check the cited source; for policy questions that is acceptable because citations are one click away. For refunds we do not accept that, so the AI cannot issue refunds above $100 without approval."
- Never promise 100%. Promise a measured quality bar, a safety design for the remainder, and a process to improve.
- Agree on the bar **before** launch, in writing, with the product owner.

---

## 8. Team composition, skills, upskilling and hiring

### 8.1 Roles

| Role | Focus | Typical skills |
|------|-------|----------------|
| AI engineer (applied LLM engineer) | Builds LLM features: RAG, agents, prompts, tools, evals | Strong software engineering, APIs, retrieval, eval design, product sense |
| ML engineer | Trains, fine-tunes, serves and optimises models | ML frameworks, training pipelines, GPUs, serving, performance |
| Data scientist | Analysis, experiments, metrics, classic models | Statistics, experimentation, modelling, causal thinking |
| Data engineer | Pipelines, data quality, lakes and warehouses, ingestion for RAG | Spark/Flink, Kafka, SQL, data modelling, orchestration |
| MLOps / platform engineer | Infrastructure for models: gateway, registries, CI/CD, GPU clusters, observability | Kubernetes, cloud, IaC, monitoring, security |
| Product manager (AI) | Use case selection, success metrics, user research, quality bars | Product skills plus understanding of probabilistic behaviour |
| Domain experts / annotators | Label data, define correctness, review outputs | Domain knowledge, consistency |

- A typical first LLM product team: 3-5 AI or backend engineers (at least one with eval depth), 1 PM, part-time data engineer, part-time domain expert, shared platform team. Add ML engineers when you fine-tune or self-host at scale.

### 8.2 Upskilling backend teams

- Backend engineers become strong AI engineers quickly: APIs, reliability, data pipelines, testing and security transfer directly.
- **Plan (8-12 weeks, part-time):** foundations (this course, Modules 1-5), build a RAG service with evals (Modules 6-7, 13), build a tool-calling agent and an MCP server (Modules 9-11), production concerns (Modules 12, 14, 15).
- Pair new AI engineers with the eval owner; make "read 50 failures" a team ritual.
- Run internal demos and brown-bags where teams show failures and fixes, not only successes.

### 8.3 Hiring and interviewing AI engineers

**What to test:**
- **Engineering fundamentals:** they will build production systems, not notebooks.
- **Eval mindset:** "How would you know this works?" is the best single question.
- **Debugging probabilistic systems:** give a failing RAG trace and ask for diagnosis.
- **Judgement:** when not to use an LLM, when to use a workflow instead of an agent.
- **Communication:** explain hallucination and trade-offs to a non-technical stakeholder.

**Sample questions to ask candidates:**
- "Walk me through an LLM feature you shipped. How did you measure quality before and after launch?"
- "Here is a trace where the answer is wrong. Is it retrieval, prompt or model? How do you tell?"
- "Design an eval set for an invoice extractor. How big, how labelled, what metrics?"
- "How would you cut the cost of this system by half without hurting quality?"
- "When would you fine-tune instead of prompting or RAG?"
- "Tell me about a time a model upgrade changed your system's behaviour."

**Red flags:** only notebook demos, no evals, framework name-dropping without understanding, cannot explain token costs, treats prompts as magic, dismisses security.

**Practical exercise:** a 2-3 hour take-home or live session: given 50 support questions and a small doc set, build a minimal RAG answerer and an eval script; discuss failures. Score the eval and error analysis more than the accuracy number.

---
## 9. Engineering practices for AI teams

### 9.1 Evals-first development

**In one line:** write the eval set and scoring before tuning prompts, the same way TDD writes tests before code.

**How it works:**
1. Collect 50-200 real inputs with expected outputs or grading criteria before building.
2. Build a scoring script (exact match, schema checks, LLM judge with rubric).
3. Every change (prompt, model, retrieval setting) runs the evals; results are posted on the pull request.
4. Grow the set from production failures every week.

**In production:** eval runs in CI take 5-20 minutes and cost a few dollars of tokens; they prevent most regressions. Keep a small "smoke" set for every PR and a larger set nightly.

### 9.2 Prompt reviews and prompts as code

- Prompts live in version control (or a prompt registry linked to version control), not in a database edited by hand in production.
- Prompt changes go through pull requests with eval results attached, just like code.
- Review checklist: clear role and task, explicit output format, handling of unknowns, no secrets, injection-resistant structure (data clearly delimited), static content first for caching, token length.

### 9.3 Model upgrade process

1. New model version announced or needed (deprecation, cost, quality).
2. Run full eval suite and cost/latency benchmarks on the candidate.
3. Error analysis on differences (not just aggregate scores): read cases where the new model is worse.
4. Adjust prompts if needed; re-run.
5. Canary 5-10% of traffic with online metrics; then ramp; keep rollback ready.
6. Record the decision and results in the model inventory.

- Pin model versions (use dated or versioned model IDs where the provider offers them) so behaviour does not change silently.

### 9.4 Experiment tracking

- Track every experiment: prompt version, model, parameters, retrieval config, dataset version, scores, cost. Tools range from spreadsheets (early) to experiment trackers and LLM observability platforms.
- Without tracking, teams re-run the same experiments and cannot explain why quality changed.

### 9.5 Documentation

- Per AI feature: a short "system card" (purpose, users, model(s), data sources, known limitations, eval results, risk tier, owner, last review date).
- Runbooks for AI incidents (section 15) and for model upgrades.
- Decision log for model and vendor choices.

---

## 10. Vendor management and lock-in mitigation

### 10.1 What to check with model and AI vendors

- **Data use:** no training on your data by default, retention period (zero retention options), sub-processors, region of processing.
- **Security and compliance evidence:** SOC 2 Type II report, ISO 27001 certificate, increasingly ISO/IEC 42001; penetration test summaries; DPA (data processing agreement) for GDPR.
- **Reliability:** published SLA (if any), status history, rate limits and how to raise them, enterprise support.
- **Model lifecycle:** versioning, deprecation notice periods, how long old versions stay available.
- **Pricing:** unit prices, discounts for batch and caching, committed-use terms. Prices change; review quarterly.
- **Exit:** can you export data, logs, fine-tuned models or adapters?

### 10.2 Lock-in mitigation

- **Abstraction:** call models through your gateway with logical model names; keep provider-specific features behind adapters.
- **Portable assets:** keep prompts, eval sets, golden data and fine-tuning datasets in your own repositories. Your evals are your most portable asset: they let you switch providers in days, not months.
- **Multi-provider readiness:** maintain at least one evaluated fallback model per critical use case.
- **Open standards:** OpenAI-compatible APIs are widely supported; MCP for tool integration; OpenTelemetry for traces.
- **Do not over-abstract:** a lowest-common-denominator layer can block useful features (prompt caching, structured outputs). Abstract the interface, not every feature.

---

## 11. Data strategy

- **Data quality beats model choice** for most enterprise use cases. Garbage documents give garbage answers, whatever the model.
- **Inventory:** what data exists, who owns it, its classification (public, internal, confidential, restricted), freshness and access rules.
- **Labelling:** define guidelines with examples; measure inter-annotator agreement; use domain experts for hard cases and LLM-assisted labelling with human verification for scale.
- **Feedback loops:** capture thumbs, edits, escalations, reviewer corrections; link them to traces; route them into eval sets and training data.
- **Privacy:** data minimisation (send only what is needed to the model), PII redaction in logs, retention limits, purpose limitation (data collected for support may not automatically be usable for training; check with privacy counsel).
- **Licensing:** check rights to use third-party content and open datasets for training or retrieval; check open-weight model licences (some restrict commercial use or impose acceptable-use terms).
- **Synthetic data:** useful for eval coverage and edge cases; validate that it resembles real traffic; never let it be the only test.

---

## 12. AI governance in the organisation

### 12.1 Building blocks

- **AI usage policy:** which tools employees may use, what data may be entered into them (for example no customer PII in unapproved tools), approved vendors, disclosure rules.
- **Risk review:** a lightweight intake form for every AI use case (purpose, users, data, autonomy, impact on people), triaged into low, medium, high risk with proportionate review.
- **Model and AI system inventory:** every AI system in production with owner, models, data, risk tier, eval results, last review. You cannot govern what you cannot list.
- **Roles:** an AI governance group (engineering, security, privacy, legal, product, sometimes HR), with clear decision rights and SLAs so it does not become a blocker.
- **Frameworks to borrow from:** NIST AI Risk Management Framework (Govern, Map, Measure, Manage) and its generative AI profile; ISO/IEC 42001 (AI management system standard, published 2023).

### 12.2 EU AI Act (verify current status before relying on dates)

- **What it is:** an EU regulation that entered into force on 1 August 2024, applying in stages. It applies to providers and deployers of AI systems placed on the EU market or whose output is used in the EU, including non-EU companies.
- **Risk-based tiers:**
  - **Unacceptable risk (prohibited):** for example social scoring, certain manipulative techniques, untargeted scraping of facial images, emotion recognition in workplaces and schools (with narrow exceptions). Prohibitions applied from 2 February 2025, together with AI literacy obligations.
  - **High risk:** systems in listed areas such as employment (CV screening, promotion decisions), education, access to essential services (for example creditworthiness), critical infrastructure, law enforcement, plus AI that is a safety component of regulated products. Obligations include risk management, data governance, technical documentation, logging, human oversight, accuracy and robustness, and conformity assessment.
  - **Limited risk (transparency):** for example people must be told they are interacting with an AI chatbot, and AI-generated or manipulated content (deepfakes) must be disclosed or marked.
  - **Minimal risk:** most other uses (spam filters, internal coding assistants), no specific obligations beyond general law and AI literacy.
- **General-purpose AI (GPAI) models:** obligations for model providers (documentation, copyright policy, training data summary; extra duties for models with systemic risk) applied from 2 August 2025.
- **Timeline:** most remaining obligations, including many high-risk requirements, were scheduled for 2 August 2026, with some product-related high-risk rules in 2027. In late 2025 the European Commission proposed changes (the "digital omnibus") that could delay parts of the high-risk timeline. **Check the current official text and guidance before planning compliance dates.**
- **Penalties:** up to EUR 35 million or 7% of worldwide annual turnover (whichever is higher) for prohibited practices, with lower tiers for other breaches.
- **What it means for a tech lead:** classify each use case early. An internal policy Q&A bot is likely minimal or limited risk (disclose it is AI). A CV-screening feature is high risk and needs a full compliance programme, so think twice before building it.

### 12.3 GDPR (when personal data is involved)

- Need a **lawful basis** for processing; follow purpose limitation and data minimisation.
- **DPIA** (data protection impact assessment) is required for processing likely to result in high risk to individuals; many AI uses with personal data qualify.
- **Automated decisions:** Article 22 gives people rights around decisions based solely on automated processing that have legal or similarly significant effects (for example the right to human intervention and to contest the decision). Design human review for such decisions.
- **Data subject rights:** access, erasure, rectification. Plan how to delete a person's data from logs, vector indexes and fine-tuning datasets (deleting from model weights is hard, which is a reason to avoid training on personal data).
- **Vendors and transfers:** a DPA with each processor; lawful mechanism for transfers outside the EU (for example standard contractual clauses or an adequacy decision such as the EU-US Data Privacy Framework for certified companies).
- **Fines:** up to EUR 20 million or 4% of worldwide annual turnover for the most serious breaches.

### 12.4 SOC 2 (trust evidence, not a law)

- An attestation report by an independent auditor under the AICPA's Trust Services Criteria: security (required), plus optionally availability, processing integrity, confidentiality and privacy.
- **Type I:** controls are designed properly at a point in time. **Type II:** controls operated effectively over a period (commonly 3-12 months). Ask vendors for Type II.
- For your own AI features, SOC 2 scope means: access control to prompts and logs, change management for prompts and models, vendor risk management for model providers, logging and monitoring, incident response. AI does not get an exemption from your existing controls.

### 12.5 Governance that does not block delivery

- Tier the reviews: low-risk internal assistive tools get a 1-page form and a 1-week SLA; high-risk uses get full review.
- Provide paved roads: approved gateway, approved models, standard guardrails, eval templates. Teams that use them get faster approval.

---

## 13. AI-assisted software development for your team

### 13.1 Adopting coding assistants and agents

- Tools range from autocomplete and chat in the IDE to coding agents that edit many files, run tests and open pull requests.
- **Start with a pilot:** a few volunteer teams, 6-8 weeks, clear measures, then expand.
- **Guardrails:**
  - Approved tools only, with enterprise terms (no training on your code, retention limits).
  - Secrets never in prompts; secret scanning on all commits regardless of author.
  - Agents run with least privilege: sandboxed environments, no production credentials, network restrictions.
  - **Humans own merges:** AI-generated code goes through the same review, tests and security scanning as human code.
  - Repository rules files (conventions, architecture notes) so agents follow team standards.
  - Watch licence and provenance concerns for generated code according to your legal team's guidance.

### 13.2 Measuring productivity honestly

- Avoid vanity metrics: lines of code generated, suggestion acceptance rate alone, "hours saved" from surveys only.
- Use a mix:
  - **Delivery metrics:** DORA metrics (deployment frequency, lead time for changes, change failure rate, time to restore), PR cycle time.
  - **Quality metrics:** escaped defects, revert rate, incident rate, security findings.
  - **Developer experience:** surveys on flow, cognitive load, satisfaction.
- Compare with a baseline or staggered rollout. Self-reported speed-ups can be misleading: a 2025 randomised study by METR found experienced open-source developers took longer on tasks in their own repositories when allowed AI tools, even though they believed they were faster. Results vary strongly by task, codebase and tool generation, so measure in your own context.
- Expect gains to be uneven: big for boilerplate, tests, migrations and unfamiliar codebases; smaller for deep design work in large legacy systems.
- Watch for downstream costs: larger PRs, more review load, more duplicated code.

---

## 14. Stakeholder communication

### 14.1 Explaining hallucination

- "The model generates the most plausible text, not checked facts. When it lacks the right information it can produce a confident, wrong answer. We reduce this by giving it the right documents (RAG), making it cite sources, checking outputs, and letting it say 'I don't know'. We measure how often it still happens."

### 14.2 Explaining uncertainty and quality

- Use frequencies, not percentages alone: "about 1 in 20 answers has an error; here are three examples and what the user sees."
- Show the eval dashboard and the trend line; share failure examples openly. Trust comes from transparency.
- Separate kinds of error: wrong but harmless, wrong and caught by review, wrong and harmful. Leaders care about the last one.

### 14.3 Explaining cost

- Unit economics: cost per request and cost per successful outcome, compared with the value per outcome.
- Explain cost drivers simply: "Cost grows with the amount of text we send and receive. Long documents and multi-step agents cost more. We control it with smaller models for easy questions and caching."
- Give monthly ranges with assumptions, and the levers if volume grows 10x.

### 14.4 Saying no (or "not yet") well

- "Yes, and here is the safe version": narrow scope, human approval, pilot with exit criteria.
- Back it with data: a small spike with 50 real examples beats an opinion.
- Offer the alternative that meets the goal: "A search improvement plus a classifier solves 70% of this at a tenth of the cost and risk."

---

## 15. Managing AI incidents and postmortems

### 15.1 What counts as an AI incident

- Harmful or offensive output reaching users; data leakage (cross-user, PII in logs, ACL failure); wrong high-impact actions (refunds, emails sent); significant quality regression; prompt injection exploited; runaway cost; provider outage affecting users.

### 15.2 Playbook

1. **Detect:** alerts on quality samples, safety classifiers, cost anomalies, user reports, social media.
2. **Contain:** kill switch or feature flag, fall back to a safe mode (search-only, human handoff), disable risky tools, block specific inputs.
3. **Assess:** scope from traces: how many users, which outputs, what data. Preserve evidence (traces, prompt and model versions).
4. **Communicate:** internal incident channel, legal and privacy if data is involved (GDPR breach notification to the authority is required within 72 hours of becoming aware of a reportable personal data breach), customers if affected.
5. **Fix:** prompt, guardrail, permission or code change, verified by new eval cases reproducing the incident.
6. **Postmortem:** blameless, with AI-specific questions.

### 15.3 AI-specific postmortem questions

- Which prompt, model, retrieval index and tool versions were in use?
- Was this failure type in our eval set? If not, why not? (Add it now.)
- Did a guardrail exist? Why did it not trigger?
- Did the system have more permissions than it needed?
- How long until detection, and what signal would have caught it sooner?
- Was a change (model upgrade, prompt edit, data source) deployed without full evals?

---

## 16. Staying up to date without drowning in hype

- **Filter rule:** ask "does this change a decision I am making in the next 6 months?" If not, skim and move on.
- **Evidence ladder:** a vendor announcement < a benchmark result < independent evaluation < results on your own eval set. Only the last one decides.
- **Sources:** official provider docs and changelogs, engineering blogs of companies running AI in production, a few trusted newsletters, conference talks, papers via arXiv summaries.
- **Reading papers efficiently:** read the abstract, figures and conclusion first; then the method section only if relevant; check what baselines and datasets were used; ask "would this hold on my data and at my scale?"
- **Team habit:** a 30-minute fortnightly "what changed" session where one person presents one thing and its impact on your systems; keep a shared log of evaluated tools and verdicts.
- **Run your own small spikes:** a one-day test of a new model on your eval set is worth more than ten articles.

---

## 17. A 30-60-90 day plan for taking over an AI initiative

**Days 1-30: understand and stabilise**
- Meet stakeholders: product, users, security, legal, data owners, platform team. Ask each "what does success look like, what worries you?"
- Inventory: AI systems, models and versions, prompts, data sources, vendors, costs, eval sets (or their absence), incidents so far.
- Read 100 real production traces and 50 failures yourself.
- Check the basics: kill switch, version pinning, tracing, cost alerts, permissions on tools and retrieval. Fix critical gaps immediately.
- Deliverable: a one-page "state of AI" with risks ranked and quick wins.

**Days 31-60: measure and focus**
- Build or fix the golden eval set with domain experts; wire evals into CI.
- Define quality, business and operational metrics with the product owner; agree quality bars in writing.
- Prioritise the use case portfolio with the value vs feasibility matrix; stop or pause weak projects.
- Set team practices: prompt reviews, weekly error analysis, model upgrade process, decision log.
- Deliverable: roadmap with POC, pilot and GA exit criteria; cost model; staffing plan.

**Days 61-90: deliver and scale**
- Ship one measurable improvement (quality, cost or a pilot launch) against the agreed metrics.
- Establish governance touchpoints: risk review, model inventory, usage policy alignment.
- Start upskilling or hiring plan; identify platform pieces to share with other teams.
- Deliverable: quarterly review showing metric movement, cost per outcome, risks retired, next-quarter plan.

---

## How it works in production: an AI operating model

```mermaid
flowchart TD
    INT["Use case intake + risk triage"] --> PORT["Portfolio board: value vs feasibility"]
    PORT --> TEAMS["Product teams build features"]
    PLAT["AI platform team: gateway, retrieval, evals, guardrails"] --> TEAMS
    GOV["AI governance group: policy, high-risk reviews, inventory"] --> INT
    TEAMS --> OPS["Operate: SLOs, quality samples, cost dashboards"]
    OPS --> INC["Incidents and postmortems"]
    INC --> EVALS["New eval cases + guardrails"]
    EVALS --> TEAMS
    OPS --> PORT
```

- **Intake** is a short form; most use cases are low risk and pass in days.
- **Portfolio board** (monthly) reviews metrics of live and planned AI work and kills or scales bets.
- **Platform team** provides the paved road so product teams do not rebuild gateways and evals.
- **Product teams** own their features end to end, including evals and on-call.
- **Governance** focuses its time on high-risk systems and keeps the inventory current.
- **Typical cadence:** weekly error analysis per team, monthly portfolio review, quarterly vendor and price review, model upgrades as needed with eval gates.

---

## Common mistakes and anti-patterns

- **Starting from the technology:** "we need an agent strategy". Instead: start from painful, measurable workflows.
- **POC purgatory:** many demos, nothing shipped. Instead: time-boxed phases with exit criteria and a kill list.
- **No eval set until late:** quality debates become opinion fights. Instead: eval set is deliverable number one.
- **Promising 100% accuracy:** destroys trust at the first error. Instead: agree quality bars and design for the residual error.
- **Ignoring people costs in ROI:** token cost looks tiny, so the project looks free. Instead: full TCO with people, review and maintenance.
- **Governance as a final gate:** compliance finds a blocker a week before launch. Instead: risk triage at intake.
- **Hiring only researchers or only prompt tinkerers:** you need production engineers with an eval mindset.
- **Lock-in through convenience:** prompts and evals living only in a vendor console. Instead: keep them in your repos.
- **Measuring AI coding productivity by surveys alone:** misleading. Instead: delivery and quality metrics with baselines.
- **Silent model upgrades:** behaviour changes without anyone knowing. Instead: pin versions, eval-gated upgrades.

---

## Tech lead lens

- **Decisions you own:** which use cases to fund and kill, build vs buy, quality bars, rollout gates, team shape, provider strategy, what to escalate to governance.
- **Trade-offs to articulate:** speed vs safety, assist vs automate, frontier quality vs cost and control, central platform vs team autonomy.
- **What to measure (your AI scorecard):** quality vs target per feature, business outcome, cost per outcome, adoption, incidents and time to detect, eval coverage, model upgrade lead time.
- **Your credibility comes from:** showing real failure examples, being honest about uncertainty, and hitting the exit criteria you set.

---

## Hands-on lab: one-page AI strategy and RFC skeleton

**Goal:** produce the artefacts you would bring to a leadership review and to an interview.

**Steps:**
1. List 6 candidate use cases from your current organisation. Score each 1-5 on volume, time per task, measurable outcome, data readiness, error tolerance, integration effort and regulatory risk.
2. Pick the top one. Fill sections 1, 3, 4, 7, 9 and 10 of the RFC template (section 2.2) in one page each at most.
3. Build the ROI sheet from section 4.2 with your own assumptions, including the sensitivity table.
4. Write exit criteria for POC and pilot.
5. Rehearse a 3-minute pitch: problem, metric, approach, eval plan, cost, risk, ask.

**Optional script (Python) for the sensitivity table:**

```python
def roi(volume, human_cost, containment, token_cost, fixed_monthly, build_cost):
    benefit = volume * containment * human_cost
    run = volume * token_cost + fixed_monthly
    net = benefit - run
    payback = build_cost / net if net > 0 else float("inf")
    return round(benefit), round(net), round(payback, 1)

for c in (0.20, 0.35, 0.50):
    print(c, roi(100_000, 6.0, c, 0.08, 100_000, 450_000))
```

**Expected result:** the three rows of the sensitivity table in section 4.2 (net about $12k, $102k and $192k per month; payback about 37.5, 4.4 and 2.3 months).

---
## Interview questions and answers

Behavioural answers use **STAR**: Situation, Task, Action, Result. For AI stories, make sure the Action includes how you measured quality and the Result includes a number and a lesson.

### Basic

**Q1. How do you decide whether a problem is a good fit for AI?** `Basic`

<details><summary>Answer</summary>

- One line: good fit when the task is frequent, language-heavy or pattern-based, measurable, and the cost of errors is acceptable given who catches them.
- Check volume and value, data availability, error tolerance, latency and cost fit, regulatory risk.
- Compare with simpler options: rules, search, classic ML.
- Example: drafting support replies (high volume, human reviews) is a good fit; autonomous credit decisions are not, without heavy controls.

**What the interviewer looks for:** a structured filter, not enthusiasm.
**Likely follow-up:** "What is your first question?" "What does an error cost, and who catches it?"

</details>

**Q2. What is the difference between an AI engineer and an ML engineer?** `Basic`

<details><summary>Answer</summary>

- One line: AI engineers build products on top of models (RAG, agents, prompts, evals); ML engineers train, fine-tune, serve and optimise models.
- Overlap is growing; both need engineering rigour and evaluation skills.
- Example: an AI engineer builds the support agent; an ML engineer distils a small model for it and runs vLLM.

**What the interviewer looks for:** clear role design for a team.
**Likely follow-up:** "Which do you hire first for an LLM product?" Usually AI engineers with strong backend skills; ML engineers when you fine-tune or self-host at scale.

</details>

**Q3. What goes into an AI design doc that a normal design doc lacks?** `Basic`

<details><summary>Answer</summary>

- One line: eval plan with release gates, acceptable error rate and handling, token cost model, model/prompt versioning, and AI-specific risk and compliance.
- Plus real prototype outputs including failures in the appendix.

**What the interviewer looks for:** knowing that evals and cost are first-class sections.
**Likely follow-up:** "Who reviews it?" Engineering, product, security, privacy/legal, data owners.

</details>

**Q4. What is human-in-the-loop and when do you use it?** `Basic`

<details><summary>Answer</summary>

- One line: a design where humans review, approve or handle exceptions for AI outputs.
- Patterns: AI assists (human decides), AI prepares and human approves, AI acts and humans sample, AI handles routine and escalates.
- Use it when error cost is high, confidence is low, or regulation requires human oversight.
- Watch for automation bias; measure override rates.

**What the interviewer looks for:** choosing the pattern by risk and volume.
**Likely follow-up:** "How do you keep reviewers alert?" Seed known-bad items, monitor review time and override rate.

</details>

**Q5. Why do AI prototypes often fail to reach production?** `Basic`

<details><summary>Answer</summary>

- One line: demos prove possibility on easy examples; production needs reliability on all inputs, plus safety, integration, operations and compliance.
- 80% success at 100,000 requests/day is 20,000 failures a day.
- Missing pieces: eval sets, error analysis, guardrails, permissions, observability, cost control, ownership.

**What the interviewer looks for:** realism and planning skills.
**Likely follow-up:** "How much extra effort do you plan?" Typically 2-4x the POC effort for a medium-risk feature, adjusted after the first error analysis.

</details>

**Q6. What is evals-first development?** `Basic`

<details><summary>Answer</summary>

- One line: build the evaluation set and scoring before tuning prompts or models, like TDD.
- Every change runs the evals in CI; failures from production become new cases.
- It turns quality debates into data and prevents regressions on model upgrades.

**What the interviewer looks for:** discipline and engineering culture.
**Likely follow-up:** "How big should the first set be?" 50-200 real examples, growing to several hundred or more.

</details>

### Intermediate

**Q7. How do you estimate ROI for an AI feature?** `Intermediate`

<details><summary>Answer</summary>

- One line: benefit (volume x outcome rate x value per outcome) minus full run cost (tokens, infra, people, review, evals, licences), with payback on build cost and a sensitivity table.
- Example: 100,000 conversations, 35% real resolution, $6 per conversation = $210k/month benefit; run cost about $108k; payback about 4.4 months (illustrative).
- Key insight: people often dominate cost; the outcome rate is the most sensitive assumption, so the pilot must validate it.

**What the interviewer looks for:** TCO thinking and honest assumptions.
**Likely follow-up:** "What if containment is 20%?" Payback becomes about 3 years; pivot to agent-assist or narrow intents.

</details>

**Q8. Build vs buy for an AI capability: how do you decide?** `Intermediate`

<details><summary>Answer</summary>

- One line: buy commodity, build differentiation, and decide with a bake-off on your own data.
- Criteria: differentiation, data and compliance terms, quality on your golden set, integration depth, TCO over 2-3 years, time to value, lock-in, team capability.
- Common pattern: buy model APIs and tooling, build workflow, retrieval over your data, tools and evals.

**What the interviewer looks for:** criteria plus an evidence-based process.
**Likely follow-up:** "How do you evaluate a vendor's claims?" Time-boxed pilot on your data with your metrics.

</details>

**Q9. How do you set an SLA for an AI feature whose output varies?** `Intermediate`

<details><summary>Answer</summary>

- One line: classic SLOs for availability and latency, statistical quality SLOs on sampled traffic, and hard safety SLOs.
- Example: 99.9% availability, p95 TTFT under 1.5 s, at least 90% sampled answers correct (weekly, 500 samples), zero ACL leaks.
- Report with confidence intervals; error budgets that freeze changes.

**What the interviewer looks for:** making quality operable.
**Likely follow-up:** "Who grades the samples?" Calibrated LLM judge plus a human-reviewed subset.

</details>

**Q10. How do you manage model upgrades and deprecations?** `Intermediate`

<details><summary>Answer</summary>

- One line: pin versions, run full evals and cost/latency benchmarks on the candidate, review differences, canary, ramp, keep rollback.
- Track deprecation dates in the model inventory and plan upgrades ahead.
- Abstract models behind logical names in a gateway so switching is configuration.

**What the interviewer looks for:** a repeatable process, not ad hoc switching.
**Likely follow-up:** "What usually breaks?" Output format, verbosity, refusal behaviour, latency, cost.

</details>

**Q11. How do you mitigate vendor lock-in with LLM providers?** `Intermediate`

<details><summary>Answer</summary>

- One line: own your portable assets (prompts, evals, data), call models through a gateway, and keep an evaluated fallback.
- Use open interfaces (OpenAI-compatible APIs, MCP, OpenTelemetry); adapters for provider-specific features.
- Do not over-abstract; use valuable features behind an adapter.

**What the interviewer looks for:** "evals are the most portable asset".
**Likely follow-up:** "How fast could you switch providers?" With good evals and a gateway, days to weeks for most use cases.

</details>

**Q12. What does the EU AI Act mean for your AI roadmap?** `Intermediate`

<details><summary>Answer</summary>

- One line: classify every use case by risk tier early, because high-risk uses (for example hiring, credit) carry heavy obligations and some practices are banned.
- Tiers: prohibited, high risk, limited risk (transparency, such as telling users they talk to an AI), minimal risk.
- In force since August 2024 with staged application: prohibitions from February 2025, GPAI model obligations from August 2025, many high-risk obligations scheduled from August 2026 (with proposed delays; check current status).
- Penalties up to EUR 35M or 7% of global turnover for prohibited practices.

**What the interviewer looks for:** practical awareness, not legal advice, and willingness to involve legal early.
**Likely follow-up:** "Does it apply to a US company?" Yes, if the system is placed on the EU market or its output is used in the EU.

</details>

**Q13. How do you handle GDPR when building RAG over employee or customer data?** `Intermediate`

<details><summary>Answer</summary>

- One line: lawful basis, minimisation, access control, retention and deletion across every copy of the data, plus a DPIA where risk is high.
- Copies include the vector index, chunk store, logs and traces, caches and eval sets.
- Vendor DPA and transfer mechanism; avoid training on personal data because deletion from weights is hard.
- Article 22 considerations if outputs drive significant automated decisions.

**What the interviewer looks for:** knowing where personal data hides in AI systems.
**Likely follow-up:** "How do you handle a deletion request?" Delete from source, propagate deletes to index and stores, purge logs per retention, verify.

</details>

**Q14. How would you measure the productivity impact of AI coding tools?** `Intermediate`

<details><summary>Answer</summary>

- One line: staggered rollout with delivery, quality and developer-experience metrics against a baseline, not surveys or lines of code alone.
- DORA metrics, PR cycle time, escaped defects, revert rate, review load, plus surveys.
- Be aware that perceived speed-ups can differ from measured ones (a 2025 METR study found experienced developers were slower on their own repos with AI tools while believing they were faster).

**What the interviewer looks for:** honest measurement and awareness of second-order effects.
**Likely follow-up:** "What guardrails?" Same review and testing for AI code, secret scanning, sandboxed agents, approved tools.

</details>

**Q15. What do you look for when interviewing an AI engineer?** `Intermediate`

<details><summary>Answer</summary>

- One line: production engineering skill plus an eval mindset and judgement about when not to use AI.
- Ask: how they measured quality of something they shipped; diagnose a failing trace; design an eval set; halve cost without hurting quality; when to fine-tune.
- Red flags: only demos, no evals, framework buzzwords, cannot reason about tokens or security.

**What the interviewer looks for:** that you can build a strong team, not just code.
**Likely follow-up:** "What exercise do you use?" A small RAG plus eval task; score error analysis more than the final accuracy.

</details>

### Advanced

**Q16. How do you design a governance process that does not slow teams down?** `Advanced`

<details><summary>Answer</summary>

- One line: risk-tiered reviews with SLAs, plus a paved road (approved gateway, models, guardrails, eval templates) that makes compliance the default.
- Low-risk assistive internal tools: one-page intake, approval in about a week. High-risk: full review with legal, privacy, security.
- Maintain an inventory of AI systems with owners and risk tiers; borrow structure from NIST AI RMF and ISO/IEC 42001.

**What the interviewer looks for:** balancing speed and control at org level (staff signal).
**Likely follow-up:** "How do you find shadow AI?" Egress monitoring for AI API domains, expense reports, surveys, and making the paved road easier than going around it.

</details>

**Q17. Your org has 15 teams each building their own RAG stack. What do you do?** `Advanced`

<details><summary>Answer</summary>

- One line: build a shared platform for the common layers and let teams own their product logic.
- Audit what each team built; identify common parts (gateway, ingestion connectors, retrieval with ACLs, eval service, guardrails).
- Offer the platform as a product with SDKs, docs and migration help; migrate the most painful teams first; measure adoption and time to first production feature.
- Do not force migrations of working systems without a clear benefit.

**What the interviewer looks for:** platform strategy and influence without authority.
**Likely follow-up:** "How do you fund it?" Show duplicated cost and risk across teams; chargeback or central funding with usage dashboards.

</details>

**Q18. How do you build a data flywheel for an AI product?** `Advanced`

<details><summary>Answer</summary>

- One line: capture user and reviewer signals, link them to traces, turn them into eval cases and training data, and ship improvements that create more usage and signals.
- Signals: thumbs, edits, escalations, corrections, re-contacts.
- Guardrails: consent and purpose limitation, label quality checks, avoid feedback bias (only unhappy users rate).
- Example: invoice reviewer corrections fine-tune a small model that raises straight-through rate from 85% to 93%.

**What the interviewer looks for:** systems thinking about long-term advantage.
**Likely follow-up:** "What if feedback is sparse?" Sample-based human review and implicit signals (copy, accept, follow-up rephrase).

</details>

**Q19. How do you plan a team's skill transition from backend to AI engineering?** `Advanced`

<details><summary>Answer</summary>

- One line: learn by shipping a real, low-risk feature with a structured curriculum and an eval owner.
- 8-12 week plan: foundations, RAG with evals, agents and MCP, production concerns; weekly error analysis ritual; pair with experienced AI engineers or a partner for the first project.
- Measure: features shipped, eval coverage, incident rate.

**What the interviewer looks for:** practical people leadership.
**Likely follow-up:** "What transfers from backend?" APIs, reliability, data pipelines, testing, security. What is new: probabilistic quality, evals, token economics.

</details>

**Q20. How do you decide the quality bar for launch?** `Advanced`

<details><summary>Answer</summary>

- One line: compare against the current process and the cost of errors, then agree a bar with product in writing before launch.
- Inputs: current human error rate, error cost by type, who catches errors, user expectations, regulation.
- Express as eval targets plus safety hard limits; launch to a segment where the bar is met.

**What the interviewer looks for:** business-grounded quality bars, not arbitrary 95%.
**Likely follow-up:** "What if product wants to launch below the bar?" Offer narrower scope or stronger human review; document the risk acceptance with an owner.

</details>

**Q21. How do you manage the risk of a model provider changing terms, pricing or deprecating a model?** `Advanced`

<details><summary>Answer</summary>

- One line: contractual protections plus technical portability.
- Contract: notice periods, data terms, price commitments where available. Technical: gateway abstraction, evaluated fallback, portable prompts and evals, monitoring of provider announcements.
- Run a quarterly provider review with cost and quality comparisons.

**What the interviewer looks for:** vendor management maturity.
**Likely follow-up:** "Would you self-host to avoid this?" Only if volume, data needs and team skills justify the TCO; it trades vendor risk for operations risk.

</details>

**Q22. How do you run a postmortem for an AI incident differently from a normal one?** `Advanced`

<details><summary>Answer</summary>

- One line: same blameless structure, plus AI-specific questions on versions, eval coverage, guardrails and permissions.
- Questions: which prompt, model, index and tool versions; was the failure type in the eval set; why did guardrails miss it; did the system have excess permissions; was a change shipped without evals.
- Action items always include new eval cases reproducing the incident.

**What the interviewer looks for:** learning loops that make the system safer.
**Likely follow-up:** "What is the most common root cause?" Unevaluated changes (prompt edits, model upgrades, new data sources).

</details>

### Scenario and behavioural

**Q23. Tell me about a time an AI feature failed in production.** `Scenario`

<details><summary>Answer</summary>

- **Situation:** we launched an internal policy assistant (RAG) to 3,000 employees; after two weeks HR reported it gave an outdated parental leave answer.
- **Task:** as tech lead I owned the fix and restoring trust with HR.
- **Action:** traced the requests and found two versions of the policy in the index because our connector did not process page archives as deletes. We hot-fixed the delete handling, re-indexed, added a freshness boost and document dates in answers, added 40 HR questions to the golden set, and set an alert on index lag and duplicate titles. I met HR, explained the root cause and showed the new tests.
- **Result:** correctness on HR questions rose from 78% to 93%; no repeat in the following six months; HR became a champion and asked to expand to benefits questions.
- **Lesson:** most RAG failures are data pipeline failures; test deletes as seriously as inserts.

**What the interviewer looks for:** ownership, trace-driven diagnosis, systemic fix, stakeholder repair, a number.
**Likely follow-up:** "What would you do differently?" Include freshness and deletion tests in the POC exit criteria.

</details>

**Q24. How would you convince leadership not to use an LLM for X?** `Scenario`

<details><summary>Answer</summary>

- One line: agree on the goal, then show with data that another approach meets it better, and offer where an LLM does help.
- Example (STAR): **S:** leadership wanted an LLM to score fraud on every transaction. **T:** recommend the right approach. **A:** built a one-page comparison: latency (LLM hundreds of ms vs 50 ms budget), cost (millions of tokens per second at peak vs CPU inference), calibration and explainability needs; proposed improving the existing gradient-boosted model with new graph features, and using an LLM for analyst case summaries. **R:** leadership approved; the model upgrade cut fraud losses noticeably and the case-summary tool cut analyst handling time; we kept the "AI" story leadership wanted.
- Key: do not say "no"; say "here is the better yes".

**What the interviewer looks for:** judgement, data-driven persuasion, political skill.
**Likely follow-up:** "What if they insist?" Propose a time-boxed spike with explicit criteria agreed upfront.

</details>

**Q25. How would you convince leadership to invest in an LLM feature?** `Scenario`

<details><summary>Answer</summary>

- One line: a small proof on real data, a clear ROI range with the riskiest assumption named, and a phased plan with kill criteria.
- Show 20 real examples (including failures), the eval score, cost per outcome, ROI sensitivity, risk controls, and the pilot ask (team, weeks, budget).
- Tie to a business metric leadership already tracks.

**What the interviewer looks for:** business framing, not technology framing.
**Likely follow-up:** "What if the pilot fails?" We stop or pivot quickly, and the eval set and platform pieces are reusable.

</details>

**Q26. Product wants to launch the AI assistant to all customers next week. Evals show 78% correctness. What do you do?** `Scenario`

<details><summary>Answer</summary>

- One line: do not block blindly; find a safe launch that meets the deadline's business goal.
- Analyse where the 22% errors are: by intent, by risk. Launch only intents above the bar (for example order status at 95%), route others to humans; or launch agent-assist mode internally; or launch to 5% with close monitoring.
- Document the risk decision with the product owner, set a date to revisit, and plan fixes for the weak intents.

**What the interviewer looks for:** pragmatic risk management and partnership with product.
**Likely follow-up:** "What if product insists on full launch?" Escalate with a clear written risk statement and expected error counts per day.

</details>

**Q27. Your monthly LLM bill doubled with no traffic increase. How do you respond?** `Scenario`

<details><summary>Answer</summary>

- One line: break cost down by feature, model and token type from gateway logs, find the change, fix, and add cost guardrails.
- Likely causes: prompt change that broke prompt caching, longer context or more retrieved chunks, agent loops with more steps, a model switch with more reasoning tokens, a batch job moved to real-time pricing, an abusive client.
- Add budgets and alerts per app, cost per request in CI evals, and a monthly cost review.

**What the interviewer looks for:** operational ownership of cost.
**Likely follow-up:** "How do you prevent it organisationally?" Chargeback dashboards so teams see their own cost.

</details>

**Q28. You inherit an AI project with no evals, no owner for prompts and an unhappy business sponsor. What is your plan?** `Scenario`

<details><summary>Answer</summary>

- One line: stabilise, measure, then improve, following a 30-60-90 plan.
- First 30 days: meet the sponsor to understand pain; read 100 traces; add version pinning, tracing, kill switch; inventory prompts and owners.
- Next 30: build a golden set with domain experts, wire evals into CI, agree quality bars in writing.
- Next 30: fix the biggest error cluster, show a measured improvement to the sponsor, set the roadmap.

**What the interviewer looks for:** calm, structured takeover.
**Likely follow-up:** "What do you tell the sponsor in week 1?" What you heard, what you will measure, and when they will see the first numbers.

</details>

**Q29. Tell me about a time you had to explain AI uncertainty to a non-technical stakeholder.** `Scenario`

<details><summary>Answer</summary>

- **Situation:** finance leadership expected our invoice extractor to be "100% accurate" before go-live.
- **Task:** set realistic expectations without losing support.
- **Action:** showed that the current manual process had a measured error rate around 2% (from an audit sample); explained our design: AI extraction plus validation rules plus human review of low-confidence documents; showed the precision vs straight-through-rate curve and let finance pick the threshold; showed real error examples and how they are caught.
- **Result:** finance chose a threshold giving 85% straight-through processing with lower error on posted data than the manual baseline; go-live approved; reviewers reduced over two quarters.
- **Lesson:** compare with the real baseline, not with perfection, and let the business own the threshold.

**What the interviewer looks for:** translating statistics into business decisions.
**Likely follow-up:** "How did you prove it after launch?" Weekly 1% audit of auto-posted documents, shared on a dashboard.

</details>

**Q30. A coding agent used by your team pushed a change that leaked a secret into a public repository. What do you do?** `Scenario`

<details><summary>Answer</summary>

- One line: treat it as a security incident: contain, rotate, assess, fix the process.
- Immediately rotate the secret, remove it from history where possible (assume it is compromised anyway), check access logs for misuse, inform security.
- Root cause: agent had access to secrets in its environment; no pre-commit secret scanning; push permissions too broad.
- Fix: secret scanning on all pushes, agents in sandboxes without production secrets, no direct push to public repos, human review before merge; postmortem shared with all teams using agents.

**What the interviewer looks for:** security reflexes and process fixes, not blaming the tool.
**Likely follow-up:** "Would you ban coding agents?" No; tighten guardrails and permissions, measure, and continue.

</details>

**Q31. Two teams disagree: one wants to fine-tune an open model, the other wants to keep using a hosted API. How do you decide?** `Scenario`

<details><summary>Answer</summary>

- One line: turn the debate into an experiment with agreed criteria.
- Criteria: quality on the shared golden set, latency, cost at projected volume (including GPUs at realistic utilisation and engineering time), data constraints, operations burden, time to deliver.
- Run a time-boxed bake-off (2-3 weeks), compare, decide, and document in the decision log with a revisit date.

**What the interviewer looks for:** conflict resolution through evidence.
**Likely follow-up:** "What if results are close?" Prefer the simpler operational option (often the hosted API) and revisit when volume grows.

</details>

**Q32. Tell me about a time you killed an AI project.** `Scenario`

<details><summary>Answer</summary>

- **Situation:** a team had spent three months on an autonomous agent to triage and assign Jira tickets across 40 teams.
- **Task:** decide whether to continue to pilot.
- **Action:** set explicit criteria: at least 80% correct assignment on a 400-ticket golden set and positive feedback from 5 pilot teams. Results: 61% accuracy, mostly because team ownership data was outdated, and pilot teams found reassignment overhead worse than manual triage. Compared with a simple classifier on ticket components plus an ownership map: 74% and much cheaper.
- **Result:** stopped the agent, shipped the classifier plus a "suggested owner" button in 3 weeks, and started an ownership data clean-up. Reassignment rate dropped by about a third.
- **Lesson:** exit criteria make killing projects objective; data quality was the real problem, not the model.

**What the interviewer looks for:** courage, objectivity, and salvaging value.
**Likely follow-up:** "How did the team feel?" Disappointed at first; we credited the learning, and reused their eval set and integration code.

</details>

**Q33. How do you keep yourself and your team current in AI without chasing hype?** `Scenario`

<details><summary>Answer</summary>

- One line: filter by "does this change a decision in the next 6 months?", and trust evidence on our own eval sets over announcements.
- Habits: curated sources (official docs, production engineering blogs, a few newsletters), fortnightly "what changed" sessions, one-day spikes of promising models on our evals, a shared log of evaluated tools and verdicts.
- Reading papers: abstract, figures, conclusion first; check baselines and datasets; ask whether it holds at our scale.

**What the interviewer looks for:** a sustainable learning system.
**Likely follow-up:** "Give an example of something you chose not to adopt." A new framework that added abstraction without improving our evals; we kept plain code plus our gateway.

</details>

---

## Cheat sheet

- Good AI use case: frequent, language-heavy, measurable, error tolerance matches who catches errors.
- First question: "What does an error cost, and who catches it?"
- Value vs feasibility matrix: do now, invest and de-risk, quick wins, avoid.
- Human-in-the-loop patterns: assist, approve, sample, escalate. Watch automation bias.
- AI RFC adds: eval plan with gates, acceptable error rate, token cost, versioning, AI risk and compliance.
- Build vs buy: buy commodity, build differentiation, decide with a bake-off on your data.
- TCO: tokens + infra + people + evals + review + maintenance (about 20-30% of build per year as a rough rule).
- ROI is most sensitive to the real outcome rate; validate it in the pilot.
- Prototype-to-production: plan 2-4x POC effort; eval set is deliverable number one; weekly error analysis.
- Phases: discovery, POC, pilot, GA, each with written exit criteria and a kill option.
- SLAs: classic SLOs + statistical quality SLOs + hard safety limits; about 400 samples gives about plus or minus 5 points.
- Model upgrades: pin versions, full evals, diff review, canary, rollback.
- Lock-in: gateway with logical names, own your prompts and evals, evaluated fallback.
- EU AI Act: in force August 2024; prohibitions February 2025; GPAI August 2025; many high-risk rules scheduled August 2026 with proposed delays (check); fines up to EUR 35M or 7%.
- GDPR: lawful basis, minimisation, DPIA, Article 22, deletion across indexes and logs, 72-hour breach notification, fines up to EUR 20M or 4%.
- SOC 2: attestation, Trust Services Criteria; ask vendors for Type II.
- AI coding productivity: DORA and quality metrics with baselines, not surveys alone.
- AI postmortem: versions, eval coverage, guardrails, permissions; always add eval cases.
- 30-60-90: understand and stabilise, measure and focus, deliver and scale.
- STAR answers for AI: include how you measured quality and a number in the result.

---

## Further reading

- NIST, "AI Risk Management Framework (AI RMF 1.0)" and the Generative AI Profile (NIST AI 600-1): https://www.nist.gov/itl/ai-risk-management-framework
- EU Artificial Intelligence Act, Regulation (EU) 2024/1689, official text on EUR-Lex: https://eur-lex.europa.eu/eli/reg/2024/1689/oj
- ISO/IEC 42001:2023, Artificial intelligence management system: https://www.iso.org/standard/81230.html
- Chip Huyen, "AI Engineering" (O'Reilly, 2025).
- Hamel Husain, writing on LLM evals and error analysis: https://hamel.dev
- DORA research program (State of DevOps reports): https://dora.dev

Next: [Module 18: Interview question bank and mock rounds](18-interview-question-bank-and-mock-rounds.md)
