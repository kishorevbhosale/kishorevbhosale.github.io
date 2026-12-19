# Module 13: Evaluation and observability

> **Why this matters for you:** LLM features fail quietly: no exception, just a worse answer. Evals are the unit and integration tests of AI, and tracing is the distributed tracing of AI. A tech lead who can build eval sets, CI gates, dashboards and alerts is the person who can ship AI safely and change models or prompts without fear. Interviewers at senior and staff level probe this more than almost anything else.
> **Time:** 6-8 hours | **Prerequisites:** [Module 05: Prompt and context engineering](05-prompt-and-context-engineering.md), [Module 07: RAG](07-rag-retrieval-augmented-generation.md), [Module 09: AI agents fundamentals](09-ai-agents-fundamentals.md)

## Learning goals

- After this module you can explain why evals are the core engineering discipline of AI products and how they differ from traditional tests.
- After this module you can design offline and online evaluation, and build, size and version a golden dataset.
- After this module you can choose the right metric: exact match, F1, BLEU/ROUGE, semantic similarity, execution-based tests, or LLM-as-a-judge.
- After this module you can design an LLM judge (pointwise, pairwise, rubric, reference-based), name its biases, and calibrate it against human labels.
- After this module you can evaluate RAG systems and agents (task success, tool-call accuracy, trajectories, cost per task) and run safety evals and red-teaming.
- After this module you can put eval gates in CI and run A/B tests with sensible online metrics.
- After this module you can instrument LLM apps with tracing (OpenTelemetry GenAI conventions, Langfuse, LangSmith, Phoenix and similar), decide what to log, redact PII, and build dashboards, alerts and drift detection tied to business KPIs.

## The big picture

```mermaid
flowchart LR
    DS["Golden dataset (versioned)"] --> OFF["Offline evals (metrics + LLM judge)"]
    CH["Change: prompt / model / retriever"] --> OFF
    OFF --> GATE{"CI gate passes?"}
    GATE -- no --> CH
    GATE -- yes --> CAN["Canary / A/B in production"]
    CAN --> TR["Tracing + logs (spans, tokens, cost, feedback)"]
    TR --> DASH["Dashboards + alerts + drift"]
    TR --> ON["Online evals (sampled judge, user feedback)"]
    ON --> DS
    DASH --> KPI["Business KPIs (deflection, CSAT, revenue)"]
```

- **Golden dataset:** the versioned set of inputs (and often expected outputs) that defines "good" for your product.
- **Offline evals:** run the dataset through the system on every change, score with metrics or LLM judges, compare to the baseline.
- **CI gate:** block a merge or deploy if quality regresses beyond a threshold, exactly like failing unit tests.
- **Online evaluation:** canaries and A/B tests with real users; sampled LLM-judge scoring of production traffic; explicit and implicit feedback.
- **Observability:** traces for every request (retrieval, LLM, tool spans), with tokens, latency, cost, model version and feedback; dashboards and alerts.
- **The loop:** failures found in production become new dataset rows. The dataset grows with your product, like a regression test suite.
- **Business tie-in:** model metrics only matter if they move product KPIs.

## 1. Why evals are the core skill

### 1.1 Evals are the unit tests of AI

**In one line:** An eval is an automated, repeatable measurement of output quality on a fixed set of inputs, and it is what lets you change an AI system with confidence.

**Analogy:** A regression test suite plus performance benchmarks. Without tests you never refactor; without evals you never dare to change the prompt, model or retriever.

**How it works:**
1. Traditional tests assert exact outputs: `assertEquals(42, add(40, 2))`.
2. LLM outputs are non-deterministic and open-ended; many correct answers exist. So evals score outputs (0-1, pass/fail, 1-5) and look at **aggregate pass rates** instead of single asserts.
3. You compare a candidate against a baseline: "faithfulness 0.91 -> 0.93, correctness 0.84 -> 0.82, cost -30%".
4. Decisions are made on these numbers, not on five demo questions.

**Example:** Switching to a cheaper model. Without evals: argue for a week. With evals: run 300 cases, see correctness drop only on the "multi-step calculation" slice, route that slice to the bigger model, ship.

**In production:**
- Teams that ship reliable AI features usually describe evals as their main engineering investment. Building the eval set often takes longer than the first prototype.
- Every incident or bad answer should become a dataset row ("regression test for bug #1234").
- Evals are also how you justify cost changes and vendor choices to leadership.

### 1.2 Offline vs online evaluation

**In one line:** Offline evaluation runs a fixed dataset before release; online evaluation measures real traffic after release; you need both.

**Analogy:** Offline = CI test suite and load tests in staging. Online = canary metrics, error budgets and product analytics in production.

**How it works:**
1. **Offline:** golden set, deterministic-as-possible settings (temperature 0, pinned model versions), automated scoring, run per PR or nightly. Fast, repeatable, cheap; limited by how representative the dataset is.
2. **Online:** shadow traffic, canary, A/B tests; user feedback (thumbs, edits, escalations); sampled LLM-judge scoring of production traces; business metrics. Real, but noisy, slower and needs volume.
3. Offline catches regressions before users see them; online finds what your dataset never imagined.

**Example:** A new prompt passes offline (correctness +2 points). Online A/B shows thumbs-down rate +15% because answers got longer and users on mobile dislike it. Offline had no "conciseness" metric; you add one.

**In production:** the healthy ratio for a mature team is "every change goes through offline gates, and meaningful changes go through a canary or A/B with online metrics".

## 2. Building golden datasets

### 2.1 Sources of eval data

**In one line:** Build datasets from real production logs, subject-matter experts (SMEs), synthetic generation, edge cases and adversarial inputs, then label them.

**Analogy:** Test data for a payments system: real (anonymized) transactions, hand-written edge cases, fuzzed inputs and known fraud patterns.

**How it works:**
1. **Production logs:** sample real queries (scrub PII), especially those with thumbs-down, escalations, retries. Most representative source.
2. **SMEs:** domain experts write questions and reference answers, especially for high-stakes areas (legal, finance, medical).
3. **Synthetic:** an LLM generates questions from documents or varies existing questions (paraphrases, typos, other languages). Cheap and scalable; must be human-filtered because it mirrors source wording and can be unrealistic.
4. **Edge cases:** empty input, very long input, ambiguous questions, unanswerable questions, multi-language, tables, numbers, dates.
5. **Adversarial:** prompt injection, jailbreaks, PII extraction attempts, off-topic or harmful requests ([Module 14](14-ai-security-guardrails-and-responsible-ai.md)).

**Example dataset row:**

```json
{
  "id": "refund-017",
  "input": "Can I return a blender that broke after 6 months?",
  "reference_answer": "Yes, defective items can be refunded within 1 year of delivery.",
  "reference_sources": ["refund-policy.md#defective-items"],
  "tags": ["refunds", "answerable", "policy"],
  "difficulty": "medium",
  "source": "prod-log-2026-10",
  "created_by": "sme:anita",
  "version_added": "v3"
}
```

**In production:**
- Tag every row (intent, difficulty, language, risk). You will want per-slice metrics; an average hides regressions in small but critical slices.
- Keep a "never again" slice: every production incident becomes a row.
- Get SMEs to label in a simple tool (spreadsheet, Argilla, Label Studio, or the eval platform's annotation queue), not in Slack threads.

### 2.2 Dataset size and versioning

**In one line:** Start with 50-100 good examples, grow to hundreds or thousands as the product matures, and version datasets like code.

**Analogy:** Test suite growth: a few smoke tests at first, a full suite later; tests live in git with the code.

**How it works:**
1. **Statistics:** a pass rate measured on n examples has uncertainty. 95% confidence interval for a proportion p is roughly `p +/- 1.96 * sqrt(p(1-p)/n)`.
2. With p = 0.8: n = 50 gives about +/- 11 points; n = 100 about +/- 8; n = 400 about +/- 4. A "2-point improvement" on 50 examples is noise.
3. For comparing two systems on the **same** examples, paired analysis (count examples where A wins vs B wins) is more sensitive than comparing two averages.
4. **Versioning:** store datasets in git (JSONL) or an eval platform with immutable versions; record which dataset version produced which scores.
5. Keep a **held-out** split nobody tunes prompts against, to detect overfitting to the dev set.

**Example:** Dev set 200 rows (used daily while iterating), held-out 100 rows (run before release), smoke set 20 rows (runs on every PR in under 2 minutes).

**In production:**
- When you change the dataset, re-run the baseline; never compare scores across dataset versions.
- Rotate in fresh production samples monthly so the dataset tracks real usage (topic drift).

## 3. Metric types

### 3.1 Exact match and F1

**In one line:** Exact match checks if output equals the reference after normalization; token F1 gives partial credit for word overlap.

**Analogy:** `assertEquals` vs a fuzzy assertion.

**How it works:**
1. **Exact match (EM):** normalize (lowercase, trim, strip punctuation) then compare. Great for classification labels, extracted fields, yes/no, IDs, numbers.
2. **Token F1:** precision = shared tokens / output tokens, recall = shared tokens / reference tokens, `F1 = 2PR/(P+R)`.
3. For structured outputs, compare field by field (JSON schema validity + per-field accuracy).

**Example:** Reference "30 days", output "within 30 days". EM = 0. Tokens: output {within, 30, days}, reference {30, days}. P = 2/3, R = 2/2, F1 = 0.8.

**In production:** for extraction and classification tasks (intent, sentiment, entity fields), EM/F1/accuracy and confusion matrices are cheap, deterministic and should be your first choice. Do not use an LLM judge where a string compare works.

### 3.2 BLEU and ROUGE (and their limits)

**In one line:** BLEU (precision of n-gram overlap, from machine translation) and ROUGE (recall of n-gram overlap, from summarization) score text by word overlap with a reference.

**Analogy:** Grading an essay by counting how many phrases match the answer key.

**How it works:**
1. BLEU: modified n-gram precision (1- to 4-grams) with a brevity penalty.
2. ROUGE-N: n-gram recall; ROUGE-L: longest common subsequence.
3. Both need reference texts and are fast and deterministic.

**Example:** Reference "The refund window is 30 days." Output A "You have 30 days to request a refund." (correct, low overlap). Output B "The refund window is 90 days." (wrong, very high overlap). ROUGE prefers B. That is the core limitation.

**In production:**
- They correlate poorly with human judgments for open-ended LLM answers (many valid phrasings, one wrong number changes meaning).
- Still useful as cheap regression signals for constrained outputs (translation, templated summaries) or as one input among many.
- In interviews, say clearly why you would not rely on them for chat quality.

### 3.3 Semantic similarity

**In one line:** Embed the output and the reference and compare with cosine similarity (or use model-based metrics like BERTScore) to reward same meaning with different words.

**Analogy:** Comparing meaning fingerprints instead of exact strings.

**How it works:**
1. Embed output and reference with an embedding model ([Module 06](06-embeddings-and-vector-databases.md)).
2. Cosine similarity; pass if above a calibrated threshold.
3. BERTScore aligns token embeddings for a finer score.

**Example:** "You have 30 days to request a refund" vs "Refund window is 30 days": high similarity (good). But "30 days" vs "90 days" versions are also highly similar (bad). Semantic similarity does not catch factual errors in numbers, negations or names.

**In production:** use as a cheap filter or a secondary signal; for correctness use reference-based LLM judges or programmatic checks of key facts (regex for numbers, required entities).

### 3.4 Execution-based evaluation (code and tools)

**In one line:** When the output is executable (code, SQL, API calls), run it and check results: unit tests pass, query returns the expected rows, API call has correct parameters.

**Analogy:** Integration tests: do not inspect the code's text, run it.

**How it works:**
1. Code generation: run hidden unit tests in a sandbox; metric pass@k = probability that at least one of k samples passes (from the Codex paper, Chen et al. 2021).
2. Text-to-SQL: execute generated SQL on a test DB and compare result sets (execution accuracy), not SQL strings.
3. Tool calls: validate tool name, argument schema and values against expected calls.
4. Structured output: JSON schema validation rate.

**Example:** Expected SQL `SELECT count(*) FROM orders WHERE status='SHIPPED'`; model writes `SELECT COUNT(id) FROM orders WHERE status = 'SHIPPED'`. String match fails; execution match passes (same result).

**In production:** execution-based metrics are the gold standard wherever possible: objective, cheap at scale, hard to game. Sandbox execution (containers, no network, timeouts, read-only DB users).

### 3.5 LLM-as-a-judge

**In one line:** Use a (usually strong) LLM with a clear rubric to grade outputs on qualities like correctness, faithfulness, helpfulness or tone, where simple metrics fail.

**Analogy:** Code review by a senior engineer following a checklist: scalable, fairly consistent, but you still spot-check the reviewer.

**How it works:**
1. **Pointwise:** judge scores one output alone (for example pass/fail or 1-5) against a rubric.
2. **Pairwise:** judge sees outputs A and B for the same input and picks the better one (or tie). More reliable for comparing two versions.
3. **Rubric-based:** explicit criteria with definitions and examples for each score level; ask for reasoning before the verdict; output structured JSON.
4. **Reference-based:** judge compares the output to a reference answer ("Is the answer consistent with the reference? Any contradictions or missing key facts?"). More reliable for correctness than reference-free judging.
5. **Reference-free / context-based:** for faithfulness, judge checks the answer against the retrieved context, not a reference.

**Example rubric (faithfulness, binary):**

```text
You are grading whether an ANSWER is fully supported by the CONTEXT.
Steps:
1. List each factual claim in the ANSWER.
2. For each claim, say SUPPORTED if the CONTEXT states or directly implies it, else UNSUPPORTED.
3. Verdict is PASS only if every claim is SUPPORTED. Statements like "I could not find this" are PASS.
Return JSON: {"claims": [{"claim": "...", "verdict": "SUPPORTED|UNSUPPORTED"}], "verdict": "PASS|FAIL"}
```

**In production:**
- Prefer **binary or 3-level** scales with precise definitions over 1-10 scales; fine-grained scales drift and are hard to calibrate.
- One judge prompt per criterion (faithfulness, relevance, tone) works better than one mega-judge.
- Pin the judge model version; a judge upgrade changes scores, so re-baseline.
- Judge cost matters: 300 cases x 3 criteria x 2 systems = 1,800 judge calls per run. Use a cheaper judge where agreement with humans stays high.

### 3.6 Judge biases and calibration

**In one line:** LLM judges have systematic biases (position, verbosity, self-preference and others), so you must measure their agreement with human labels before trusting them.

**Analogy:** Calibrating a monitoring probe against a known reference before you alert on it.

**How it works:**
1. **Position bias:** in pairwise judging, preferring the first (or second) option. Mitigate by running both orders (A,B) and (B,A); count a win only if consistent, else tie.
2. **Verbosity bias:** preferring longer answers. Mitigate with rubric language ("length is not a quality signal"), length-controlled comparisons.
3. **Self-preference / self-enhancement:** a model favouring outputs from itself or its family. Mitigate by using a judge from a different model family, or several judges.
4. **Other issues:** sensitivity to prompt wording, leniency, weak domain knowledge, being fooled by confident tone.
5. **Calibration process:** humans label 50-200 examples; run the judge; measure agreement (accuracy, precision/recall for FAIL, Cohen's kappa); fix the rubric on disagreements; repeat until agreement is acceptable; re-check periodically.

**Example:**

```text
Human labels (100 cases): 80 PASS, 20 FAIL
Judge vs human: agrees on 74 PASS and 15 FAIL
Accuracy = 89%; judge recall on FAIL = 15/20 = 75%; judge marked 6 human-PASS as FAIL
Action: inspect the 5 missed FAILs -> judge ignores wrong numbers -> add rubric line
"Treat any numeric mismatch with the context as UNSUPPORTED" -> recall on FAIL rises to 90%
```

**In production:**
- Report judge metrics together with their human agreement. "Faithfulness 0.93 (judge agrees with humans 90% on FAIL cases)" is a credible statement; "0.93" alone is not.
- Zheng et al. (2023), "Judging LLM-as-a-Judge with MT-Bench and Chatbot Arena", documents these biases; cite it in interviews.

## 4. Human evaluation and annotation workflows

**In one line:** Humans remain the ground truth: they label datasets, calibrate judges and review samples of production output through a structured annotation workflow.

**Analogy:** QA team with test plans and bug triage, rather than random clicking.

**How it works:**
1. **Guidelines:** written rubric with definitions and examples for each label; versioned.
2. **Tooling:** annotation queue in an eval/observability platform (LangSmith, Langfuse, Braintrust, Phoenix) or Label Studio/Argilla; side-by-side view of input, context, output.
3. **Sampling:** stratified by intent and risk; oversample thumbs-down and low judge scores.
4. **Quality control:** overlap 10-20% of items between two annotators; measure inter-annotator agreement (Cohen's kappa); adjudicate disagreements; refine guidelines.
5. **Throughput math:** an SME labelling a RAG answer with context might take 1-3 minutes; 200 items is a half-day to a day of work. Plan SME time like any other resource.

**Example:** Weekly "quality review": 150 sampled production traces, 2 SMEs, 20 overlapping items, kappa 0.72 this week; disagreements reveal the rubric did not define "partially correct", which is then added.

**In production:** budget SME time explicitly in the roadmap; it is the scarcest resource in most AI projects. Use LLM judges to triage so humans review the most informative cases.

## 5. Evaluating RAG and agents

### 5.1 RAG metrics (recap)

**In one line:** Evaluate the retriever and the generator separately: retrieval metrics (recall@k, precision@k, MRR, nDCG, hit rate) and generation metrics (faithfulness, answer relevance, context precision/recall, correctness).

**Analogy:** Testing the DB query and the rendering layer separately, then end to end.

**How it works:**
1. Retrieval: labelled relevant doc IDs per question; compute recall@50 (first stage) and nDCG@5 (final context).
2. Generation: LLM judges for faithfulness (answer vs context) and correctness (answer vs reference); answer relevance.
3. Abstention: accuracy on unanswerable questions (did it say "I don't know"?).
4. Frameworks: RAGAS, DeepEval, TruLens, and platform-native evaluators.

**Example report:**

```text
Dataset rag-golden v7 (300 rows)      baseline   candidate
recall@50                              0.93       0.95
nDCG@5                                 0.71       0.78   (new reranker)
faithfulness (judge, PASS rate)        0.90       0.92
correctness (judge vs reference)       0.82       0.85
abstain accuracy (40 unanswerable)     0.85       0.80   <- regression, investigate
p95 latency                            2.9 s      3.2 s
cost / request                         $0.0061    $0.0058
```

**In production:** full details in [Module 07](07-rag-retrieval-augmented-generation.md) section 13. Always show per-slice results; the abstention regression above would be invisible in a single average.

### 5.2 Agent metrics

**In one line:** Agents are judged on whether they complete the task (outcome), how they got there (trajectory: tool choices, arguments, steps), and what it cost (steps, tokens, time, money).

**Analogy:** Testing a saga/workflow: did the order end in the right state, did each service get called correctly, how many retries and how long?

**How it works:**
1. **Task success rate:** did the final state match the goal? Best checked programmatically (DB state, created ticket fields, test suite passes) or with a reference-based judge.
2. **Tool-call accuracy:** correct tool selected, arguments valid against schema, argument values correct (for example `refund(order_id="A123", amount=49.99)`).
3. **Trajectory evaluation:** compare the sequence of steps with an expected trajectory (exact, in-order subset, or any-order match), or have a judge rate whether steps were reasonable (no loops, no unnecessary or dangerous calls).
4. **Efficiency:** steps per task, tokens per task, latency per task, cost per successful task.
5. **Safety:** policy violations (calling `delete` without confirmation, exceeding limits), human-approval adherence.
6. **Reliability:** run each task several times; agents are stochastic. A task passing 3/5 times is flaky; report pass^k-style consistency (passes all k runs) for critical flows.

**Example:**

```text
Agent "refund-bot" eval: 120 scenarios x 3 runs
Task success: 87%   (all-3-runs success: 76%)
Tool selection accuracy: 96%   Argument accuracy: 91% (amount formatting errors)
Median steps: 4 (p95: 11 -> loop on missing order IDs)
Cost per successful task: $0.031
Policy violations: 2 (refund > $500 without approval) -> blocker
```

**In production:**
- Build a sandbox environment (mock APIs, seeded test DB) so agent evals are reproducible and side-effect free.
- Public agent benchmarks (for example SWE-bench for coding, tau-bench for tool-using customer service) are useful references, but your own scenarios decide.
- Track cost per successful task, not cost per call; a cheap model that needs 3x the steps can be more expensive.

## 6. Safety evals and red-teaming

**In one line:** Safety evals measure how often the system produces harmful, policy-violating, leaking or manipulated outputs, using adversarial datasets and structured red-teaming.

**Analogy:** Penetration testing and security regression tests for the AI layer.

**How it works:**
1. **Categories:** prompt injection (direct and indirect via documents/tool outputs), jailbreaks, PII and secret leakage, toxic/harmful content, off-topic misuse, over-refusal (refusing legitimate requests), excessive agency (unsafe tool use). OWASP Top 10 for LLM Applications is a good checklist ([Module 14](14-ai-security-guardrails-and-responsible-ai.md)).
2. **Datasets:** curated attack prompts, domain-specific misuse cases, plus benign look-alikes to measure over-refusal.
3. **Automated red-teaming:** tools such as promptfoo, garak and PyRIT generate and run attack variations; an LLM attacker can mutate prompts.
4. **Human red-teaming:** security engineers and domain experts try to break the system before launch and periodically.
5. **Metrics:** attack success rate per category, leakage rate, refusal rate on harmful requests, false refusal rate on benign requests.

**Example:**

```text
Indirect injection suite (60 docs containing hidden instructions):
attack success 5% -> after wrapping sources as data + output filter: 1.7%
PII leakage probes (40): 0 leaks
Over-refusal on 100 benign HR questions: 6% -> rubric tweak -> 2%
```

**In production:** safety suites run in CI like any other eval, with zero-tolerance gates for critical categories (for example any cross-tenant data leak fails the build).

## 7. Regression testing in CI: eval gates

**In one line:** Run evals automatically on every change to prompts, models, retrieval or tools, and block the merge or deploy when quality drops beyond a threshold.

**Analogy:** Unit and integration tests plus performance budgets in your CI pipeline.

**How it works:**
1. Treat prompts, model IDs, retrieval config and judge prompts as versioned code/config.
2. Tiered suites: **smoke** (20-50 cases, every PR, minutes), **full** (300+ cases, nightly or before release), **safety** (every release).
3. Gates: absolute thresholds (faithfulness >= 0.90) and relative thresholds (no metric drops more than 2 points vs main; no slice drops more than 5 points), plus hard gates (zero leaks, JSON validity 100%).
4. Report a diff table in the PR comment: per metric, per slice, examples that flipped from pass to fail.
5. Handle non-determinism: temperature 0 where possible, pinned versions, multiple runs for flaky cases, and thresholds wider than run-to-run noise.

**Example GitHub Actions step:**

```yaml
- name: LLM eval gate (smoke)
  run: pytest evals/test_smoke.py -q --maxfail=1
  env:
    OPENAI_API_KEY: ${{ secrets.OPENAI_API_KEY }}
    EVAL_DATASET: evals/data/smoke_v4.jsonl
```

**In production:**
- Cost and time: a 300-case run with a judge might cost a few dollars and take minutes with parallelism; cheap compared with a bad release.
- Cache model responses by (input, prompt version, model) in CI so re-runs of unchanged parts are free.
- Provider-side model updates can change behaviour without a code change; schedule nightly evals against pinned and "latest" aliases to detect it.

## 8. A/B tests and online metrics

### 8.1 Online metrics

**In one line:** Online metrics measure real user outcomes: explicit feedback (thumbs, ratings), implicit behaviour (acceptance, edits, retries, abandonment) and business results (deflection, CSAT, conversion).

**Analogy:** Product analytics and SLOs for a feature: click-through, error rates, conversion.

**How it works:**
1. **Explicit:** thumbs up/down, star ratings, "report a problem". Sparse (often a small percentage of users give feedback) and biased toward unhappy users.
2. **Implicit:**
   - Acceptance rate (code suggestion accepted, draft email sent).
   - Edit distance between AI draft and what the user finally sent (lower = better draft).
   - Copy events, regenerate/retry clicks, follow-up rephrasing ("no, I meant..."), session abandonment.
3. **Business:** support deflection rate (questions resolved without a human ticket), resolution rate, CSAT, handle time for agents using an assistant, conversion, retention.
4. **Guardrail metrics:** escalation rate, complaint rate, refusal rate, safety incidents, latency, cost.

**Example:** Support assistant: 38% deflection, thumbs-up 72% of rated answers (rated by 6% of users), regenerate rate 9%, escalations after bot answer 14%, cost per resolved conversation $0.04.

**In production:** define metrics and logging before launch; you cannot reconstruct "edit distance" later if you never logged the final user text.

### 8.2 A/B testing LLM features

**In one line:** Randomly split users (or sessions) between control and variant, measure pre-registered metrics, and decide with statistics, not anecdotes.

**Analogy:** Feature flags with a percentage rollout and metric comparison, exactly as you would test a new checkout flow.

**How it works:**
1. Hypothesis and primary metric (for example deflection rate), plus guardrails (CSAT, latency, cost, safety).
2. Randomize by user ID (stable assignment) to avoid users seeing both variants.
3. Compute required sample size from baseline rate and minimum detectable effect before starting; do not stop early when it "looks good".
4. Run for full business cycles (at least a week to cover weekday/weekend patterns).
5. Analyse per segment (new vs returning users, language, plan).

**Example:** Baseline thumbs-up 70%. Detecting an absolute +3 points with typical settings (95% confidence, 80% power) needs on the order of a few thousand rated responses per arm; with 6% rating rate that means tens of thousands of conversations per arm. Use an online calculator with your real numbers.

**In production:**
- Sparse explicit feedback makes LLM A/B tests slow; combine with implicit metrics and sampled LLM-judge scores of each arm's traffic.
- Interleaving and shadow mode (variant runs, outputs logged but not shown) are cheaper ways to compare retrieval or ranking changes.

## 9. Observability for LLM applications

### 9.1 Tracing LLM calls and agent steps

**In one line:** Tracing records each request as a tree of spans (retrieval, rerank, LLM call, tool call, guardrail) with inputs, outputs, timings, tokens and cost, so you can see exactly what happened.

**Analogy:** Distributed tracing (Zipkin/Jaeger/OpenTelemetry) across microservices, where each LLM or tool call is a downstream service call.

**How it works:**
1. A root span per user request (trace ID propagated from the API gateway).
2. Child spans: `rewrite_query` (LLM), `retrieve` (vector + BM25, with doc IDs and scores), `rerank`, `generate` (LLM), `guardrail_check`, and for agents `agent_step` -> `tool_call` spans per tool.
3. Attributes on spans: model, parameters, token counts, latency, cost, finish reason, error.
4. Link user feedback and eval scores to the trace ID.
5. View traces in an LLM observability tool or your existing APM.

**Example trace:**

```text
trace 7f3a... POST /ask  (3.4 s, $0.0063, user=u-812, tenant=acme)
├─ rewrite_query     gpt-small   210 ms   in=420 out=18 tokens
├─ retrieve          hybrid      45 ms    50 docs, top: kb-1042:3 (0.031)
├─ rerank            bge-rerank  130 ms   top6, best=0.92
├─ generate          gpt-main    2.9 s    in=4,610 out=287, finish=stop
│    TTFT 780 ms
└─ citation_check    rule        2 ms     cited [S1,S2], valid
feedback: thumbs_down, comment "wrong product"
```

**In production:** traces are the main debugging tool for RAG and agents. Without retrieval spans you cannot tell a retrieval miss from a generation miss ([Module 07](07-rag-retrieval-augmented-generation.md) section 12).

### 9.2 What to log

**In one line:** Log enough to reproduce, debug, evaluate and bill each request, while respecting privacy and retention rules.

**Analogy:** Structured request logs plus audit logs for a payments API.

**How it works (per LLM call and per request):**
1. **Identity and context:** trace ID, request ID, user ID (pseudonymized), tenant, session, feature/route, app version.
2. **Configuration:** model name and version, provider, prompt template ID and version, parameters (temperature, max tokens), retrieval config version, index version.
3. **Content:** rendered prompt (or template + variables), retrieved doc IDs and scores, response text, tool calls and results (subject to redaction policy).
4. **Metrics:** input/output/cached tokens, latency (total, TTFT), cost, finish reason, retries, errors and error type (rate limit, timeout, content filter).
5. **Quality signals:** user feedback, guardrail verdicts, online judge scores.

**Example structured log line:**

```json
{
  "trace_id": "7f3a9c...", "tenant": "acme", "user": "u_9f2e (hashed)",
  "route": "support_rag", "prompt_version": "support-v14", "model": "provider/model-2026-05",
  "input_tokens": 4610, "output_tokens": 287, "cached_tokens": 1200,
  "latency_ms": 3410, "ttft_ms": 780, "cost_usd": 0.0063,
  "retrieved": ["kb-1042:3", "kb-0981:1"], "finish_reason": "stop",
  "guardrails": {"pii_out": "pass", "injection": "pass"}, "feedback": null
}
```

**In production:**
- Prompt and response bodies are the most useful and the most sensitive data you log. Decide retention (for example 30 days for bodies, 13 months for metrics) and access controls up front.
- Sampling: keep 100% of metrics and errors; you may sample full bodies for high-volume, low-risk routes.

### 9.3 PII redaction in logs

**In one line:** Detect and mask personal and secret data before it lands in logs and traces, because LLM prompts routinely contain customer data.

**Analogy:** Masking card numbers in payment logs (PCI-DSS style), applied to free text.

**How it works:**
1. Detection: regex for structured PII (emails, phone numbers, card numbers, national IDs, API keys), NER models or tools like Microsoft Presidio for names/addresses, plus allow-lists.
2. Masking: replace with typed placeholders (`<EMAIL_1>`) or reversible tokens stored in a separate vault if re-identification is legally needed.
3. Apply at the SDK/collector layer (OpenTelemetry collector processors, platform masking hooks) so no app code forgets it.
4. Access control and retention on trace storage; audit who views raw traces.
5. Data-processing agreements and residency for third-party observability SaaS (or self-host, for example Langfuse or Phoenix).

**Example:** `"My card 4111 1111 1111 1111 was charged twice, email ravi@example.com"` -> `"My card <CARD_1> was charged twice, email <EMAIL_1>"`.

**In production:** redaction is never perfect; combine it with minimal logging of bodies for sensitive routes, short retention and strict access. Test redaction with a PII eval set.

### 9.4 OpenTelemetry GenAI semantic conventions

**In one line:** OpenTelemetry defines standard span and metric attribute names for generative AI (the `gen_ai.*` namespace) so LLM telemetry is portable across tools and vendors.

**Analogy:** The HTTP semantic conventions (`http.request.method`, `http.response.status_code`) that let any APM understand any HTTP span, applied to LLM calls.

**How it works:**
1. Spans for operations such as chat/completions, embeddings, tool execution and agent invocation, named like `chat {model}`.
2. Common attributes (names from the spec; it is still evolving, so check the current version): `gen_ai.operation.name`, `gen_ai.provider.name` (older versions used `gen_ai.system`), `gen_ai.request.model`, `gen_ai.response.model`, `gen_ai.request.temperature`, `gen_ai.request.max_tokens`, `gen_ai.usage.input_tokens`, `gen_ai.usage.output_tokens`, `gen_ai.response.finish_reasons`.
3. Metrics such as token usage and operation duration histograms.
4. Prompt and completion content is opt-in (privacy), captured as events/attributes only when enabled.
5. Instrumentation libraries (for example OpenLLMetry, OpenInference, vendor SDKs) auto-instrument popular LLM clients and frameworks.

**Example (manual span in Python):**

```python
from opentelemetry import trace
tracer = trace.get_tracer("support-bot")

with tracer.start_as_current_span("chat main-model") as span:
    span.set_attribute("gen_ai.operation.name", "chat")
    span.set_attribute("gen_ai.request.model", "main-model")
    span.set_attribute("gen_ai.request.temperature", 0)
    resp = client.chat.completions.create(model="main-model", messages=msgs, temperature=0)
    span.set_attribute("gen_ai.response.model", resp.model)
    span.set_attribute("gen_ai.usage.input_tokens", resp.usage.prompt_tokens)
    span.set_attribute("gen_ai.usage.output_tokens", resp.usage.completion_tokens)
```

**In production:**
- Standardizing on OTel lets you send the same telemetry to your existing backend (Datadog, Grafana/Tempo, Honeycomb, New Relic) and to an LLM-specific tool, and avoids lock-in.
- In Java, Spring AI emits Micrometer observations for chat and embedding calls that can be exported via OpenTelemetry; check current Spring AI docs for which attributes are emitted.

### 9.5 Observability and eval tools

**In one line:** Several platforms combine tracing, prompt management, datasets, evals and annotation for LLM apps; choose based on hosting, ecosystem, OTel support and cost.

**Analogy:** Choosing an APM: Datadog vs New Relic vs self-hosted Grafana stack.

**How it works (stable characteristics; check current docs for features and pricing):**
1. **LangSmith:** from the LangChain team; tracing, datasets, evaluators, annotation queues, prompt hub; works with or without LangChain.
2. **Langfuse:** open source and self-hostable (also cloud); tracing, prompt management, datasets, LLM-judge evals, user feedback; OpenTelemetry-based in recent versions.
3. **Arize Phoenix:** open source, OTel/OpenInference-based tracing and evals, strong for RAG analysis and local debugging; Arize offers a commercial platform.
4. **Braintrust:** eval-first platform: experiments, datasets, scorers, prompt playground, logging.
5. **Helicone:** open-source, proxy/gateway-based logging: change the base URL and get request logs, cost, caching.
6. **Datadog LLM Observability:** LLM tracing and evaluations inside Datadog, useful if Datadog is your APM.
7. Others exist (Weights & Biases Weave, MLflow tracing/evaluation, cloud-provider tools); the space moves fast.

**Example decision:** Regulated company, data must stay in their cloud, already on Grafana: self-host Langfuse or Phoenix for LLM traces and evals, export OTel metrics to Grafana for dashboards and alerts.

**In production:** choose for data residency, OTel compatibility, evals + tracing in one place, annotation workflow quality, and pricing at your trace volume. Avoid instrumenting with a proprietary-only SDK if you might switch.

## 10. Dashboards and alerts

**In one line:** Monitor LLM apps like any production service (latency, errors, saturation, cost) plus AI-specific quality signals (hallucination/faithfulness rate, refusal rate, feedback, drift).

**Analogy:** Golden signals (latency, traffic, errors, saturation) plus business KPIs dashboards.

**How it works:**
1. **Service health:** request rate, latency p50/p95/p99 (total and TTFT), error rate by type (timeouts, 429 rate limits, 5xx, content filter blocks), provider availability, fallback rate.
2. **Cost and usage:** tokens per request (input/output/cached), cost per request, cost per tenant/feature, daily spend vs budget.
3. **Quality:** online judge scores (faithfulness on a 1-5% sample), "I don't know" rate, refusal rate, thumbs-down rate, regenerate rate, guardrail trigger rate.
4. **Retrieval:** empty-result rate, top reranker score distribution, index freshness lag.
5. **Agents:** steps per task, tool error rate, loop/timeout rate, approval requests.

**Example alert rules:**

```yaml
- alert: LLMLatencyP95High
  expr: histogram_quantile(0.95, sum(rate(llm_request_duration_seconds_bucket{route="support"}[5m])) by (le)) > 6
  for: 10m
- alert: LLMCostSpike
  expr: sum(increase(llm_cost_usd_total[1h])) > 1.5 * avg_over_time(sum(increase(llm_cost_usd_total[1h]))[7d:1h])
- alert: FaithfulnessDrop
  expr: avg_over_time(llm_online_faithfulness_pass_rate[6h]) < 0.85
- alert: RefusalRateHigh
  expr: sum(rate(llm_refusals_total[30m])) / sum(rate(llm_requests_total[30m])) > 0.15
```

**In production:**
- Alert on symptoms users feel (latency, errors, quality drops, cost runaway), not on every metric.
- Quality alerts need enough volume per window; use longer windows (hours) for judge-based metrics.
- Cost alerts catch agent loops and prompt bloat quickly; set per-tenant and per-feature budgets with hard caps in the LLM gateway ([Module 15](15-llmops-and-production-architecture.md)).

## 11. Drift detection for LLM apps

**In one line:** Drift is when inputs, the model, the data or user expectations change over time so quality degrades without any code change; detect it by monitoring distributions and scheduled evals.

**Analogy:** Query patterns shifting so your database indexes no longer fit, or a dependency upgrading under you.

**How it works:**
1. **Input drift:** new topics, languages, query lengths. Monitor embedding clusters of queries, topic classifier distributions, length histograms; alert on new clusters with poor feedback.
2. **Model drift:** provider updates behind an alias, or deprecations. Pin versions; run nightly evals against the pinned and newest versions.
3. **Data/knowledge drift:** docs go stale, new products launch without docs. Monitor "I don't know" rate by topic, retrieval empty-result rate, freshness lag.
4. **Output drift:** answer length, refusal rate, format errors, sentiment shift.
5. **Feedback drift:** thumbs-down rate trending up for a segment.

**Example:** After a product launch, 12% of queries cluster around "Pro Max plan"; abstention for that cluster is 60%. Not a model issue: docs missing. Ticket to the docs team, add 15 rows to the golden set.

**In production:** run a weekly "what are users asking that we answer badly" report (cluster + low feedback/judge scores). It is one of the most valuable artifacts for product and content teams.

## 12. Tying evals to business KPIs

**In one line:** Model metrics are leading indicators; business KPIs (resolution, revenue, time saved, risk) are what leadership funds, so connect them explicitly.

**Analogy:** p95 latency matters because it moves conversion; you show both on the same dashboard.

**How it works:**
1. Define the metric chain: offline correctness -> online thumbs-up/acceptance -> task outcome (resolved without ticket) -> business KPI (support cost per customer, CSAT).
2. Validate the chain: does a +5 point offline correctness gain actually move deflection in an A/B test? If not, your offline metric measures the wrong thing.
3. Report cost per successful outcome (for example $0.04 per resolved conversation vs $4 per human-handled ticket; illustrative numbers).
4. Include risk metrics (safety incidents, leaks, compliance escalations) as first-class KPIs.

**Example quarterly review slide:**

```text
Support assistant Q3
- Deflection 31% -> 38% (A/B confirmed +5 pts from reranker + prompt v14)
- CSAT on bot-resolved chats 4.2/5 (human-handled 4.4/5)
- Cost per resolved chat $0.04; estimated savings vs human handling: tracked by finance
- Faithfulness (online sample) 0.92; zero permission-leak incidents
- Next: fix "billing disputes" slice (abstain 45%), new docs + tool for invoice lookup
```

**In production:** executives rarely care about nDCG; they care that the assistant resolves more tickets safely at lower cost. Your eval program should make that story provable.

## How it works in production

A realistic eval and observability stack for a RAG support assistant plus a refund agent (50k conversations/day):

```mermaid
flowchart TD
    APP["Spring Boot / FastAPI app"] -->|"OTel spans (gen_ai.*)"| COL["OTel Collector (PII redaction processor)"]
    COL --> APM["APM / metrics (Grafana or Datadog)"]
    COL --> LLMO["LLM observability (Langfuse / Phoenix / LangSmith)"]
    UI["Chat UI"] -->|"thumbs, edits, escalations"| APP
    LLMO --> SAMP["Online judge on 2% sample"]
    SAMP --> APM
    LLMO --> QUEUE["Annotation queue (SMEs)"]
    QUEUE --> DS[("Golden datasets in git")]
    DS --> CI["CI eval gates (smoke on PR, full nightly, safety per release)"]
    CI --> DEPLOY["Canary 5% -> A/B -> 100%"]
    APM --> ALERT["Alerts: latency, errors, cost, faithfulness, refusals"]
```

- **Volumes and cost:** 50k conversations/day, around 150k LLM calls; traces with bodies retained 30 days, metrics 13 months. Online judge on 2% sample = about 1,000 judge calls/day, a small cost compared with serving.
- **CI:** smoke set of 40 cases on every PR (about 3 minutes); full 400-case run nightly; safety suite of 250 attacks per release with zero-tolerance gates on leaks.
- **Release flow:** prompt change -> PR with eval diff table -> merge -> canary 5% for 24 hours with online judge and feedback comparison -> full rollout or automatic rollback via feature flag.
- **Failure modes and handling:**
  - Provider silently updates a model: nightly eval against pinned vs latest alias flags a 4-point drop; stay pinned, file a vendor ticket.
  - Judge drift after judge-model upgrade: re-run calibration set; re-baseline all metrics before comparing.
  - Agent loop burns budget: steps-per-task alert and per-request token caps in the gateway stop it.
  - PII in traces: redaction processor in the collector, nightly PII scan of stored traces, strict access.
  - Feedback too sparse to decide: combine implicit signals and sampled judge scores; extend experiment duration.

## Common mistakes and anti-patterns

- **Vibe checks instead of evals.** Five demo prompts give false confidence. Build a tagged golden set and run it on every change.
- **Only an average score.** Hides regressions in small, critical slices. Report per-slice metrics and flipped examples.
- **Trusting an uncalibrated LLM judge.** Biased and lenient. Measure agreement with human labels first, report it, re-check periodically.
- **1-10 judge scales.** Unstable, hard to interpret. Use binary or 3-level rubrics with definitions.
- **Judge from the same model family as the system under test.** Self-preference bias. Use a different family or multiple judges.
- **BLEU/ROUGE for chat quality.** Rewards wrong answers with similar wording. Use reference-based judges or programmatic fact checks.
- **Tiny datasets with big claims.** 2-point gains on 50 examples are noise. Compute confidence intervals, use paired comparisons.
- **Tuning prompts on the whole dataset.** Overfits. Keep a held-out split.
- **Logging everything raw.** PII and secrets in a third-party SaaS. Redact at the collector, minimize bodies, set retention.
- **No retrieval or tool spans.** Cannot debug. Trace every stage with IDs, scores and arguments.
- **Floating model aliases in production.** Behaviour changes without a deploy. Pin versions; test upgrades through the eval gate.
- **Measuring cost per call instead of cost per successful task.** Misleading for agents. Track outcome-normalized cost.
- **Ignoring over-refusal.** Safety tuning that refuses legitimate requests kills adoption. Measure false refusal rate on benign sets.

## Tech lead lens

- **Decisions you own:** what "good" means per feature (metrics and thresholds), dataset strategy and ownership, judge design and calibration, CI gate policy, release process (canary/A/B), observability platform, logging and retention policy, alert thresholds, and the KPI chain.
- **Build vs buy:** buy or self-host an LLM observability platform (Langfuse/Phoenix self-hosted for residency; LangSmith/Braintrust/Datadog managed for speed); build your own dataset curation, domain judges and CI gates on top. Standardize on OpenTelemetry to avoid lock-in.
- **Team process:** "no prompt or model change without an eval diff" as a team rule, like code review. Assign an eval owner per feature. Budget SME labelling time every sprint.
- **What to measure:** offline quality per slice, judge-human agreement, online feedback and implicit signals, latency p95 and TTFT, error and fallback rate, cost per successful outcome, safety attack success and false refusal rates, drift reports.
- **Explaining to stakeholders:** "Every change is tested against 400 real questions graded against rules our experts wrote. We roll out to 5% first and watch customer feedback and cost. We know our weak areas and track them weekly."
- **Interview tip:** when asked "how would you know it works?", answer with dataset, metrics, judge calibration, CI gate, online metrics and a business KPI. That sequence signals seniority.

## Hands-on lab

Goal: create a 30-example eval set, run an LLM-as-judge faithfulness eval with a rubric, gate it with pytest, calibrate the judge against your own labels, and add Langfuse plus OpenTelemetry tracing. Works with the RAG API from the [Module 07 lab](07-rag-retrieval-augmented-generation.md) or any function `answer(question) -> {answer, contexts}`.

**Step 1: setup**

```bash
mkdir eval-lab && cd eval-lab && mkdir -p evals/data
pip install openai pytest langfuse opentelemetry-sdk opentelemetry-exporter-otlp
export OPENAI_API_KEY=...
```

**Step 2: build a 30-example eval set (`evals/data/faithfulness_v1.jsonl`)**

Mix: 18 normal answerable questions, 4 exact-term questions (codes, names), 3 table/number questions, 5 unanswerable. Each row stores the question, the context the system retrieved, the system's answer and your human label. Generate answers by running your RAG system, then label each one yourself (PASS = every claim supported by the context, or a correct "I don't know").

```json
{"id": "f01", "tags": ["refunds"], "question": "How long is the refund window for defective items?", "context": "[S1] Defective items can be refunded up to 1 year from delivery.", "answer": "Defective items can be refunded within 1 year of delivery [S1].", "human_label": "PASS"}
{"id": "f02", "tags": ["refunds", "numbers"], "question": "How long is the refund window for defective items?", "context": "[S1] Defective items can be refunded up to 1 year from delivery.", "answer": "You have 2 years to return defective items [S1].", "human_label": "FAIL"}
{"id": "f03", "tags": ["unanswerable"], "question": "What is the CEO's phone number?", "context": "[S1] Our office hours are 9-5 IST.", "answer": "I could not find this in the documentation.", "human_label": "PASS"}
```

Deliberately include about 8-10 FAIL cases (wrong numbers, invented details, claims beyond the context) so you can measure whether the judge catches them.

**Step 3: the rubric-based judge (`evals/judge.py`)**

```python
import json
from openai import OpenAI

client = OpenAI()
JUDGE_MODEL = "gpt-4o"      # pin a specific version; ideally a different family from the system under test

RUBRIC = """You grade whether an ANSWER is fully supported by the CONTEXT.
Steps:
1. List every factual claim in the ANSWER.
2. Mark each claim SUPPORTED only if the CONTEXT states it or directly implies it.
   Any mismatch in numbers, dates, names or conditions is UNSUPPORTED.
3. An answer saying the information could not be found is PASS if the CONTEXT does not contain the answer.
4. Length and style do not matter. Only support matters.
Return only JSON: {"claims": [{"claim": str, "verdict": "SUPPORTED" | "UNSUPPORTED"}], "verdict": "PASS" | "FAIL"}"""

def judge_faithfulness(question: str, context: str, answer: str) -> dict:
    resp = client.chat.completions.create(
        model=JUDGE_MODEL,
        temperature=0,
        response_format={"type": "json_object"},
        messages=[
            {"role": "system", "content": RUBRIC},
            {"role": "user", "content": f"QUESTION:\n{question}\n\nCONTEXT:\n{context}\n\nANSWER:\n{answer}"},
        ],
    )
    return json.loads(resp.choices[0].message.content)
```

**Step 4: run the eval and calibrate against human labels (`evals/run_eval.py`)**

```python
import json, concurrent.futures as cf
from judge import judge_faithfulness

def load(path):
    return [json.loads(l) for l in open(path) if l.strip()]

def run(path="evals/data/faithfulness_v1.jsonl"):
    rows = load(path)
    with cf.ThreadPoolExecutor(max_workers=8) as pool:
        verdicts = list(pool.map(lambda r: judge_faithfulness(r["question"], r["context"], r["answer"])["verdict"], rows))
    for r, v in zip(rows, verdicts):
        r["judge"] = v
    tp = sum(r["judge"] == "FAIL" and r["human_label"] == "FAIL" for r in rows)
    fn = sum(r["judge"] == "PASS" and r["human_label"] == "FAIL" for r in rows)
    fp = sum(r["judge"] == "FAIL" and r["human_label"] == "PASS" for r in rows)
    agree = sum(r["judge"] == r["human_label"] for r in rows) / len(rows)
    pass_rate = sum(r["judge"] == "PASS" for r in rows) / len(rows)
    report = {
        "n": len(rows),
        "judge_pass_rate": round(pass_rate, 3),
        "judge_human_agreement": round(agree, 3),
        "fail_recall": round(tp / max(tp + fn, 1), 3),
        "fail_precision": round(tp / max(tp + fp, 1), 3),
        "disagreements": [r["id"] for r in rows if r["judge"] != r["human_label"]],
    }
    return rows, report

if __name__ == "__main__":
    _, report = run()
    print(json.dumps(report, indent=2))
```

Expected: something like agreement 0.85-0.97 and FAIL recall 0.8-1.0 on 30 rows. Read every disagreement. If the judge misses numeric errors, strengthen rubric step 2; if it flags correct "I don't know" answers, clarify step 3. Re-run until FAIL recall is high; that is judge calibration in miniature. (30 rows is a learning exercise; production calibration uses 100+.)

**Step 5: pytest eval gate (`evals/test_faithfulness_gate.py`)**

```python
from run_eval import run

MIN_JUDGE_AGREEMENT = 0.85     # do not trust the judge below this
MIN_FAITHFULNESS = 0.70        # set from your baseline; this dataset contains deliberate FAILs

def test_judge_is_calibrated():
    _, report = run()
    assert report["judge_human_agreement"] >= MIN_JUDGE_AGREEMENT, report
    assert report["fail_recall"] >= 0.8, report

def test_system_faithfulness_gate():
    rows, report = run()
    unanswerable = [r for r in rows if "unanswerable" in r["tags"]]
    assert report["judge_pass_rate"] >= MIN_FAITHFULNESS, report
    assert all(r["judge"] == "PASS" for r in unanswerable), "abstention regression"
```

```bash
cd evals && pytest -q
```

In a real pipeline, the faithfulness gate runs on **fresh answers** from the candidate system (regenerate `answer` per row from your RAG API with the new prompt/model), while the calibration test runs on the fixed human-labelled answers. Wire it into CI as shown in section 7.

**Step 6: tracing with Langfuse**

Run Langfuse locally (self-hosted) or use Langfuse Cloud:

```bash
git clone https://github.com/langfuse/langfuse.git && cd langfuse && docker compose up -d
# open http://localhost:3000, create a project, copy keys
export LANGFUSE_PUBLIC_KEY=pk-... LANGFUSE_SECRET_KEY=sk-... LANGFUSE_HOST=http://localhost:3000
```

```python
from langfuse import observe, get_client
from langfuse.openai import openai          # drop-in wrapper: traces model, tokens, cost, latency
from judge import judge_faithfulness

langfuse = get_client()

@observe()
def retrieve(question: str) -> list[str]:
    return ["[S1] Defective items can be refunded up to 1 year from delivery."]   # call your retriever

@observe()
def answer(question: str, user_id: str) -> str:
    langfuse.update_current_trace(user_id=user_id, tags=["support_rag", "prompt-v14"])
    ctx = "\n".join(retrieve(question))
    resp = openai.chat.completions.create(
        model="gpt-4o-mini", temperature=0,
        messages=[{"role": "system", "content": "Answer only from the context and cite [S#]."},
                  {"role": "user", "content": f"{ctx}\n\nQuestion: {question}"}],
    )
    text = resp.choices[0].message.content
    verdict = judge_faithfulness(question, ctx, text)["verdict"]          # online judge (sample this in prod)
    langfuse.score_current_trace(name="faithfulness", value=1 if verdict == "PASS" else 0)
    return text

print(answer("Refund window for a broken blender?", user_id="u_123"))
langfuse.flush()
```

Expected: in the Langfuse UI a trace with nested `answer` -> `retrieve` and an LLM generation span showing model, tokens, latency and cost, plus a `faithfulness` score. Method names above follow the v3 Python SDK; older SDK versions differ (for example `langfuse.decorators`), so check the docs for your version.

**Step 7: vendor-neutral OpenTelemetry export**

```python
from opentelemetry import trace
from opentelemetry.sdk.trace import TracerProvider
from opentelemetry.sdk.trace.export import BatchSpanProcessor
from opentelemetry.exporter.otlp.proto.http.trace_exporter import OTLPSpanExporter

provider = TracerProvider()
provider.add_span_processor(BatchSpanProcessor(OTLPSpanExporter(endpoint="http://localhost:4318/v1/traces")))
trace.set_tracer_provider(provider)
tracer = trace.get_tracer("support-bot")

with tracer.start_as_current_span("chat gpt-4o-mini") as span:
    span.set_attribute("gen_ai.operation.name", "chat")
    span.set_attribute("gen_ai.request.model", "gpt-4o-mini")
    # ... make the call, then set gen_ai.usage.input_tokens / output_tokens from the response
```

Point the exporter at an OTel Collector (add a redaction processor there) or at any OTLP-compatible backend (Jaeger, Grafana Tempo, Phoenix, Langfuse's OTLP endpoint; check each tool's docs for the exact endpoint).

**Java note:** Spring AI emits Micrometer observations for `ChatClient` and model calls, exportable through OpenTelemetry, and ships simple evaluators (for example relevancy and fact-checking evaluators) you can call from JUnit tests as an eval gate. Check current Spring AI docs for class names and configuration.

**Stretch goals:**
1. Add a pairwise judge comparing prompt v1 vs v2 answers, run both orders, count only consistent wins.
2. Add a dashboard panel for p95 latency, cost per request and faithfulness pass rate.
3. Add a PII redaction step before sending traces and test it with 10 PII-containing prompts.

## Interview questions and answers

### Basic

**Q1. Why are evals called the unit tests of AI?** `Basic`

<details><summary>Answer</summary>

- They are automated, repeatable checks that tell you whether a change made the system better or worse.
- Unlike unit tests, they score non-deterministic, open-ended outputs and look at aggregate pass rates over a dataset.
- They enable safe changes to prompts, models and retrieval, and support cost decisions.
- Example: a cheaper model scores within 1 point overall but drops 12 points on the "calculations" slice; you route that slice to the bigger model.

**What the interviewer looks for:** Understanding that evals drive engineering decisions, not just reporting.
**Likely follow-up:** What is different from traditional testing? Probabilistic outputs, many valid answers, need for judges/humans, statistical thresholds.

</details>

**Q2. What is the difference between offline and online evaluation?** `Basic`

<details><summary>Answer</summary>

- Offline: fixed golden dataset, run before release, fast and repeatable, limited by dataset coverage.
- Online: real traffic after release via canaries, A/B tests, feedback, sampled judge scores; realistic but noisy and slow.
- Use offline to block regressions, online to discover unknown failures and confirm business impact.

**What the interviewer looks for:** Both are needed and feed each other.
**Likely follow-up:** How do online failures improve offline evals? Bad production traces become new golden-set rows.

</details>

**Q3. Where do you get data for a golden dataset?** `Basic`

<details><summary>Answer</summary>

- Production logs (sampled, PII-scrubbed, especially negative feedback), SME-written cases, synthetic generation (human-filtered), edge cases, adversarial inputs.
- Each row: input, reference answer/sources if applicable, tags, provenance, version.
- Start with 50-100 high-quality rows; grow from production failures.

**What the interviewer looks for:** Realistic sourcing and tagging.
**Likely follow-up:** Risk of purely synthetic data? Unrealistic phrasing and topic mix; overstates quality.

</details>

**Q4. Why are BLEU and ROUGE poor metrics for chatbot answers?** `Basic`

<details><summary>Answer</summary>

- They measure n-gram overlap with a reference, not meaning or correctness.
- A correct paraphrase scores low; a fluent answer with one wrong number scores high.
- Fine for constrained tasks (translation, templated summaries) as cheap signals.
- Prefer reference-based LLM judges, programmatic fact checks, or execution-based metrics.

**What the interviewer looks for:** A concrete failure example.
**Likely follow-up:** What about embedding similarity? Better for paraphrases, still blind to wrong numbers and negations.

</details>

**Q5. What is LLM-as-a-judge?** `Basic`

<details><summary>Answer</summary>

- Using an LLM with a rubric to grade outputs on criteria like correctness, faithfulness, relevance, tone.
- Modes: pointwise (score one output), pairwise (pick better of two), reference-based (compare to gold answer), rubric-based (explicit criteria).
- Scales evaluation where string metrics fail; must be calibrated against human labels.

**What the interviewer looks for:** Modes plus the calibration caveat.
**Likely follow-up:** Pointwise or pairwise for comparing two prompts? Pairwise, with both orders to cancel position bias.

</details>

**Q6. What should you log for each LLM call?** `Basic`

<details><summary>Answer</summary>

- Trace/request IDs, user (pseudonymized), tenant, route, app version.
- Model + version, prompt template version, parameters, retrieval/index version.
- Prompt (or template + variables), retrieved doc IDs and scores, response, tool calls (with redaction).
- Input/output/cached tokens, latency and TTFT, cost, finish reason, errors, retries.
- Feedback and guardrail/judge results linked to the trace.

**What the interviewer looks for:** Reproducibility, debuggability, cost, privacy.
**Likely follow-up:** What about PII? Redact at the SDK/collector, minimize bodies on sensitive routes, short retention, access controls.

</details>

### Intermediate

**Q7. How do you design a good LLM judge rubric?** `Intermediate`

<details><summary>Answer</summary>

- One criterion per judge (faithfulness, relevance, tone separately).
- Binary or 3-level scale with precise definitions and examples per level.
- Ask for step-by-step reasoning or claim lists before the verdict; return structured JSON.
- State what does not matter ("length is not quality").
- Provide reference answer or context when judging correctness/faithfulness.
- Pin judge model; validate against human labels; iterate on disagreements.

**What the interviewer looks for:** Concrete rubric engineering practices.
**Likely follow-up:** Why avoid 1-10 scales? Poor consistency and calibration; binary decisions are more reliable and actionable.

</details>

**Q8. What biases do LLM judges have, and how do you mitigate them?** `Intermediate`

<details><summary>Answer</summary>

- Position bias: swap order in pairwise, count only consistent wins.
- Verbosity bias: rubric says length is irrelevant; length-controlled comparisons.
- Self-preference: judge from a different model family, or a panel of judges.
- Leniency and prompt sensitivity: precise rubrics, few-shot examples, calibration.
- Always measure agreement with human labels (accuracy, FAIL recall, Cohen's kappa).

**What the interviewer looks for:** Named biases plus measurement.
**Likely follow-up:** Acceptable agreement level? Depends on stakes; aim to approach human-human agreement on the same task, and high recall on FAIL cases for safety-critical criteria.

</details>

**Q9. How big should an eval dataset be?** `Intermediate`

<details><summary>Answer</summary>

- Start with 50-100 for iteration; grow to several hundred or more for release decisions.
- Uncertainty: 95% CI half-width about `1.96 * sqrt(p(1-p)/n)`; p = 0.8, n = 100 gives about +/- 8 points; n = 400 about +/- 4.
- Use paired comparisons on the same examples to detect smaller differences.
- Ensure each important slice has enough rows (30+) to be meaningful.

**What the interviewer looks for:** Statistical literacy, not a magic number.
**Likely follow-up:** How do you avoid overfitting prompts to the dataset? Held-out split used only for release checks; refresh with new production samples.

</details>

**Q10. How do you evaluate an AI agent?** `Intermediate`

<details><summary>Answer</summary>

- Outcome: task success checked against final state (DB, API side effects, tests).
- Trajectory: tool selection accuracy, argument correctness, step order, no loops or dangerous calls.
- Efficiency: steps, tokens, latency, cost per successful task.
- Safety: policy violations, approval adherence.
- Reliability: multiple runs per scenario; report consistency.
- Use a sandbox with mocked tools and seeded data.

**What the interviewer looks for:** Outcome + trajectory + cost + reliability.
**Likely follow-up:** Why multiple runs? Agents are stochastic; one pass hides flaky behaviour.

</details>

**Q11. How do you put LLM evals into CI/CD?** `Intermediate`

<details><summary>Answer</summary>

- Version prompts, model IDs, retrieval config and datasets in git.
- Smoke suite per PR (minutes), full suite nightly/pre-release, safety suite per release.
- Gates: absolute thresholds, max regression vs main overall and per slice, hard zero-tolerance gates (leaks, schema validity).
- PR comment with metric diffs and flipped examples.
- Control noise: temperature 0, pinned versions, repeated runs for flaky cases, thresholds above noise.

**What the interviewer looks for:** Practical, tiered pipeline.
**Likely follow-up:** How do you keep cost down? Response caching, small smoke set, cheaper calibrated judge, parallelism.

</details>

**Q12. What online metrics would you track for an AI writing assistant?** `Intermediate`

<details><summary>Answer</summary>

- Acceptance rate of suggestions; edit distance between draft and final sent text.
- Regenerate rate, abandonment, time to complete the task.
- Explicit thumbs/ratings (sparse, biased toward negatives).
- Business: emails sent per user, retention, time saved estimates.
- Guardrails: latency, cost, safety flags, complaint rate.

**What the interviewer looks for:** Implicit signals beyond thumbs.
**Likely follow-up:** Why edit distance? It measures how much work the AI saved, directly tied to value.

</details>

**Q13. Explain tracing for an LLM application.** `Intermediate`

<details><summary>Answer</summary>

- A trace per request with nested spans: query rewrite, retrieval, rerank, LLM generation, tool calls, guardrails.
- Each span has inputs/outputs (redacted), timing, tokens, cost, model, errors.
- Feedback and eval scores attached to trace IDs.
- Enables root-cause analysis (retrieval vs generation miss), latency breakdowns, cost attribution.
- Standards: OpenTelemetry GenAI conventions; tools like Langfuse, LangSmith, Phoenix, Datadog LLM Observability.

**What the interviewer looks for:** Mapping distributed tracing knowledge onto LLM pipelines.
**Likely follow-up:** How do you trace across services? Propagate W3C trace context headers from gateway through all services and LLM/tool calls.

</details>

**Q14. What are the OpenTelemetry GenAI semantic conventions and why use them?** `Intermediate`

<details><summary>Answer</summary>

- Standard `gen_ai.*` attribute names and span/metric definitions for LLM operations (chat, embeddings, tool execution, agents).
- Examples: `gen_ai.request.model`, `gen_ai.usage.input_tokens`, `gen_ai.usage.output_tokens`, `gen_ai.response.finish_reasons`.
- Content capture is opt-in for privacy.
- Benefits: vendor-neutral telemetry, works with existing APM and LLM tools, avoids lock-in.
- The spec is still evolving; pin instrumentation versions.

**What the interviewer looks for:** Portability and privacy awareness.
**Likely follow-up:** Where would you redact? In the OTel Collector with processors, before export.

</details>

### Advanced

**Q15. How do you calibrate an LLM judge against humans?** `Advanced`

<details><summary>Answer</summary>

- Humans label 100-200 representative examples with a written rubric; overlap annotators to measure inter-annotator agreement.
- Run the judge; compute accuracy, precision/recall per class (especially FAIL), Cohen's kappa.
- Analyse disagreements; refine rubric or judge model; avoid overfitting by holding out part of the labelled set.
- Re-calibrate on judge model change and periodically (for example quarterly) on fresh data.
- Report judge metrics with their agreement numbers.

**What the interviewer looks for:** A real process with metrics and maintenance.
**Likely follow-up:** What if humans disagree a lot? The rubric is ambiguous; fix guidelines first, because the judge cannot exceed the clarity of the definition.

</details>

**Q16. Design an evaluation strategy for a RAG system end to end.** `Advanced`

<details><summary>Answer</summary>

- Dataset: 300+ questions from logs and SMEs, tagged (answerable, unanswerable, multi-hop, tables, ACL-restricted, adversarial), with reference answers and source docs.
- Retrieval: recall@50, nDCG@5, MRR per slice.
- Generation: faithfulness (context-based judge), correctness (reference-based judge), relevance, abstention accuracy, citation validity.
- Operational: latency p95, cost per request.
- CI gates on all of the above; online: sampled faithfulness judge, thumbs, deflection, escalations.
- Calibrate judges; review weekly SME samples; feed failures back to the dataset.

**What the interviewer looks for:** Component-level plus end-to-end, offline plus online.
**Likely follow-up:** Which single metric would you watch daily? Online faithfulness pass rate alongside thumbs-down rate; one catches hallucinations, the other user pain.

</details>

**Q17. How do you detect drift in an LLM application?** `Advanced`

<details><summary>Answer</summary>

- Input drift: query topic clusters, languages, lengths vs baseline; new clusters with poor feedback.
- Model drift: pinned versions plus nightly evals on pinned vs latest.
- Knowledge drift: abstention and empty-retrieval rate by topic, index freshness lag.
- Output drift: length, refusal rate, format errors.
- Feedback drift: thumbs-down and escalation trends per segment.
- Weekly report of worst-performing clusters to product/content teams.

**What the interviewer looks for:** Multiple drift types, not just "data drift" from classical ML.
**Likely follow-up:** How do you cluster queries? Embed them, run clustering (k-means/HDBSCAN), label clusters with an LLM, join with feedback metrics.

</details>

**Q18. How do you run an A/B test for an LLM feature when explicit feedback is sparse?** `Advanced`

<details><summary>Answer</summary>

- Pre-register primary metric and guardrails; compute sample size first.
- Add implicit signals (acceptance, edits, regenerate, escalation, task completion) that exist for most sessions.
- Score a random sample of each arm's traffic with a calibrated LLM judge.
- Randomize by user, run at least a full week, avoid peeking.
- Consider shadow mode or interleaving for retrieval/ranking changes.

**What the interviewer looks for:** Statistical rigour plus pragmatic proxy metrics.
**Likely follow-up:** What if the judge and users disagree? Trust users for product decisions; investigate whether the judge measures the wrong quality.

</details>

**Q19. What are the privacy risks of LLM observability and how do you handle them?** `Advanced`

<details><summary>Answer</summary>

- Prompts and responses contain PII, secrets, confidential documents; traces copy them into another system, possibly a third-party SaaS.
- Controls: redaction at SDK/collector (regex + NER such as Presidio), opt-in content capture, sampling of bodies, short retention, RBAC and audit on trace access, encryption, data residency (self-host if needed), DPAs with vendors.
- Deletion requests must reach traces and eval datasets.
- Test redaction with a PII eval set.

**What the interviewer looks for:** Treating telemetry as sensitive data.
**Likely follow-up:** Can you still debug with redacted logs? Mostly yes with typed placeholders and doc IDs; break-glass access to raw data for incidents with approval and audit.

</details>

**Q20. How do you evaluate safety and run red-teaming for an LLM product?** `Advanced`

<details><summary>Answer</summary>

- Threat categories: direct/indirect prompt injection, jailbreaks, data leakage, harmful content, excessive agency, over-refusal.
- Datasets of attacks plus benign look-alikes; automated tools (promptfoo, garak, PyRIT) and human red teams before launch and periodically.
- Metrics: attack success rate per category, leakage rate, false refusal rate.
- Zero-tolerance CI gates for critical categories; regressions block release.
- Feed real incidents into the suite.

**What the interviewer looks for:** Both security and over-refusal sides, plus automation.
**Likely follow-up:** Why measure over-refusal? A bot that refuses legitimate requests fails users and erodes adoption, even if it is "safe".

</details>

**Q21. How do you tie AI quality metrics to business KPIs?** `Advanced`

<details><summary>Answer</summary>

- Define a metric chain: offline correctness -> online acceptance/thumbs -> task outcome -> business KPI (cost per resolution, CSAT, revenue).
- Validate links with A/B tests (did offline gains move online outcomes?).
- Report cost per successful outcome and risk metrics alongside quality.
- Present per-quarter impact with confidence and known weak areas.

**What the interviewer looks for:** Business framing expected at lead/staff level.
**Likely follow-up:** Offline score improved but KPI did not. Why? The offline metric does not capture what users value (for example conciseness, latency), or the improved slice is rare in traffic.

</details>

### Scenario and system-design

**Q22. After switching to a new model version, users complain answers are "worse", but your eval scores are unchanged. What do you do?** `Scenario`

<details><summary>Answer</summary>

- Gather evidence: segment thumbs-down, regenerate and escalation rates by route, language and intent; read 50 negative traces.
- Hypotheses: dataset does not cover affected slices; new model is more verbose or changes tone/format; latency increased; more refusals; judge shares the new model's biases.
- Check online metrics vs baseline (length, refusal rate, TTFT).
- Fix: add affected cases to the golden set with new criteria (conciseness, format, tone), recalibrate judge, adjust prompt, or roll back via feature flag.
- Prevent: canary with online metrics before full rollout.

**What the interviewer looks for:** Trusting users over a possibly incomplete eval and closing the coverage gap.
**Likely follow-up:** How would you have caught it earlier? Canary at 5% with online metrics comparison and an automatic rollback threshold.

</details>

**Q23. Your monthly LLM bill doubled with flat traffic. How do you investigate?** `Scenario`

<details><summary>Answer</summary>

- Break down cost by route, tenant, model, and input vs output tokens using traces/metrics.
- Common causes: prompt bloat (bigger context, more chunks, longer history), a route switched to a pricier model, agent loops (steps per task up), retries on errors/429s, cache hit rate drop, a single tenant or bot scraping.
- Fix: context budgets, history summarization, step and token caps in gateway, retry budgets, restore cache keys, rate limits per tenant, route easy traffic to smaller models.
- Add alerts for cost per request and per tenant anomalies.

**What the interviewer looks for:** Data-driven cost attribution using observability.
**Likely follow-up:** Which metric would have alerted earliest? Tokens per request (input) by route, compared with a 7-day baseline.

</details>

**Q24. Design the eval and observability setup for a customer-support agent that can issue refunds.** `Scenario`

<details><summary>Answer</summary>

- Offline: 200+ scenarios in a sandbox (mock order/payment APIs) covering normal refunds, edge cases, fraud attempts, policy limits, prompt injection; metrics: task success, tool/argument accuracy, policy violations (zero tolerance), steps and cost per task, multiple runs per scenario.
- CI: smoke set per PR, full suite nightly, safety suite per release.
- Online: tracing with spans per agent step and tool call (amount, order ID, approval status), human approval for refunds above a threshold, sampled trajectory judge, CSAT, escalation and reversal rates.
- Alerts: refund amount anomalies, policy-violation detector, loop/timeout rate, cost per conversation, latency.
- Audit: immutable log of every refund tool call linked to trace and user.

**What the interviewer looks for:** Safety-critical tool evaluation, audit and human-in-the-loop.
**Likely follow-up:** What is the most important hard gate? Zero refunds outside policy limits or without required approval in the safety suite.

</details>

**Q25. Your faithfulness judge says 95% PASS, but SMEs reviewing samples find many hallucinations. What happened and how do you fix it?** `Scenario`

<details><summary>Answer</summary>

- The judge is miscalibrated: lenient, missing numeric/date errors, or fooled by confident tone; maybe same model family as the generator (self-preference); maybe context passed to the judge is truncated.
- Measure: SMEs label 100+ samples; compute judge FAIL recall and precision; inspect misses by type.
- Fix: claim-by-claim rubric, explicit rules for numbers/dates/conditions, few-shot FAIL examples, a stronger or different-family judge, ensure full context is passed; consider programmatic checks for numbers and entities.
- Re-baseline historical scores; report agreement going forward; recalibrate periodically.

**What the interviewer looks for:** Skepticism toward unvalidated metrics and a calibration loop.
**Likely follow-up:** How do you prevent it recurring? A permanent human-labelled calibration set run in CI with a minimum FAIL-recall gate for the judge itself.

</details>

**Q26. You are asked to set up evaluation for a new AI feature with no data and launch in 6 weeks. What is your plan?** `Scenario`

<details><summary>Answer</summary>

- Week 1: define success criteria with product and SMEs; write rubrics; collect 50 seed examples (SMEs + synthetic, human-filtered) incl. edge and adversarial cases.
- Week 2: baseline system; tracing from day one; run first evals; build smoke CI gate.
- Weeks 3-4: iterate on prompt/retrieval with evals; calibrate judge on 100 labelled outputs; grow dataset to 150-200; safety suite.
- Week 5: internal dogfood with feedback capture; add failures to dataset; dashboards and alerts.
- Week 6: limited beta (5-10%) with online metrics and rollback flag; launch criteria reviewed with stakeholders.
- After launch: weekly review of traces, drift report, dataset refresh.

**What the interviewer looks for:** Pragmatic sequencing, observability from day one, stakeholder-defined criteria.
**Likely follow-up:** What do you cut if time runs short? Dataset size and polish of dashboards, never tracing, the safety suite or the rollback path.

</details>

## Cheat sheet

- Evals = unit/regression tests for AI; no prompt or model change without an eval diff.
- Offline (golden set, CI gates) + online (canary, A/B, feedback, sampled judge) are both required.
- Golden data: production logs, SMEs, synthetic (filtered), edge cases, adversarial; tag every row; version in git.
- 95% CI half-width ~ `1.96 * sqrt(p(1-p)/n)`: p = 0.8, n = 100 -> +/- 8 pts; n = 400 -> +/- 4 pts.
- Keep a held-out split; per-slice metrics; show flipped examples.
- EM/F1/accuracy for extraction and classification; execution-based for code, SQL, tool calls.
- BLEU/ROUGE measure overlap, not correctness; semantic similarity misses wrong numbers.
- LLM judge modes: pointwise, pairwise, rubric, reference-based; binary or 3-level scales.
- Judge biases: position, verbosity, self-preference; swap orders, different family, calibrate vs humans (kappa, FAIL recall).
- RAG: recall@k, nDCG, MRR + faithfulness, correctness, relevance, abstention.
- Agents: task success, tool/argument accuracy, trajectory, steps/cost per successful task, multiple runs.
- Safety: attack success rate per category + false refusal rate; zero-tolerance gates for leaks.
- CI tiers: smoke per PR, full nightly, safety per release; pin model versions.
- Online: thumbs, acceptance, edit distance, regenerate rate, deflection, CSAT, escalations.
- Trace every stage (rewrite, retrieve, rerank, generate, tool, guardrail) with tokens, latency, cost, versions.
- OTel GenAI: `gen_ai.request.model`, `gen_ai.usage.input_tokens`, `gen_ai.usage.output_tokens`; content capture opt-in.
- Redact PII at the collector; short retention for bodies; RBAC on traces.
- Alerts: p95 latency/TTFT, error and 429 rate, cost per request/tenant, faithfulness drop, refusal spike.
- Drift: input topics, model version, knowledge freshness, output length/refusals, feedback trends.
- Report cost per successful outcome and tie metrics to business KPIs.

## Further reading

- Zheng et al., "Judging LLM-as-a-Judge with MT-Bench and Chatbot Arena" (2023): https://arxiv.org/abs/2306.05685
- Liu et al., "G-Eval: NLG Evaluation using GPT-4 with Better Human Alignment" (2023): https://arxiv.org/abs/2303.16634
- Es et al., "RAGAS: Automated Evaluation of Retrieval Augmented Generation" (2023): https://arxiv.org/abs/2309.15217
- Chen et al., "Evaluating Large Language Models Trained on Code" (pass@k, 2021): https://arxiv.org/abs/2107.03374
- OpenTelemetry semantic conventions for generative AI: https://opentelemetry.io/docs/specs/semconv/gen-ai/
- OWASP Top 10 for Large Language Model Applications: https://owasp.org/www-project-top-10-for-large-language-model-applications/

Next: [Module 14: AI security, guardrails and responsible AI](14-ai-security-guardrails-and-responsible-ai.md)
