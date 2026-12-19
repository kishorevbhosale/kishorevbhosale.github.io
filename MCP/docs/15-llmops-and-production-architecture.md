# Module 15: LLMOps and production architecture

> **Why this matters for you:** Shipping one LLM feature is easy; running twenty of them across teams with budgets, SLOs, audits and provider outages is a platform problem. This is where your backend strengths (gateways, retries, circuit breakers, queues, caching, CI/CD) become your biggest advantage in AI platform roles.
> **Time:** 6-8 hours | **Prerequisites:** [Module 05: Prompt and context engineering](05-prompt-and-context-engineering.md), [Module 07: RAG](07-rag-retrieval-augmented-generation.md), [Module 12: LLM inference, serving and optimization](12-llm-inference-serving-and-optimization.md), [Module 13: Evaluation and observability](13-evaluation-and-observability.md), [Module 14: AI security, guardrails and responsible AI](14-ai-security-guardrails-and-responsible-ai.md)

## Learning goals

- After this module you can draw and explain a reference architecture for a production GenAI platform and the job of each component.
- After this module you can design an LLM gateway: unified API, auth, token-based quotas, retries with backoff and jitter, fallbacks, circuit breakers, load balancing and cost chargeback.
- After this module you can apply model routing, cascades and three layers of caching (exact, semantic, provider prompt caching) with their risks.
- After this module you can choose sync, streaming, queue-based, batch and webhook patterns, and make streaming work through load balancers and gateways.
- After this module you can version prompts and models as code and build CI/CD with eval gates, canaries, shadow traffic and rollback.
- After this module you can define SLOs for AI features (including quality SLOs), plan graceful degradation and manage cost per feature.
- After this module you can map the stack to Java/Spring (Spring AI, LangChain4j, Resilience4j, Spring Cloud Gateway) and to Python (FastAPI, LangChain, LlamaIndex).
- After this module you can write on-call runbooks for AI-specific incidents.

## The big picture

```mermaid
flowchart LR
    C["Clients (web, mobile, internal services)"] --> AG["API gateway (authN, WAF, rate limits)"]
    AG --> ORCH["AI orchestration service (RAG, agents, workflows)"]
    ORCH --> GR["Guardrails (input/output checks, PII)"]
    ORCH --> PR["Prompt registry / config"]
    ORCH --> VDB["Vector DB + search"]
    ORCH --> CACHE["Cache (exact + semantic, Redis)"]
    ORCH --> LGW["LLM gateway (keys, quotas, retries, fallbacks, cost)"]
    LGW --> P1["Provider A (e.g. OpenAI / Azure OpenAI)"]
    LGW --> P2["Provider B (e.g. Anthropic / Bedrock / Vertex)"]
    LGW --> SH["Self-hosted models (vLLM on K8s)"]
    ORCH --> Q["Queue (Kafka / SQS) for long jobs"]
    ORCH --> OBS["Observability (traces, metrics, logs, cost)"]
    LGW --> OBS
    EVAL["Eval service (offline + online)"] --> OBS
    EVAL --> PR
```

- **Clients** call your normal **API gateway**, which handles user authentication, WAF and request-level rate limits, exactly like any other API.
- The **AI orchestration service** owns the business logic: builds prompts, runs retrieval, calls tools, runs agents. Think of it as the "service layer" of AI features.
- Every model call goes through an **LLM gateway**, a specialized egress proxy for model providers: one API, keys, quotas, retries, fallbacks, cost tracking.
- **Guardrails**, **prompt registry**, **vector DB** and **cache** are shared platform services, not copy-pasted into each team's code.
- **Queues** decouple long-running jobs (document processing, report generation, batch evaluation) from user requests.
- **Observability** captures traces of every LLM call (prompt version, model, tokens, latency, cost) and the **eval service** scores quality offline (before release) and online (on sampled production traffic).
- The design goal: product teams build features quickly while the platform guarantees reliability, cost control, security and auditability.

## 1. Reference architecture of a production GenAI platform

### 1.1 Components and responsibilities

**In one line:** A GenAI platform is a set of shared services (gateway, orchestration, retrieval, caching, prompts, guardrails, evals, observability) that every AI feature reuses.

**Analogy:** It is the same idea as an internal developer platform for microservices: shared API gateway, service mesh, config server, logging stack and CI/CD templates, so teams do not reinvent infrastructure.

**How it works:**
1. **API gateway** (Kong, Apigee, AWS API Gateway, Spring Cloud Gateway): end-user auth, TLS, WAF, coarse rate limits, routing to backend services.
2. **AI orchestration service**: per-feature logic. Fetches prompt templates from the registry, retrieves context, calls tools, runs guardrails, calls the LLM gateway, validates structured output, emits traces.
3. **LLM gateway**: single egress point to all models. Provider keys never live in product services.
4. **Model providers / self-hosted models**: managed APIs (OpenAI, Anthropic, Google, plus cloud-hosted versions such as Azure OpenAI, Amazon Bedrock, Google Vertex AI) and self-hosted engines ([Module 12](12-llm-inference-serving-and-optimization.md)).
5. **Vector DB and search** ([Module 06](06-embeddings-and-vector-databases.md), [Module 07](07-rag-retrieval-augmented-generation.md)): retrieval for RAG.
6. **Cache**: exact and semantic response cache, embedding cache, tool-result cache.
7. **Prompt registry**: versioned prompts and model configs, deployable independently of code (or kept in Git as config as code).
8. **Guardrails** ([Module 14](14-ai-security-guardrails-and-responsible-ai.md)): input checks (prompt injection, PII, policy), output checks (toxicity, PII leakage, schema validation, grounding).
9. **Eval service** ([Module 13](13-evaluation-and-observability.md)): golden datasets, LLM-as-judge, regression gates in CI, online scoring.
10. **Observability**: OpenTelemetry traces with LLM-specific attributes, metrics, logs, cost dashboards.

**Example:** A bank's platform serves 15 AI features (support bot, document extraction, code assistant, analyst copilot). All use the same LLM gateway with per-team virtual keys, the same Redis cache cluster, the same guardrail service and the same tracing backend. A new feature team gets a key, a prompt registry namespace and a dashboard on day one.

**In production:**
- Start small: gateway + tracing + prompt versioning give most of the value. Add semantic cache, routing and online evals when volume justifies them.
- Keep the orchestration service stateless (state in Redis/DB), so it scales horizontally like any Spring Boot service.

### 1.2 A request through the platform

**In one line:** A user request flows through auth, orchestration, retrieval, guardrails and the gateway, and every hop is traced with token and cost data.

**How it works:**

```mermaid
sequenceDiagram
    participant U as User
    participant AG as API gateway
    participant O as Orchestration service
    participant C as Cache
    participant V as Vector DB
    participant G as LLM gateway
    participant M as Model provider
    U->>AG: POST /assistant/ask (JWT)
    AG->>O: forward (user, tenant)
    O->>O: input guardrails (PII, injection)
    O->>C: lookup exact/semantic cache
    C-->>O: miss
    O->>V: hybrid search top-k
    V-->>O: chunks
    O->>G: chat completion (virtual key, prompt v12, stream)
    G->>M: provider call (retries, fallback)
    M-->>G: token stream
    G-->>O: token stream + usage
    O->>O: output guardrails, citations
    O-->>U: SSE stream
    O->>C: store response
```

**Example latency budget (illustrative):** API gateway 10 ms, input guardrails 80 ms, cache lookup 5 ms, retrieval 120 ms, LLM TTFT 700 ms, then streaming for 4 s. User sees the first token at about 0.9 s.

**In production:**
- Output guardrails on streams are tricky: either check incrementally (sentence by sentence) or buffer small windows. Full buffering destroys the streaming benefit.
- Propagate a trace ID and tenant ID through every hop (W3C `traceparent` header), as you would in any microservice system.

## 2. The LLM gateway

### 2.1 What it is and what it does

**In one line:** An LLM gateway is a reverse proxy in front of all model providers that gives one API, central auth and keys, quotas, retries, fallbacks, caching, logging and cost tracking.

**Analogy:** An API gateway plus a service mesh egress gateway, specialized for LLM traffic, where the unit of cost and rate limiting is **tokens**, not requests.

**How it works (responsibilities):**
1. **Unified API:** usually the OpenAI-compatible format; the gateway translates to each provider's native API.
2. **Auth and virtual keys:** teams get gateway keys; real provider keys stay in the gateway's secret store. Revoke a team's key without rotating the provider key.
3. **Per-team quotas and budgets:** tokens per minute, requests per minute, dollars per month per key, team or feature.
4. **Token-aware rate limiting:** limit by estimated or actual tokens, not only requests.
5. **Retries** with exponential backoff and jitter on retryable errors (429, 5xx, timeouts).
6. **Fallbacks:** if model A fails or is rate limited, try model B (another deployment, region or provider).
7. **Circuit breakers:** stop sending traffic to a failing deployment for a cool-down period.
8. **Timeouts:** connect timeout, time-to-first-token timeout, total timeout.
9. **Load balancing:** across multiple deployments, keys, regions or self-hosted replicas, weighted by capacity or latency.
10. **Cost tracking and chargeback:** compute cost from token usage and price tables; attribute to team, feature, user.
11. **Logging and tracing:** request metadata, tokens, latency, model, errors; optionally prompts and responses with redaction.
12. **Policy hooks:** PII redaction, guardrail calls, allowed-model lists per team.

**Example:** Team "search" sends `model: "chat-default"`. The gateway maps it to Azure OpenAI deployment in West Europe (primary) and a second region (secondary), applies the team's 200K tokens/minute limit, retries twice on 429, falls back to another provider's model on persistent failure, and records 1,850 input + 240 output tokens and the computed cost under `team=search, feature=query-rewrite`.

**In production:**
- The gateway is on the critical path for every AI feature. Run it highly available (multiple replicas, multiple zones), keep its own latency overhead low (single-digit to low tens of milliseconds), and load test it.
- Model aliases (`chat-default`, `chat-premium`, `embed-default`) let the platform swap underlying models without code changes in product teams.

### 2.2 Token-based rate limiting and quotas

**In one line:** Providers limit you by requests per minute (RPM) and tokens per minute (TPM), so your gateway must budget tokens per team, not just requests.

**Analogy:** Bandwidth shaping by bytes instead of by packets. One request with 100K tokens costs as much capacity as 100 small ones.

**How it works:**
1. Before the call, estimate tokens: input tokens (count with a tokenizer or approximate) + `max_tokens` for output.
2. Check the team's token bucket (Redis-backed) for that estimate; reject with 429 or queue if not enough.
3. After the call, reconcile using actual `usage` from the response (refund unused output reservation).
4. Enforce at several levels: per key, per team, per model, global (to stay under the provider's account limit).
5. Monthly or daily dollar budgets on top: soft alert at 80%, hard stop or downgrade at 100%.

**Example:** Your provider deployment allows an illustrative 1,000,000 TPM. Three teams share it.
- Allocation: support 500K TPM, search 300K TPM, internal tools 200K TPM.
- A support request with 6,000 input tokens and `max_tokens=1,000` reserves 7,000 tokens. Support can run about 71 such requests per minute (500,000 / 7,000).
- If the answer used only 400 output tokens, the gateway refunds 600 tokens to the bucket.
- If internal tools runs a batch job, it hits its own 200K limit and cannot starve support.

**In production:**
- Token buckets in Redis with Lua scripts (atomic check-and-decrement) are a common implementation, the same pattern as API rate limiters you may have built.
- Large `max_tokens` values reserve capacity that is often unused; set them per use case.
- Provider limits are per account, project, region or deployment and change over time; check the provider's rate-limit docs and response headers (for example remaining-tokens and reset headers).

### 2.3 Retries with exponential backoff and jitter

**In one line:** Retry transient failures with growing, randomized waits so clients do not hammer a struggling provider in lockstep.

**Analogy:** The same retry strategy you use for database deadlocks or flaky downstream HTTP calls.

**How it works:**
1. Retry only retryable errors: 429 (rate limit), 408/timeout, 500, 502, 503, 504, connection resets, provider "overloaded" errors. Do not retry 400 (bad request), 401/403 (auth), content-policy rejections, or context-length-exceeded errors.
2. Respect `Retry-After` headers if present.
3. Backoff with full jitter: `sleep = random(0, min(cap, base x 2^attempt))`.
4. Limit attempts (for example 2-3) and the total time budget (deadline), because users will not wait forever.
5. Retry in **one layer** only (usually the gateway). If the client, orchestration service and gateway each retry 3 times, one failure becomes up to 27 calls (retry amplification).

**Example:** base 1 s, cap 20 s, max 3 retries.
- Attempt 1 fails with 429. Wait random(0, 1 s), say 0.6 s.
- Attempt 2 fails. Wait random(0, 2 s), say 1.7 s.
- Attempt 3 fails. Wait random(0, 4 s), say 2.2 s.
- Attempt 4 succeeds. Added latency ≈ 4.5 s. If the request deadline is 10 s, a 5th attempt might be skipped and the fallback model used instead.

**In production:**
- With streaming, only retry **before the first token** reaches the user. After tokens have been sent, a retry produces a different answer and duplicated text; fail gracefully or resume with a clear UI message.
- Track retry rate per provider; rising retries are an early outage signal.

### 2.4 Fallbacks and circuit breakers

**In one line:** Fallbacks send a failed request to an alternative model or deployment; circuit breakers stop sending requests to a target that is clearly failing.

**Analogy:** Resilience4j `CircuitBreaker` plus a fallback method, applied to model endpoints instead of microservices.

**How it works:**
1. **Fallback chain:** `primary deployment -> same model other region -> different provider's comparable model -> smaller/cheaper model -> cached or canned response`.
2. **Fallback triggers:** retries exhausted, 429 after retries, timeouts, circuit open, context-window errors (fall back to a model with a larger window), content-filter errors in some designs.
3. **Circuit breaker states:** CLOSED (normal), OPEN (fail fast for a cool-down, for example 30-60 s), HALF-OPEN (let a few test requests through; close if they succeed).
4. Trip conditions: failure rate over a sliding window (for example 50% of the last 20 calls) or slow-call rate (for example TTFT above 10 s).

**Example:** Primary provider starts returning 503 for 40% of calls. After 20 calls, failure rate crosses 50%; the breaker opens for 60 s. All traffic goes straight to the secondary provider's model, without waiting for timeouts. Every 60 s, 3 probe requests test the primary. When it recovers, the breaker closes.

**In production:**
- **Fallback models produce different outputs.** Prompts tuned for model A may behave differently on model B (formatting, tool calling, refusals). Keep provider-specific prompt variants and run evals on fallback paths too.
- Fallback to a different provider can break data-residency or contract commitments. Encode allowed fallbacks per data classification.
- Alert when traffic runs on fallback for more than a few minutes; it often costs more or gives lower quality.

### 2.5 Timeouts and load balancing

**In one line:** Set separate timeouts for connect, first token and total duration, and spread load across multiple deployments, keys and regions.

**How it works:**
1. **Connect timeout:** short (1-5 s).
2. **TTFT timeout (streaming):** if no first token within, say, 10-15 s, abort and retry/fallback.
3. **Total timeout:** depends on expected output length; a 2,000-token report may legitimately take a minute. Set per use case, not one global value.
4. **Load balancing strategies:** round robin, weighted by quota (deployment A has 2x TPM of B), least-busy, latency-based, usage-based (send to the deployment with the most remaining TPM).
5. **Multi-deployment pooling:** many enterprises have several deployments of the same model (regions, subscriptions, provisioned vs pay-as-you-go). The gateway pools them as one logical model.

**Example:** "chat-default" maps to: provisioned-throughput deployment (weight 70, cheaper at high utilization), pay-as-you-go deployment in the same region (weight 20), pay-as-you-go in a second region (weight 10). Spillover: when provisioned capacity returns 429, the gateway immediately routes to pay-as-you-go.

**In production:**
- Reasoning models can spend a long time before the first visible token; TTFT timeouts must account for that.
- Use deadline propagation: if the user request has 15 s left, the gateway should not start a retry that cannot finish in time.

### 2.6 Cost tracking and chargeback

**In one line:** The gateway computes the cost of every call from token usage and a price table, and attributes it to team, feature, user and environment.

**How it works:**
1. Every request carries metadata: team, feature, environment, user or tenant (via virtual key or headers).
2. Response `usage` gives input tokens, output tokens, cached input tokens, reasoning tokens.
3. Gateway multiplies by the price table for that model (kept up to date; prices change).
4. Writes a cost record to a database or event stream (Kafka -> warehouse) for dashboards and chargeback.

**Example (illustrative prices):** One call: 3,000 input tokens (2,000 of them cached), 400 output tokens. Price: $2.50 per 1M input, $0.25 per 1M cached input, $10 per 1M output.
- Uncached input: 1,000 x 2.50 / 1M = $0.0025.
- Cached input: 2,000 x 0.25 / 1M = $0.0005.
- Output: 400 x 10 / 1M = $0.0040.
- Total: $0.0070 per call. At 200,000 calls/day: $1,400/day for this feature.

**In production:**
- Monthly finance chargeback by team makes cost visible and changes behavior faster than any guideline.
- Provider invoices are the source of truth; reconcile gateway estimates with invoices monthly.

### 2.7 Gateway tools and build vs buy

**Options (check current features, they evolve quickly):**
- **LiteLLM:** open-source Python SDK and proxy server; OpenAI-compatible API over 100+ providers; virtual keys, budgets, rate limits, fallbacks, retries, Redis caching, logging callbacks to observability tools. Popular for self-hosted gateways.
- **Portkey:** AI gateway (open-source gateway plus a managed platform) with routing, fallbacks, caching, guardrails, observability and prompt management.
- **Kong AI Gateway:** AI plugins for Kong (multi-provider proxy, token rate limiting, semantic caching, prompt guards). Good if Kong is already your API gateway.
- **Envoy AI Gateway:** open-source project built on Envoy Gateway for LLM traffic (unified API, token-based rate limiting, provider fallback). Fits Kubernetes and Envoy-based meshes.
- **Cloud gateways:** Azure API Management AI gateway features (token limits, load balancing across Azure OpenAI deployments, semantic caching), Cloudflare AI Gateway, and cloud-native model routing features in Bedrock and Vertex AI.
- **Build your own:** a Spring Cloud Gateway or Go/Envoy service with Redis rate limiting and Resilience4j. Full control, but you own provider API translation, streaming edge cases and price tables.

**Build vs buy guidance:**
- Buy or adopt open source when you need many providers quickly and your differentiation is elsewhere.
- Build thin custom pieces (auth integration, chargeback export, policy hooks) around an existing gateway.
- Build fully only with strong platform capacity and strict requirements (very low overhead, custom compliance).

## 3. Model routing

### 3.1 Routing by task, cost and latency

**In one line:** Send each request to the cheapest, fastest model that can handle it well, instead of sending everything to the biggest model.

**Analogy:** Tiered support: L1 handles password resets, L2 handles harder tickets, L3 engineers only see the hardest cases.

**How it works:**
1. **Static routing by feature:** classification and extraction -> small model; final answer generation -> mid model; complex reasoning -> large or reasoning model. Simple and predictable.
2. **Rule-based routing:** by input length, language, user tier, presence of code, number of tools.
3. **Classifier routing:** a small model or trained classifier predicts difficulty and picks the model.
4. **Latency-aware routing:** pick the deployment with the best current latency or remaining quota.

**Example:** A support assistant gets 1M requests/month. Illustrative per-request costs: small model $0.0004, large model $0.006.
- All large: 1M x 0.006 = $6,000/month.
- Route 75% to small, 25% to large: 750,000 x 0.0004 + 250,000 x 0.006 = 300 + 1,500 = $1,800/month (70% saving), if evals show quality holds for the routed 75%.

**In production:**
- Measure quality per route with evals; routers drift as traffic changes.
- Log the routing decision and reason on every trace so you can debug "why did this go to the small model?".

### 3.2 Cascades (small -> large)

**In one line:** Try a cheap model first and escalate to a stronger model only when the first answer fails a check.

**How it works:**
1. Call the small model.
2. Check: schema validation, a confidence signal, a verifier (rules or small judge model), or "I don't know" detection.
3. If the check fails, call the large model.
4. Cost = small cost x 100% + large cost x escalation rate. Latency for escalated requests = both calls.

**Example:** Small call $0.0004, large $0.006, escalation rate 20%.
- Expected cost = 0.0004 + 0.2 x 0.006 = $0.0016 per request, vs $0.006 always-large (73% cheaper).
- Escalated requests take longer (two calls). If escalation rises to 60%, cost = 0.0004 + 0.0036 = $0.0040, still cheaper, but p95 latency suffers. Monitor escalation rate.

**In production:**
- Cascades suit tasks with cheap, reliable checks (structured extraction with validation, classification with confidence).
- For open-ended chat, checks are weaker; prefer upfront routing.

## 4. Caching

### 4.1 Exact cache

**In one line:** Return a stored response when the exact same normalized request (model, prompt, parameters) was seen before.

**Analogy:** A Redis cache keyed by a hash of the request, like caching a GET response.

**How it works:**
1. Normalize the request (model, messages, temperature, tools, prompt version) and hash it (for example SHA-256).
2. Look up in Redis; on hit return the response; on miss call the model and store with a TTL.
3. Include in the key everything that changes the answer: prompt version, model version, tenant (to avoid cross-tenant leakage), retrieved document versions.

**Example:** An FAQ widget sends "What are your opening hours?" 20,000 times a day with identical prompts. With a 1-hour TTL, cache hit rate is over 95%, saving about 19,000 model calls per day.

**In production:**
- Hit rates are high for templated, system-generated prompts (classification of the same product titles, repeated document processing), low for free-form chat.
- Only cache deterministic-enough settings (temperature 0 or where variability does not matter).
- Never share cache entries across tenants or permission scopes.

### 4.2 Semantic cache

**In one line:** Return a stored response when a new query is semantically similar (embedding similarity above a threshold) to a previous one.

**Analogy:** A fuzzy cache key: "opening hours?" and "when are you open?" map to the same entry.

**How it works:**
1. Embed the user query.
2. Search a vector index of previous queries (Redis vector search, a vector DB, or a gateway's built-in semantic cache).
3. If the best cosine similarity >= threshold (for example 0.95, tune it), return the cached answer.
4. Otherwise call the model and store `(embedding, query, answer, metadata)`.

**Example (risk of wrong hits):**
- "How do I cancel my order?" vs "How do I cancel my subscription?" can have high similarity but need different answers.
- "Is product X safe for children?" vs "Is product X safe for adults?" differ by one word and the meaning flips.
- At threshold 0.90 you might see a 35% hit rate with 4% wrong answers; at 0.97, a 12% hit rate with 0.3% wrong answers (illustrative; measure on your data).

**In production:**
- Tune the threshold on a labeled set of query pairs (same answer / different answer). Track precision of cache hits, not just hit rate.
- Scope by tenant, language, user permissions and data freshness; include the prompt version.
- Best for FAQ-like, non-personalized questions. Avoid for personalized, time-sensitive or high-stakes answers (account balances, medical, legal).
- Offer "regenerate" in the UI and log cache hits so wrong hits can be found.

### 4.3 Provider prompt caching

**In one line:** Providers cache the processed prefix of your prompt so repeated prefixes are cheaper and faster.

**How it works:**
1. Same as engine prefix caching ([Module 12](12-llm-inference-serving-and-optimization.md)): exact prefix match from the start.
2. Some providers cache automatically above a minimum prompt length; others need explicit cache-control markers. Caches expire after a short TTL unless refreshed.
3. Cached input tokens are billed at a discount; some providers charge extra to write the cache.

**Example (illustrative):** A 10,000-token system prompt + tool definitions on every call, 300 dynamic tokens. With a 90% discount on cached tokens and a high hit rate, effective input cost drops by about 85%, and TTFT drops too.

**In production:**
- Prompt layout: static content first (instructions, tools, examples, documents), dynamic last.
- Monitor cached-token ratio from usage fields; a deploy that adds a timestamp at the top can silently double your input bill.
- Check each provider's current docs for rules, minimum lengths, TTLs and pricing.

### 4.4 Cache layers summary

| Layer | Key | Hit rate | Risk |
|---|---|---|---|
| Exact response cache | Hash of full request | High for templated traffic | Stale data |
| Semantic cache | Query embedding similarity | Medium for FAQ traffic | Wrong answers |
| Provider prompt cache / engine prefix cache | Exact prompt prefix | High with good prompt layout | Low |
| Embedding cache | Hash of text + embedding model | High in re-indexing | Low |
| Tool/retrieval result cache | Tool name + args | Varies | Stale data, permissions |

## 5. Async patterns and streaming

### 5.1 Queues for long jobs

**In one line:** Put long or heavy LLM work (document processing, report generation, multi-step agents) on a queue and process it with workers, returning a job ID immediately.

**Analogy:** The classic `202 Accepted` + job status pattern you use for video transcoding or report exports.

**How it works:**
1. Client calls `POST /reports` and gets `202 Accepted` with `jobId`.
2. Service publishes a message to Kafka/SQS/RabbitMQ.
3. Workers consume, call the LLM gateway, store results in a DB or object storage.
4. Client polls `GET /reports/{jobId}`, receives a webhook, or gets a push notification.
5. Workers control concurrency, so provider rate limits are respected without 429 storms.

**Example:** Summarizing 2,000 uploaded contracts. Each takes about 30 s. Synchronous calls would hit timeouts and rate limits. With a queue and 50 workers limited to 400K TPM, the batch finishes in about 20 minutes (2,000 x 30 s / 50 workers = 1,200 s) with smooth provider load.

**In production:**
- Use dead-letter queues for jobs that fail repeatedly (for example a document that always exceeds the context window).
- Make workers idempotent (Section 6): Kafka at-least-once delivery means a job can be processed twice.
- Priority queues keep interactive-adjacent jobs ahead of bulk backfills.

### 5.2 Batch APIs for offline workloads

**In one line:** Providers offer batch APIs where you upload many requests and get results within a time window (for example within 24 hours) at a discount.

**How it works:**
1. Write requests to a JSONL file, each with a `custom_id`.
2. Upload and create a batch job.
3. Poll for completion; download results, match by `custom_id`.
4. Batch traffic often has separate, larger rate limits.

**Example (illustrative):** Nightly classification of 5M product reviews, 300 input + 20 output tokens each: 1.5B input + 100M output tokens. If the real-time cost is $1,000 and the batch discount is 50% (a commonly offered level at the time of writing; check current pricing), you save $500 per night, about $180K per year.

**In production:**
- Use for evals, backfills, embedding generation, offline enrichment, and data labeling.
- Not for anything a user is waiting on.

### 5.3 Webhooks

**In one line:** Instead of the client polling, your service calls the client's URL when a job finishes.

**How it works:**
1. Client registers a callback URL and secret.
2. On completion, service POSTs a signed payload (HMAC signature header) with the job ID and result link.
3. Retries with backoff if the client endpoint fails; client deduplicates by event ID.

**In production:** same rules as payment webhooks: sign payloads, include event IDs, retry with backoff, expect duplicates.

### 5.4 Streaming via SSE and WebSockets through gateways and load balancers

**In one line:** Streaming tokens to users needs long-lived HTTP responses, which break on proxies that buffer responses or apply short idle timeouts.

**Analogy:** The same problems you hit with long polling or server push through Nginx and cloud load balancers.

**How it works:**
1. **SSE (Server-Sent Events):** one-way server-to-client over plain HTTP, `Content-Type: text/event-stream`, events as `data: ...\n\n`. Simple, works with HTTP/1.1 and HTTP/2, the standard for LLM APIs.
2. **WebSockets:** bidirectional; useful for voice, real-time collaboration or when the client sends interrupts mid-generation. More complex through proxies and harder to scale.
3. **Buffering:** Nginx buffers proxied responses by default; disable it for streaming routes (`proxy_buffering off;` or the `X-Accel-Buffering: no` response header). Response compression filters can also buffer.
4. **Idle timeouts:** cloud load balancers close idle connections after a configurable idle timeout (often 60 s by default on common cloud LBs; check yours). Long reasoning before the first token can trigger it. Send SSE comment heartbeats (`: ping\n\n`) every 15-30 s.
5. **Gateway support:** your API gateway must pass through chunked responses without aggregating them (Spring Cloud Gateway on WebFlux streams fine; some API management products need specific settings).
6. **Client disconnects:** when the user closes the tab, cancel the upstream LLM call to stop paying for tokens nobody reads.

**Example:** A team's chatbot streams fine locally but in production the whole answer appears at once after 8 s. Root cause: an Nginx ingress with default buffering. Fix: ingress annotation to disable proxy buffering for the route, plus heartbeat events. TTFT seen by users drops from 8 s to 0.8 s.

**In production:**
- Test streaming end to end through every hop (CDN, WAF, ingress, API gateway, service mesh) in staging.
- Count tokens and cost even when streams are cancelled; providers bill tokens generated before cancellation.

## 6. Idempotency and retries for non-deterministic calls

**In one line:** LLM calls are not deterministic, so a retry can return a different answer; design so retries do not cause duplicate side effects or inconsistent state.

**Analogy:** Payment APIs with `Idempotency-Key`: the same key always returns the same stored result, even if the client retries.

**How it works:**
1. **Client-level idempotency:** client sends `Idempotency-Key` for operations like "generate and save summary for document 123". Server stores the result keyed by it; a retried request returns the stored result instead of generating a new one.
2. **Side effects separated from generation:** the LLM proposes an action (refund, email, ticket), and your code executes it with its own idempotency key (for example `refund:{orderId}:{requestId}`).
3. **Agent tool calls:** every write tool must be idempotent or guarded, because agents and retries may call it twice.
4. **Store the generated output** before acting on it, so a crash after generation does not regenerate a different answer.
5. **Determinism knobs:** temperature 0 and seed parameters reduce variation but do not guarantee identical outputs across calls or model updates.

**Example:** A Kafka consumer generates a customer email for each `OrderDelayed` event. Kafka redelivers after a consumer restart. Without idempotency, the customer gets two different emails. With a `processed_events` table keyed by event ID (and the stored generated email), the second delivery is skipped.

**In production:**
- Treat LLM output like any external, non-repeatable result: persist it, then act on it.
- Log the idempotency key with the trace to debug duplicates.

## 7. Handling rate limits (429) and provider outages

**In one line:** Rate limits and outages are normal operating conditions for LLM apps; design for them with quotas, queues, backoff, multi-deployment pools and fallbacks.

**How it works:**
1. **Prevent 429s:** gateway-side token budgets below provider limits, smoothing bursts with queues, separate limits for batch traffic.
2. **Handle 429s:** honor `Retry-After`, backoff with jitter, spill to another deployment or region.
3. **Detect outages:** error-rate and latency alerts per provider and model, circuit breakers, synthetic probes, provider status pages.
4. **Survive outages:** fallback chain to another provider or self-hosted model; degrade features (Section 12).
5. **Capacity contracts:** provisioned throughput offerings (reserved capacity) for critical, steady workloads.

**Example:** Monday 9 AM, 429s spike to 12% because a marketing campaign doubled traffic. Gateway metrics show the support team's key at 100% of TPM. Immediate fix: raise allocation from the internal-tools quota, enable spillover to a second-region deployment. Longer term: request higher provider quota, add prompt caching (fewer tokens), route simple queries to a smaller model.

**In production:**
- Keep a provider status runbook: who to contact, how to switch the default model alias, what quality impact to expect.
- Do a quarterly "provider outage game day": block the primary provider in staging and verify fallbacks and evals.

## 8. Multi-region, data residency and private networking

**In one line:** Enterprises need model calls to stay in approved regions, over private networks, under contracts that govern data use.

**Analogy:** Same as hosting a database in an EU region with private endpoints and no public IP, but for model APIs.

**How it works:**
1. **Cloud-hosted model services:** Azure OpenAI (Azure AI Foundry), Amazon Bedrock and Google Vertex AI host models inside the cloud's regions, with enterprise terms, IAM integration and private networking.
2. **Private networking:** Azure Private Link / private endpoints, AWS PrivateLink VPC interface endpoints for Bedrock, Google Private Service Connect. Traffic stays off the public internet.
3. **Data residency:** pick regions or data-zone options where processing and storage stay within a geography; check exactly what each offering guarantees (processing vs storage at rest, abuse monitoring, logging).
4. **Multi-region:** deploy in two or more approved regions for availability; the gateway routes by region health and residency rules.
5. **Data classification rules:** for example "confidential data -> only EU-region deployments with zero data retention; public data -> any approved provider".

**Example:** An EU insurer: primary in an EU region via private endpoint, secondary in another EU region. The gateway blocks fallback to any non-EU deployment for requests tagged `data_class=confidential`, even during an outage; instead it degrades to a self-hosted model in the EU cluster.

**In production:**
- Not every model or feature is available in every region; check model availability per region before committing.
- Provisioned capacity is regional; plan DR capacity explicitly.
- Keep vector DBs, logs and traces (which contain prompts) in the same residency zone.

## 9. Prompt and model versioning

### 9.1 Prompts and model configs as versioned artifacts

**In one line:** A prompt plus its model and parameters is a deployable artifact; version it, review it, test it and roll it back like code.

**Analogy:** Database migrations or feature-flag configs: small text changes with big production impact, so they need versioning, review and rollback.

**How it works:**
1. Define a **prompt config** that bundles template, model alias or pinned model version, temperature, `max_tokens`, tools, output schema, and guardrail settings.
2. Store it either in Git (config as code, reviewed via pull requests) or in a **prompt registry** (Langfuse, PromptLayer, MLflow prompt registry, Portkey and similar) with immutable versions and labels such as `production` and `staging`.
3. Services load prompts by name + label at startup or with short-TTL caching, so prompt rollouts do not require a code deploy.
4. Every trace records the prompt name and version, so quality changes can be tied to a specific version.

**Example:**

```yaml
# prompts/support-answer.yaml
name: support-answer
version: 14
model: chat-default            # gateway alias
pinned_model: gpt-4o-2024-08-06  # example of a dated snapshot; use your provider's current ids
temperature: 0.2
max_tokens: 400
output_schema: schemas/support-answer.json
template: |
  You are a support assistant for {{company}}.
  Answer only from the provided context. If unsure, say you don't know.
  Context:
  {{context}}
  Question: {{question}}
eval_suite: evals/support-answer.yaml
owner: team-support
```

**In production:**
- Who can change production prompts is an access-control question. Non-engineers (product, domain experts) often edit prompts; give them a registry UI with review and eval gates rather than direct production access.
- Keep model-specific prompt variants for fallback models.

### 9.2 Pinning model versions

**In one line:** Call dated, immutable model versions in production instead of floating aliases like "latest", and upgrade deliberately.

**How it works:**
1. Providers often offer both aliases (which move to newer versions) and dated snapshots (fixed). Self-hosted models are pinned by checkpoint revision hash.
2. Production uses pinned versions; a scheduled upgrade runs the new version through evals, canary and rollout.
3. Track provider deprecation schedules; snapshots are retired on announced dates.

**Example:** A team used a floating alias. The provider moved it to a newer snapshot; JSON outputs began including an extra preamble line, and the parser failure rate went from 0.5% to 7% overnight. With a pinned version and an upgrade pipeline, the change would have been caught by contract tests before rollout.

**In production:**
- Even pinned API models can change behavior slightly (infrastructure changes, safety system updates). Run a small daily eval "canary" against production models to detect silent drift.
- Record the model version returned in API responses in your traces.

## 10. CI/CD for LLM applications

### 10.1 The pipeline

**In one line:** CI/CD for LLM apps adds eval gates on prompt, model and retrieval changes, and progressive delivery (shadow, canary, A/B) with quality metrics as rollback triggers.

**Analogy:** Like adding integration tests and canary analysis for a service, except the "tests" are statistical: scores on an eval dataset with thresholds.

**How it works:**

```mermaid
flowchart LR
    PR["PR: prompt / model / code change"] --> UT["Unit + contract tests (mocked LLM)"]
    UT --> EV["Offline eval suite (golden set, LLM-as-judge)"]
    EV -->|"score >= baseline - tolerance"| STG["Staging + load test"]
    EV -->|"regression"| BLOCK["Block merge"]
    STG --> SHADOW["Shadow traffic (optional)"]
    SHADOW --> CANARY["Canary 5% -> 25% -> 100%"]
    CANARY --> MON["Online metrics: quality, latency, cost, errors"]
    MON -->|"breach"| RB["Rollback (flag / prompt label)"]
```

1. **Triggers:** any change to code, prompt, model version, retrieval config (chunking, embedding model, top-k), or guardrails.
2. **Fast checks:** unit tests with mocked LLM, schema/contract tests, prompt template rendering tests.
3. **Eval gate:** run the eval suite (for example 300 golden cases) and compare with the current production baseline. Block if the score drops beyond tolerance or if any critical case fails.
4. **Staging:** end-to-end tests through the real gateway, load test for latency and rate limits.
5. **Progressive delivery:** feature flags or gateway weights for canary; shadow traffic for risky changes.
6. **Online monitoring:** user feedback (thumbs up/down), online LLM-judge scores on sampled traffic, task success, escalation to humans, latency, cost per request.
7. **Rollback:** flip the flag or move the `production` label back to the previous prompt version; seconds, no redeploy.

**Example:** A prompt change improves helpfulness from 4.1 to 4.3 (judge score out of 5) but faithfulness drops from 96% to 91% on the golden set. Gate rule "faithfulness >= 95%" blocks the merge. The author fixes the instruction and reruns.

**In production:**
- Eval runs cost money and time; use a fast smoke subset on every PR and the full suite nightly or before release.
- LLM-judge scores are noisy; compare against a baseline run in the same pipeline, and use enough cases for differences to be meaningful.

### 10.2 Shadow traffic, canary, A/B tests and feature flags

**Shadow traffic:**
- Send a copy of real requests to the new version; do not show its output to users. Compare outputs offline (judge, diff, cost, latency).
- Great for model swaps (for example moving to a cheaper model). Costs double tokens for the shadow share; sample (for example 5%).
- Strip or respect side effects: shadow agents must not execute write tools.

**Canary:**
- Route 1-5% of users to the new version, watch error rate, latency, cost, feedback and online quality, then ramp up.
- Use sticky assignment (by user ID) so a user does not flip between versions within a conversation.

**A/B tests:**
- For product decisions (does the new assistant improve resolution rate?). Requires enough traffic and a business metric (resolution rate, conversion, time saved), not just judge scores.

**Feature flags:**
- LaunchDarkly, Unleash, or homegrown flags to switch prompts, models and features per tenant or percentage. Also the kill switch for an AI feature during incidents.

**In production:**
- Write down rollback triggers before the rollout (for example "rollback if thumbs-down rate rises 20% relative or p95 latency exceeds 6 s for 10 minutes").

## 11. Cost management

**In one line:** LLM cost is variable, per call and per token, so manage it like cloud FinOps: attribute it, budget it, set guardrails and optimize the biggest consumers.

**Analogy:** Like managing a cloud bill where every request has a price tag, and a single bad loop can burn a month's budget in a day.

**How it works:**
1. **Attribution:** tag every call with team, feature, environment, tenant; dashboards by these dimensions.
2. **Budgets:** per team and feature monthly budgets in the gateway; alerts at 50/80/100%.
3. **Per-request guards:** `max_tokens` on every call, input size limits (truncate or reject huge documents), agent step limits and per-task token budgets.
4. **Optimization levers (usual order of payoff):** prompt caching layout, routing to smaller models, shorter prompts (fewer RAG chunks, compressed history), output length limits, exact/semantic caching, batch APIs for offline work, self-hosting high-volume steady workloads.
5. **Unit economics:** measure **cost per successful task** (for example cost per resolved ticket), not just cost per call. A cheap model that fails 30% of the time and triggers retries or human escalations may cost more.

**Example (illustrative):** A document Q&A feature.
- 400,000 requests/month. Average 8,000 input tokens (10 chunks + history), 500 output tokens. Illustrative price $2.50/1M input, $10/1M output.
- Cost/request = 8,000 x 2.5/1M + 500 x 10/1M = $0.020 + $0.005 = $0.025. Monthly = $10,000.
- Optimizations: rerank and keep 4 chunks (input 4,000), static prefix cached (2,000 of the 4,000 tokens at a 90% discount), output capped at 300 tokens.
- New cost/request = 2,000 x 2.5/1M + 2,000 x 0.25/1M + 300 x 10/1M = $0.005 + $0.0005 + $0.003 = $0.0085. Monthly about $3,400, a 66% saving, after checking evals still pass.
- Cost per successful task: if 85% of answers resolve the question, cost per resolution = $0.0085 / 0.85 = $0.010.

**In production:**
- Anomaly alerts on spend per hour catch runaway agents and retry storms early.
- Reasoning models bill hidden reasoning tokens as output; track them separately.
- Report a monthly FinOps view: top 10 features by cost, cost per successful task trend, cache savings, routing savings.

## 12. Reliability SLOs and graceful degradation

### 12.1 SLOs for AI features

**In one line:** AI features need the usual availability and latency SLOs plus quality SLOs, because a fast, available service that gives wrong answers is still failing.

**How it works:**
1. **Availability SLO:** for example 99.9% of requests return a non-error response (including fallback responses).
2. **Latency SLOs:** p95 TTFT (for example < 1.5 s) and p95 end-to-end (for example < 8 s) for the chat feature; different targets for batch.
3. **Quality SLOs:** for example "online judge faithfulness >= 95% on sampled traffic, measured daily", "JSON schema validity >= 99.5%", "thumbs-down rate <= 8%".
4. **Error budgets** apply as usual: if the quality budget is burned, freeze prompt/model changes and focus on fixes.

**Example:** SLO dashboard for "support assistant": availability 99.95% (OK), p95 TTFT 1.2 s (OK), schema validity 99.7% (OK), faithfulness 93.8% vs 95% target (breach). The team pauses a planned model swap and investigates retrieval quality.

**In production:**
- Your SLO can only be as high as your providers' combined reliability unless you have fallbacks. With two independent providers each at 99.5% and fast failover, theoretical availability approaches `1 - 0.005 x 0.005 = 99.9975%`; in practice failures correlate and failover is imperfect, so expect less.

### 12.2 Graceful degradation

**In one line:** When parts of the AI stack fail or are overloaded, serve a reduced but useful experience instead of an error.

**How it works (degradation ladder):**
1. Primary model -> fallback model (maybe lower quality, with prompt variant).
2. Reduce work: fewer retrieved chunks, shorter `max_tokens`, disable optional steps (query rewriting, reranking).
3. Serve cached answers (exact or semantic) for common questions.
4. Non-LLM fallback: classic search results, FAQ links, rule-based responses.
5. Honest message + human handoff ("Our assistant is busy; here are relevant articles / contact support").

**Example:** During a provider outage, the support bot switches to the fallback model for logged-in premium users and to "search results + FAQ links" for anonymous users, keeping the page functional while protecting the limited fallback quota.

**In production:**
- Every AI feature should have a documented "what happens when the model is down" behavior and a feature-flag kill switch.
- Test degradation paths regularly; untested fallbacks fail when needed.

## 13. Security integration

**In one line:** The LLM platform must plug into your existing security controls: secrets, identity, PII protection, audit and data access rules.

**How it works:**
1. **Secrets:** provider keys in Vault / cloud secret managers, only in the gateway. Rotate regularly. Product services use gateway virtual keys or workload identity.
2. **Identity and authorization:** propagate the end-user identity to retrieval and tools, so RAG and agents only access data the user can access ([Module 14](14-ai-security-guardrails-and-responsible-ai.md)).
3. **PII handling:** detect and redact or tokenize PII before sending to external providers when policy requires; redact in logs and traces.
4. **Audit:** immutable logs of who called which model with which prompt version, which tools were executed, and what data sources were accessed. Retention aligned with policy.
5. **Provider data terms:** zero data retention or no-training agreements where needed; document per provider.
6. **Guardrails and prompt injection defenses** at orchestration, with least-privilege tools.

**Example:** A healthcare platform: gateway redacts patient identifiers with a PII service before calls to external models, stores the mapping in a secure vault, re-inserts identifiers in the response, and logs only redacted prompts to the tracing system.

**In production:**
- Traces containing full prompts are sensitive data. Apply access control, retention limits and redaction to the observability stack.

## 14. Testing strategy for LLM apps

**In one line:** Combine classic deterministic tests (with the LLM mocked) for your code, contract tests for structured outputs, statistical eval suites for quality, and load tests for capacity and rate limits.

**How it works:**
1. **Unit tests with mocked LLM:** test prompt building, parsing, tool execution, error handling, retries and fallbacks. Use fixed fake responses (including malformed JSON, refusals, timeouts, 429s).
2. **Contract tests on structured output:** for a real model, assert the response validates against the JSON schema, required fields exist, enums are valid. Run on model or prompt changes.
3. **Eval suites:** golden datasets with expected answers or rubrics; metrics like accuracy, faithfulness, relevance; regression thresholds ([Module 13](13-evaluation-and-observability.md)).
4. **Adversarial tests:** prompt injection, jailbreak attempts, PII leakage cases ([Module 14](14-ai-security-guardrails-and-responsible-ai.md)).
5. **Load tests:** realistic prompt sizes and concurrency through the gateway; verify rate limits, queueing, autoscaling and cost per 1,000 requests. Use a mock LLM server for gateway performance tests to avoid huge bills, and a short real test for end-to-end numbers.
6. **Chaos tests:** inject provider errors and latency to verify circuit breakers and degradation.

**Example (Java unit test with a mocked model client):**

```java
@Test
void fallsBackToSafeMessageOnMalformedJson() {
    LlmClient llm = mock(LlmClient.class);
    when(llm.complete(any())).thenReturn("Sure! Here is the JSON: {\"intent\": ");  // truncated
    IntentService service = new IntentService(llm, new ObjectMapper());

    IntentResult result = service.classify("I want a refund");

    assertThat(result.intent()).isEqualTo(Intent.UNKNOWN);
    assertThat(result.needsHumanReview()).isTrue();
}
```

**In production:**
- Keep "LLM is non-deterministic" out of unit tests by mocking; keep it in eval suites by measuring rates.
- Record-and-replay fixtures (store real model responses once, replay in CI) make integration tests deterministic and cheap.

## 15. Stack mapping: Java/Spring vs Python

**In one line:** You can build production LLM systems fully in Java/Spring; Python has the larger AI ecosystem, and many teams mix both.

| Concern | Java / Spring | Python |
|---|---|---|
| LLM client and abstractions | Spring AI (`ChatClient`, advisors, structured output), LangChain4j (`AiServices`) | Provider SDKs, LangChain, LlamaIndex |
| RAG | Spring AI `VectorStore` + advisors, LangChain4j embedding stores | LlamaIndex, LangChain retrievers |
| Agents / workflows | LangChain4j agents/tools, Spring AI tool calling, Embabel, custom state machines | LangGraph, CrewAI, OpenAI Agents SDK and similar |
| Resilience | Resilience4j (Retry, CircuitBreaker, RateLimiter, Bulkhead, TimeLimiter) | tenacity, gateway-level retries |
| API layer | Spring Boot (MVC or WebFlux), Spring Cloud Gateway | FastAPI, Starlette |
| Streaming | WebFlux `Flux<ServerSentEvent>`, `SseEmitter` | FastAPI `StreamingResponse`, sse-starlette |
| Observability | Micrometer + OpenTelemetry, Spring AI observations | OpenTelemetry, Langfuse/LangSmith SDKs |
| Messaging | Spring Kafka, Spring Cloud Stream | aiokafka, Celery, Arq |

**How teams split work:**
1. Java/Spring for the **orchestration and business services** (existing auth, transactions, domain logic, Kafka integrations).
2. Python for **ML-heavy pieces** (eval pipelines, fine-tuning, custom retrieval experiments, notebooks), sometimes for agent services where the Python framework ecosystem matters.
3. Both talk to the same LLM gateway via the OpenAI-compatible API, so the language choice does not lock the model choice.

**Example (Spring AI with structured output):**

```java
record TicketTriage(String category, String priority, boolean needsHuman) {}

TicketTriage triage = chatClient.prompt()
        .system("Classify support tickets. Categories: BILLING, TECHNICAL, ACCOUNT, OTHER.")
        .user(ticketText)
        .call()
        .entity(TicketTriage.class);
```

**In production:**
- Spring AI and LangChain4j APIs evolve quickly; pin versions and check release notes.
- Do not duplicate gateway features (retries, fallbacks, rate limits) inside every service. Keep a thin client-side policy (timeouts, circuit breaker, limited retries) and let the gateway own the rest.

## 16. Team practices and on-call runbooks for AI incidents

**In one line:** AI features fail in new ways (quality regressions, cost spikes, provider drift, prompt injection), so on-call needs AI-specific alerts, dashboards and runbooks.

**How it works:**
1. **Ownership:** each AI feature has an owning team, prompt owners, eval owners and a cost budget owner.
2. **Alerts:** provider error rate, 429 rate, p95 TTFT, fallback-rate, schema-failure rate, online quality score drop, spend per hour anomaly, guardrail-trigger spike.
3. **Dashboards:** per feature: traffic, latency, errors, cost, quality, model/prompt versions in use.
4. **Runbooks** for common incidents (below), with exact switches: flag names, gateway alias change commands, contacts.
5. **Post-incident reviews** include eval additions: every incident becomes a new test case.

**Runbook examples:**

| Incident | First checks | Immediate actions |
|---|---|---|
| Provider outage / 5xx spike | Provider status, gateway error by deployment | Confirm circuit breaker opened; force fallback alias; enable degradation mode |
| 429 storm | Which key/team hit limits, traffic source | Rebalance quotas, enable spillover, throttle batch jobs |
| Quality drop (complaints, judge score down) | Recent prompt/model/retrieval changes, model version in responses | Roll back prompt label or model pin; compare traces before/after |
| Cost spike | Spend by feature/key per hour, tokens per request | Kill switch on the runaway feature, cap `max_tokens`, check agent loops and retry storms |
| Latency spike | TTFT vs total, prompt sizes, provider latency | Route to faster deployment/model, reduce context, check streaming buffering |
| Prompt injection / data leak report | Traces of the reported session, tools executed | Disable affected tool, block pattern in guardrails, security incident process |

**In production:**
- Practice game days for AI incidents (provider down, model silently changed, cost runaway).
- Keep humans in the loop for high-impact actions; on-call should be able to disable autonomous actions in one switch.

## How it works in production

A realistic platform for a mid-to-large company with 15-30 AI features:

```mermaid
flowchart TB
    subgraph Edge
        AG["API gateway / ingress (SSE-safe)"]
    end
    subgraph Apps["Product services (Spring Boot / FastAPI)"]
        S1["Support assistant"]
        S2["Doc extraction workers"]
        S3["Analyst copilot (agent)"]
    end
    subgraph Platform["AI platform"]
        LGW["LLM gateway cluster (LiteLLM / Kong / custom)"]
        RED["Redis: rate limits + exact/semantic cache"]
        PG["Postgres: keys, budgets, spend logs"]
        PRM["Prompt registry"]
        GRD["Guardrail service"]
        EVS["Eval service + golden sets"]
    end
    subgraph Models
        AZ["Cloud model service, region 1 (private endpoint)"]
        AZ2["Cloud model service, region 2"]
        OP["Second provider"]
        VL["Self-hosted vLLM pool"]
    end
    K["Kafka: jobs + cost events"]
    O["OTel collector -> traces, metrics, cost dashboards"]
    AG --> S1
    AG --> S3
    K --> S2
    S1 --> LGW
    S2 --> LGW
    S3 --> LGW
    S1 --> GRD
    S1 --> PRM
    LGW --> RED
    LGW --> PG
    LGW --> AZ
    LGW --> AZ2
    LGW --> OP
    LGW --> VL
    LGW --> K
    S1 --> O
    LGW --> O
    EVS --> O
```

**Numbers (illustrative):**
- 5M LLM calls/day across features; gateway overhead p95 under 20 ms; 3+ gateway replicas across zones.
- Cache: exact hit rate 15% overall (60% for document classification), semantic cache only on the FAQ feature with ~20% hit rate at a tuned threshold.
- Routing: about 70% of calls go to small models.
- Fallback rate normally < 0.5%; alert above 2%.
- Monthly spend reported per team; top 3 features account for most of the spend, which is typical.

**Failure modes and responses:**
- **Gateway becomes a single point of failure:** HA replicas, health checks, emergency direct-to-provider path for critical features (with keys in a break-glass vault).
- **Redis down:** gateway fails open for caching (skip cache) but must decide for rate limits (fail open with local in-memory limits is common).
- **Silent model change:** daily canary eval detects drift; pinned versions limit blast radius.
- **Runaway agent loop:** per-task token budget and step limits stop it; spend anomaly alert pages on-call.
- **Streaming broken by an infra change:** synthetic check measuring TTFT through the public endpoint.

## Common mistakes and anti-patterns

- **Provider keys in every service.** Leaks, no quotas, no attribution. Centralize in the gateway with virtual keys.
- **Retrying at every layer.** Retry amplification turns a brief provider hiccup into an outage. Retry in one place with budgets.
- **Retrying after streaming started.** Users see duplicated or contradicting text. Retry only before the first token.
- **Floating model aliases in production.** Silent behavior changes. Pin versions; upgrade through evals.
- **Prompts hard-coded in code with no version in traces.** You cannot tell which prompt caused a regression. Version prompts and log the version.
- **Semantic cache without tenant scoping or threshold tuning.** Wrong or leaked answers. Scope keys, tune on labeled pairs, limit to safe use cases.
- **Fallback to a different model with the same prompt and no evals.** Fallback "works" but output format breaks downstream. Eval fallback paths.
- **One global timeout.** Either long reports time out or hung calls block threads for minutes. Per-use-case connect, TTFT and total timeouts.
- **No `max_tokens` and no agent step limits.** Cost spikes and runaway loops. Always cap.
- **Measuring cost per call instead of cost per successful task.** Leads to "cheap" choices that cost more overall.
- **Treating evals as a one-time project.** Quality drifts with data and models. Evals in CI and online.
- **Blocking threads on long LLM calls in a servlet stack at high concurrency.** Thread pool exhaustion. Use WebFlux/virtual threads, bulkheads and timeouts.
- **Ignoring proxies when adding streaming.** Buffering ingress makes streaming pointless. Test end to end.

## Tech lead lens

**Decisions you will own:**
- **Platform scope:** which capabilities are central (gateway, tracing, prompt registry, guardrails, evals) and which stay in product teams.
- **Gateway build vs buy:** adopt LiteLLM/Kong/Envoy/cloud gateway vs custom; criteria: providers needed, streaming support, latency overhead, budgets, compliance, team capacity.
- **Provider strategy:** primary and secondary providers, residency rules, provisioned vs pay-as-you-go capacity, exit plan.
- **Release process:** what changes require eval gates, who approves prompt changes, canary rules and rollback triggers.
- **SLOs and budgets:** availability, latency and quality SLOs per feature; monthly budgets and chargeback.

**Trade-offs to explain:**
- More fallbacks increase availability but add quality variance and residency risk.
- Semantic caching cuts cost and latency but risks wrong answers; use it only where errors are cheap.
- Centralized gateway improves control but adds a hop and a shared dependency; invest in its reliability.
- Pinning models gives stability but you must budget time for upgrades before deprecation dates.

**How to explain to stakeholders:**
- "The gateway is our single front door to AI providers: it controls who can spend what, keeps us running when a provider fails, and tells finance which feature costs what."
- "We test AI changes with a scored exam (our eval set) before release, and we can roll back a prompt in seconds."

**What to measure:**
- Per feature: requests, p95 TTFT and E2E, error and fallback rate, cache hit rate and precision, tokens per request, cost per successful task, quality SLO attainment, user feedback.
- Platform: gateway latency overhead, provider error and 429 rates, budget utilization by team, time to roll back.

## Hands-on lab

**Goal:** run a LiteLLM proxy in front of two models with fallback, per-key budgets and Redis caching; call it from a Spring Boot service that uses Resilience4j and streams responses to the browser via SSE.

**You need:** Docker, Java 21, Maven, one provider API key (OpenAI in this example) and Ollama running locally as the second "provider" (no extra key needed). If you have a second cloud provider key (for example Anthropic), add it as another fallback.

**Step 1: LiteLLM config (`litellm/config.yaml`).** Model ids change often; replace them with current ones from the provider docs.

```yaml
model_list:
  - model_name: chat-default                 # alias used by apps
    litellm_params:
      model: openai/gpt-4o-mini              # replace with a current small model id
      api_key: os.environ/OPENAI_API_KEY
      timeout: 30
  - model_name: chat-local                   # fallback: local model via Ollama
    litellm_params:
      model: ollama_chat/qwen2.5:1.5b
      api_base: http://host.docker.internal:11434
  # Optional second cloud provider:
  # - model_name: chat-alt
  #   litellm_params:
  #     model: anthropic/<current-small-model-id>
  #     api_key: os.environ/ANTHROPIC_API_KEY

litellm_settings:
  num_retries: 2                             # retries inside the gateway
  request_timeout: 30
  fallbacks: [{"chat-default": ["chat-local"]}]
  allowed_fails: 3                           # failures before a deployment is cooled down
  cooldown_time: 60
  cache: true
  cache_params:
    type: redis
    host: redis
    port: 6379
    ttl: 600

general_settings:
  master_key: os.environ/LITELLM_MASTER_KEY
  database_url: os.environ/DATABASE_URL      # needed for virtual keys and budgets
```

- LiteLLM config keys evolve; if a setting is rejected, check the LiteLLM proxy docs for your version (some settings can also live under `router_settings`).

**Step 2: Docker Compose (`docker-compose.yml`).**

```yaml
services:
  litellm:
    image: ghcr.io/berriai/litellm:main-stable
    command: ["--config", "/app/config.yaml", "--port", "4000"]
    ports: ["4000:4000"]
    volumes: ["./litellm/config.yaml:/app/config.yaml"]
    environment:
      OPENAI_API_KEY: ${OPENAI_API_KEY}
      LITELLM_MASTER_KEY: sk-master-change-me
      DATABASE_URL: postgresql://llm:llm@postgres:5432/litellm
    extra_hosts: ["host.docker.internal:host-gateway"]   # reach Ollama on Linux
    depends_on: [postgres, redis]
  postgres:
    image: postgres:16
    environment: { POSTGRES_USER: llm, POSTGRES_PASSWORD: llm, POSTGRES_DB: litellm }
  redis:
    image: redis:7
```

```bash
ollama pull qwen2.5:1.5b && ollama serve &   # skip if Ollama already runs
export OPENAI_API_KEY=sk-...
docker compose up -d
```

**Step 3: create a team key with a budget and limits.**

```bash
curl -s http://localhost:4000/key/generate \
  -H "Authorization: Bearer sk-master-change-me" \
  -H "Content-Type: application/json" \
  -d '{"models": ["chat-default", "chat-local"],
       "max_budget": 1.0, "budget_duration": "30d",
       "rpm_limit": 30, "tpm_limit": 20000,
       "metadata": {"team": "support", "feature": "assistant"}}'
# Response contains "key": "sk-..."  -> export TEAM_KEY=sk-...
```

**Step 4: test caching, fallback and limits.**

```bash
# Same request twice: the second should be much faster (served from Redis).
for i in 1 2; do
  time curl -s http://localhost:4000/v1/chat/completions \
    -H "Authorization: Bearer $TEAM_KEY" -H "Content-Type: application/json" \
    -d '{"model":"chat-default","messages":[{"role":"user","content":"Define idempotency in one line."}],"max_tokens":50}' \
    > /dev/null
done

# Force the fallback path (LiteLLM supports a mock flag for testing fallbacks).
curl -s http://localhost:4000/v1/chat/completions \
  -H "Authorization: Bearer $TEAM_KEY" -H "Content-Type: application/json" \
  -d '{"model":"chat-default","mock_testing_fallbacks":true,
       "messages":[{"role":"user","content":"Which model are you?"}],"max_tokens":50}'

# Check spend for the key.
curl -s "http://localhost:4000/key/info?key=$TEAM_KEY" -H "Authorization: Bearer sk-master-change-me"
```

- Also try: stop Ollama and force fallback (you get an error after retries); set `max_budget` to `0.0001` on a new key and watch requests get rejected once spend exceeds it; fire 40 requests in a loop to see `rpm_limit` responses (429).

**Step 5: Spring Boot service with Resilience4j and SSE.**

Dependencies (`pom.xml`): `spring-boot-starter-webflux`, `io.github.resilience4j:resilience4j-spring-boot3`, `io.github.resilience4j:resilience4j-reactor`.

`application.yml`:

```yaml
llm:
  gateway:
    url: http://localhost:4000
    key: ${TEAM_KEY}

resilience4j:
  circuitbreaker:
    instances:
      llm:
        sliding-window-size: 20
        minimum-number-of-calls: 10
        failure-rate-threshold: 50
        wait-duration-in-open-state: 30s
        permitted-number-of-calls-in-half-open-state: 3
        ignore-exceptions:
          - com.example.llm.StreamInterruptedException
  retry:
    instances:
      llm:
        max-attempts: 2                 # the gateway already retries; keep this small
        wait-duration: 500ms
        enable-exponential-backoff: true
        exponential-backoff-multiplier: 2
        enable-randomized-wait: true
        randomized-wait-factor: 0.5
        retry-exception-predicate: com.example.llm.RetryableLlmError
```

`LlmGatewayClient.java`:

```java
package com.example.llm;

@Component
public class LlmGatewayClient {
    private final WebClient webClient;
    private final CircuitBreaker circuitBreaker;
    private final Retry retry;
    private final ObjectMapper mapper;

    public LlmGatewayClient(WebClient.Builder builder,
                            @Value("${llm.gateway.url}") String url,
                            @Value("${llm.gateway.key}") String key,
                            CircuitBreakerRegistry cbRegistry,
                            RetryRegistry retryRegistry,
                            ObjectMapper mapper) {
        this.webClient = builder.baseUrl(url)
                .defaultHeader(HttpHeaders.AUTHORIZATION, "Bearer " + key)
                .build();
        this.circuitBreaker = cbRegistry.circuitBreaker("llm");
        this.retry = retryRegistry.retry("llm");
        this.mapper = mapper;
    }

    public Flux<String> streamChat(String question) {
        Map<String, Object> body = Map.of(
                "model", "chat-default",
                "stream", true,
                "max_tokens", 300,
                "messages", List.of(Map.of("role", "user", "content", question)));

        return Flux.defer(() -> {
                    AtomicBoolean started = new AtomicBoolean(false);
                    return webClient.post().uri("/v1/chat/completions")
                            .contentType(MediaType.APPLICATION_JSON)
                            .accept(MediaType.TEXT_EVENT_STREAM)
                            .bodyValue(body)
                            .retrieve()
                            .onStatus(HttpStatusCode::isError, resp -> resp.bodyToMono(String.class)
                                    .defaultIfEmpty("")
                                    .map(msg -> new LlmCallException(resp.statusCode().value(), msg)))
                            .bodyToFlux(new ParameterizedTypeReference<ServerSentEvent<String>>() {})
                            .mapNotNull(ServerSentEvent::data)
                            .takeWhile(data -> !"[DONE]".equals(data))
                            .map(this::extractDelta)
                            .filter(token -> !token.isEmpty())
                            .timeout(Duration.ofSeconds(20))   // first-token and stall timeout
                            .doOnNext(token -> started.set(true))
                            .onErrorMap(e -> started.get() && !(e instanceof StreamInterruptedException),
                                    StreamInterruptedException::new);
                })
                .transformDeferred(CircuitBreakerOperator.of(circuitBreaker))
                .transformDeferred(RetryOperator.of(retry));
    }

    private String extractDelta(String json) {
        try {
            JsonNode content = mapper.readTree(json).path("choices").path(0).path("delta").path("content");
            return content.isMissingNode() || content.isNull() ? "" : content.asText();
        } catch (JsonProcessingException e) {
            return "";
        }
    }
}
```

Supporting classes:

```java
public class LlmCallException extends RuntimeException {
    private final int status;
    public LlmCallException(int status, String body) { super("LLM gateway " + status + ": " + body); this.status = status; }
    public int status() { return status; }
}

public class StreamInterruptedException extends RuntimeException {
    public StreamInterruptedException(Throwable cause) { super("stream interrupted after first token", cause); }
}

public class RetryableLlmError implements Predicate<Throwable> {
    @Override
    public boolean test(Throwable e) {
        if (e instanceof StreamInterruptedException || e instanceof CallNotPermittedException) return false;
        if (e instanceof LlmCallException ex) {
            return ex.status() == 429 || ex.status() == 502 || ex.status() == 503 || ex.status() == 504;
        }
        return e instanceof WebClientRequestException || e instanceof TimeoutException;
    }
}
```

`AssistantController.java`:

```java
@RestController
public class AssistantController {
    private final LlmGatewayClient client;
    public AssistantController(LlmGatewayClient client) { this.client = client; }

    @GetMapping(value = "/ask", produces = MediaType.TEXT_EVENT_STREAM_VALUE)
    public Flux<ServerSentEvent<String>> ask(@RequestParam String q) {
        ServerSentEvent<String> done = ServerSentEvent.builder("").event("done").build();

        Flux<ServerSentEvent<String>> tokens = client.streamChat(q)
                .map(t -> ServerSentEvent.builder(t).event("token").build())
                .concatWith(Mono.just(done))
                .onErrorResume(StreamInterruptedException.class, e -> Flux.just(
                        ServerSentEvent.builder("The answer was interrupted. Please retry.").event("error").build(), done))
                .onErrorResume(e -> Flux.just(
                        ServerSentEvent.builder("The assistant is busy. Here are help articles: /help").event("degraded").build(), done));

        Flux<ServerSentEvent<String>> heartbeat = Flux.interval(Duration.ofSeconds(15))
                .map(i -> ServerSentEvent.<String>builder().comment("ping").build());

        return Flux.merge(heartbeat, tokens).takeUntil(e -> "done".equals(e.event()));
    }
}
```

Run and test:

```bash
export TEAM_KEY=sk-...   # from step 3
mvn spring-boot:run
curl -N "http://localhost:8080/ask?q=Explain%20circuit%20breakers%20in%203%20bullets"
```

**What each piece demonstrates:**
- LiteLLM owns provider keys, gateway-level retries, fallback to the local model, Redis caching and per-key budgets.
- The Spring service has a **thin** resilience layer: a circuit breaker so it fails fast when the gateway is unhealthy, and at most one retry, only for retryable errors and only before the first token (mid-stream failures become `StreamInterruptedException`, which is never retried).
- The 20 s `timeout` acts as both a TTFT timeout and a stall detector between chunks.
- Heartbeat comments keep idle proxies and load balancers from closing the connection.
- If the browser disconnects, WebFlux cancels the subscription, which cancels the upstream HTTP call to the gateway.

**Expected result:**
- `curl -N` prints `event:token` lines as text streams in, then `event:done`.
- The second identical request in step 4 returns noticeably faster (cache hit); spend for the key increases only for non-cached calls (check `/key/info`).
- With `mock_testing_fallbacks`, the answer comes from the local Qwen model.
- Stop the LiteLLM container and call `/ask` repeatedly: you get `event:degraded` responses; after 10+ failures the circuit opens and responses return immediately without waiting for connection timeouts.
- Exceeding the key's RPM or budget returns errors that your service turns into `degraded` events. (Python equivalent: OpenAI SDK with `base_url="http://localhost:4000/v1"`, served via FastAPI `StreamingResponse`.)

## Interview questions and answers

### Basic

**Q1. What is an LLM gateway and why would you put one in front of model providers?** `Basic`

<details><summary>Answer</summary>

- An LLM gateway is a reverse proxy that gives all apps one API to all models, while centralizing keys, quotas, retries, fallbacks, caching, logging and cost tracking.
- Without it, each service embeds provider keys and its own retry logic; you cannot enforce budgets, attribute cost or switch providers quickly.
- Key features: virtual keys per team, token-based rate limits, fallback chains, circuit breakers, load balancing across deployments, cost per team/feature, audit logs.
- Example: switching the "chat-default" alias to a new model in one config change instead of 20 service deployments.
- Trade-off: an extra hop and a critical shared dependency, so it must be highly available and low-latency.

**What the interviewer looks for:** Mapping gateway features to platform concerns (security, reliability, cost), not just "a proxy".
**Likely follow-up:** "Build or buy?" Usually adopt LiteLLM, Kong, Envoy AI Gateway or a cloud gateway, then add thin custom pieces for auth and chargeback.

</details>

**Q2. What is the difference between an exact cache and a semantic cache?** `Basic`

<details><summary>Answer</summary>

- Exact cache returns a stored response when the normalized request (model, prompt, params) hashes to the same key.
- Semantic cache embeds the query and returns a stored answer if a previous query is similar above a threshold.
- Exact: no wrong hits, but low hit rate on free text. Semantic: higher hit rate, but risk of returning the answer to a different question ("cancel order" vs "cancel subscription").
- Both must be scoped by tenant, permissions, prompt version and data freshness.

**What the interviewer looks for:** Awareness of wrong-hit risk and scoping.
**Likely follow-up:** "How do you pick the threshold?" Tune on labeled query pairs for precision of hits, then monitor wrong-hit reports.

</details>

**Q3. Why should production apps pin model versions?** `Basic`

<details><summary>Answer</summary>

- Floating aliases can move to a new model version without your deploy, changing outputs, formatting, refusals and latency.
- Pinned dated snapshots (or checkpoint hashes for self-hosted) make behavior reproducible and debuggable.
- Upgrades then go through evals, canary and rollback like any dependency upgrade.
- Track provider deprecation dates so pinned versions are upgraded before retirement.

**What the interviewer looks for:** Treating models as versioned dependencies.
**Likely follow-up:** "Can pinned models still drift?" Slightly, so run a daily canary eval against production models.

</details>

**Q4. How is LLMOps different from classic MLOps and DevOps?** `Basic`

<details><summary>Answer</summary>

- DevOps covers build, deploy and run of code; MLOps adds data, training, model registry and drift monitoring for models you train.
- LLMOps focuses on apps built on (mostly pre-trained) LLMs: prompts as artifacts, model/provider management, gateways, token cost, evals with LLM-as-judge, guardrails, RAG pipelines and tracing of multi-step chains.
- Key differences: non-deterministic outputs, quality measured statistically, per-token variable cost, external provider dependencies, prompt changes as deploys.
- Many practices carry over: CI/CD, canaries, SLOs, observability, incident management.

**What the interviewer looks for:** Clear distinctions plus continuity with existing engineering practice.
**Likely follow-up:** "What is the most important new practice?" Eval-gated releases for prompt and model changes.

</details>

**Q5. How do you handle 429 rate-limit errors from an LLM provider?** `Basic`

<details><summary>Answer</summary>

- Prevent: token budgets per team in the gateway below provider limits, queues to smooth bursts, separate limits for batch.
- Handle: honor `Retry-After`, exponential backoff with jitter, limited attempts within a deadline.
- Spill over: other deployments, regions or a fallback model.
- Fix root cause: request higher quota or provisioned throughput, reduce tokens (prompt caching, shorter prompts, routing to smaller models).

**What the interviewer looks for:** Prevention plus handling, not only "retry".
**Likely follow-up:** "Why jitter?" Without it, all clients retry at the same moments and create synchronized spikes.

</details>

**Q6. SSE or WebSockets for streaming LLM responses?** `Basic`

<details><summary>Answer</summary>

- SSE is the default: one-way server-to-client over plain HTTP, simple, works with HTTP/2, standard in LLM APIs, easy through most proxies.
- WebSockets when you need bidirectional real-time traffic: voice, interrupts mid-generation, collaborative sessions.
- Either way, disable proxy buffering, handle idle timeouts with heartbeats, and cancel upstream calls on client disconnect.

**What the interviewer looks for:** Choosing the simplest fit and knowing proxy pitfalls.
**Likely follow-up:** "How do you stop paying for abandoned streams?" Propagate cancellation from the client connection to the upstream model call.

</details>

### Intermediate

**Q7. Design token-based rate limiting for multiple teams sharing one provider quota.** `Intermediate`

<details><summary>Answer</summary>

- Allocate the provider TPM across teams (for example 500K/300K/200K of 1M), plus a global limiter below the provider limit.
- Per request, reserve `estimated_input_tokens + max_tokens` from the team's token bucket in Redis (atomic Lua script).
- After the response, reconcile with actual usage and refund unused output reservation.
- Over limit: return 429 with `Retry-After`, or queue for async workloads.
- Add RPM limits and monthly dollar budgets with alerts.
- Example: a 6K-input, 1K-max-output request reserves 7K tokens; a 500K TPM team can run about 71 per minute.

**What the interviewer looks for:** Reserve-then-reconcile, Redis atomicity, multiple limit levels.
**Likely follow-up:** "What if Redis is down?" Fall back to local in-memory limiters per gateway replica with conservative limits.

</details>

**Q8. Explain exponential backoff with jitter and the risk of retry amplification.** `Intermediate`

<details><summary>Answer</summary>

- Backoff: wait longer after each failure; full jitter: `sleep = random(0, min(cap, base x 2^attempt))`.
- Jitter spreads retries so clients do not stampede the provider in sync.
- Retry only retryable errors (429, 5xx, timeouts), respect `Retry-After`, cap attempts and total deadline.
- Amplification: retries at client, service and gateway multiply (3 x 3 x 3 = 27 calls per user request), turning a brief incident into an overload.
- Fix: retry in one layer (usually the gateway); other layers use timeouts and circuit breakers with at most one retry.

**What the interviewer looks for:** Correct formula, retryable vs non-retryable errors, and multi-layer awareness.
**Likely follow-up:** "Retry during streaming?" Only before the first token reaches the user.

</details>

**Q9. How do fallbacks and circuit breakers work together for LLM providers? What are the pitfalls?** `Intermediate`

<details><summary>Answer</summary>

- Circuit breaker tracks failure/slow-call rate per deployment; when open, calls fail fast instead of waiting for timeouts.
- Fallback chain routes failed or fast-failed calls: same model other region -> other provider -> smaller model -> cached or canned answer.
- Pitfalls: the fallback model may format output differently or call tools differently; prompts may need variants; quality changes; data residency or contractual limits may forbid some fallbacks; fallback quotas may be too small to absorb full traffic.
- Mitigate: eval fallback paths, residency-aware fallback rules, capacity planning for failover, alerts on fallback rate.

**What the interviewer looks for:** Understanding that fallback is not free and needs testing.
**Likely follow-up:** "How do you test it?" Game days and chaos tests that block the primary in staging, plus `mock` fallback flags in CI.

</details>

**Q10. How would you implement model routing and cascades to cut cost? Show the math.** `Intermediate`

<details><summary>Answer</summary>

- Routing: pick a model per request using feature, rules (length, tier) or a difficulty classifier.
- Cascade: run a small model first, verify (schema, confidence, verifier), escalate to the large model on failure.
- Cascade cost = small + escalation_rate x large. With small $0.0004, large $0.006 (illustrative), 20% escalation: $0.0016 vs $0.006 (73% cheaper).
- Watch latency for escalated requests (two calls) and quality per route.
- Log routing decisions on traces; re-evaluate as traffic changes.

**What the interviewer looks for:** Quantitative trade-off and need for reliable checks.
**Likely follow-up:** "When not to cascade?" Open-ended chat without good verifiers, or strict latency SLOs where two calls are too slow.

</details>

**Q11. How do you manage prompts in production?** `Intermediate`

<details><summary>Answer</summary>

- Treat prompt + model + parameters + schema as one versioned config.
- Store in Git (config as code with PR review) or a prompt registry with immutable versions and environment labels.
- Load by name and label at runtime; rollback by moving the label.
- Every change runs the eval suite; record prompt version on every trace.
- Access control: who may promote to production; non-engineers edit via registry UI with gates.

**What the interviewer looks for:** Versioning, eval gating, traceability and fast rollback.
**Likely follow-up:** "Git or registry?" Git for engineering-owned prompts tightly coupled to code; registry when domain experts iterate often, as long as it has versions and audit.

</details>

**Q12. What does a CI/CD pipeline for an LLM app look like?** `Intermediate`

<details><summary>Answer</summary>

- Triggers: code, prompt, model version, retrieval config, guardrail changes.
- Stages: unit tests with mocked LLM -> contract tests on structured output -> offline eval suite vs baseline with thresholds -> staging and load test -> canary or shadow -> full rollout.
- Gates: block on regressions beyond tolerance or critical case failures.
- Online: quality sampling, feedback, latency, cost; automated rollback triggers.
- Rollback via feature flags or prompt labels in seconds.

**What the interviewer looks for:** Eval gates as first-class CI steps and progressive delivery.
**Likely follow-up:** "Evals are slow and costly, what do you do?" Smoke subset per PR, full suite nightly/pre-release, cache eval results for unchanged cases.

</details>

**Q13. How do you make LLM-backed operations idempotent?** `Intermediate`

<details><summary>Answer</summary>

- Accept an `Idempotency-Key` and store the result; retries return the stored result instead of a new, different generation.
- Persist generated output before acting on it.
- Separate generation from side effects; side effects (refunds, emails, tickets) use their own idempotency keys.
- Make agent write tools idempotent or guarded (check-before-act, unique constraints).
- In Kafka consumers, dedupe by event ID.
- Temperature 0 or seeds reduce variation but do not guarantee identical results.

**What the interviewer looks for:** Recognizing non-determinism as the new twist on a familiar pattern.
**Likely follow-up:** "What about streaming responses?" Store the final assembled answer keyed by the idempotency key; replay it on retry.

</details>

**Q14. How do you track and control LLM cost across teams?** `Intermediate`

<details><summary>Answer</summary>

- Tag every call (team, feature, env, tenant) via gateway virtual keys or headers.
- Compute cost from usage (input, cached input, output, reasoning tokens) and a maintained price table; stream cost events to a warehouse.
- Budgets with alerts; hard limits or downgrades at 100%.
- Guards: `max_tokens`, input size limits, agent step and token budgets.
- Report cost per successful task and top consumers monthly; reconcile with invoices.

**What the interviewer looks for:** FinOps discipline and unit economics.
**Likely follow-up:** "Why cost per successful task?" Because cheap calls that fail cause retries, escalations and human work that cost more.

</details>

### Advanced

**Q15. What can go wrong with semantic caching and how do you make it safe?** `Advanced`

<details><summary>Answer</summary>

- Wrong hits: similar wording, different meaning (one word flips intent); answers go stale; cross-tenant or cross-permission leakage; personalized answers served to others.
- Safety measures: tune threshold on labeled pairs for hit precision; scope keys by tenant, permissions, language, prompt version and data version; TTLs; restrict to non-personalized, low-stakes use cases; exclude queries with entities like order IDs or dates.
- Monitoring: log hits with similarity scores, sample for human review, "regenerate" feedback, wrong-hit rate metric.
- Illustrative trade-off: threshold 0.90 gives 35% hits with 4% wrong; 0.97 gives 12% hits with 0.3% wrong.

**What the interviewer looks for:** Precision-first thinking and scoping.
**Likely follow-up:** "Alternatives with less risk?" Provider prompt caching and exact caching of normalized queries, or caching retrieval results instead of final answers.

</details>

**Q16. Streaming works locally but breaks in production. What layers do you check?** `Advanced`

<details><summary>Answer</summary>

- Symptoms: whole answer arrives at once (buffering) or streams cut off after N seconds (idle timeouts).
- Layers: CDN, WAF, load balancer, ingress controller, API gateway, service mesh sidecar, app framework, compression filters.
- Fixes: disable proxy buffering for SSE routes (for example Nginx `proxy_buffering off` or `X-Accel-Buffering: no`), avoid gzip on event streams if it buffers, raise idle timeouts, send heartbeat comments every 15-30 s, use a reactive stack or async servlets.
- Also: cancel upstream on client disconnect; ensure the gateway passes chunks through without aggregation.
- Verify with a synthetic TTFT probe through the public endpoint.

**What the interviewer looks for:** Systematic hop-by-hop debugging with concrete settings.
**Likely follow-up:** "Why does reasoning-model traffic hit idle timeouts more?" Long silent periods before the first visible token; heartbeats solve it.

</details>

**Q17. How do you define SLOs for an AI feature, including quality?** `Advanced`

<details><summary>Answer</summary>

- Availability: share of requests with a non-error response (fallback answers count if acceptable).
- Latency: p95 TTFT and p95 E2E per feature.
- Quality: measurable proxies such as online judge faithfulness on sampled traffic, schema validity rate, thumbs-down rate, task success or escalation rate.
- Error budgets: breach of quality budget freezes prompt/model changes, like any SLO.
- Composite availability depends on providers; fallbacks raise it but add quality variance.

**What the interviewer looks for:** Quality as an SLO dimension with concrete measurement.
**Likely follow-up:** "How do you measure quality online cheaply?" Sample 1-5% of traffic for LLM-judge scoring and combine with user feedback signals.

</details>

**Q18. Design multi-region LLM access for an EU company with strict data residency.** `Advanced`

<details><summary>Answer</summary>

- Use cloud-hosted model services in EU regions (or EU data-zone options) with private endpoints; verify what each guarantees for processing, storage and logging.
- Primary and secondary EU regions; gateway routes by health and residency tags.
- Residency-aware fallback rules: confidential data never leaves approved regions; degrade to a self-hosted EU model or a non-LLM path instead.
- Keep vector DB, logs, traces and caches in the EU too.
- Plan provisioned capacity per region for DR; check model availability per region.

**What the interviewer looks for:** Residency constraints shaping fallback design, not just "deploy in EU".
**Likely follow-up:** "What about traces with prompts?" They are personal data; same residency, access control and retention rules apply.

</details>

**Q19. You want to migrate from a large model to a cheaper one. Shadow, canary or A/B?** `Advanced`

<details><summary>Answer</summary>

- Start offline: run the eval suite on both; proceed only if quality is within tolerance.
- Shadow: send a sample of live traffic to the new model without showing users; compare quality (judge, diffs), latency and cost on real inputs. No user risk; extra token cost; disable side effects.
- Canary: small percentage of users with sticky assignment, monitor feedback, quality, errors; ramp gradually with rollback triggers.
- A/B: when the business needs proof on outcome metrics (resolution rate, conversion), with enough traffic for significance.
- Typical sequence: offline eval -> shadow -> canary -> full, with A/B if the business impact is uncertain.

**What the interviewer looks for:** Matching technique to risk and question being answered.
**Likely follow-up:** "What are your rollback triggers?" Predefined thresholds on quality score, thumbs-down rate, schema failures and latency.

</details>

**Q20. How do you test a system whose core component is non-deterministic?** `Advanced`

<details><summary>Answer</summary>

- Isolate determinism: unit test your code with mocked LLM responses, including malformed JSON, refusals, 429s and timeouts.
- Contract tests on structured outputs against real models when prompts or models change.
- Statistical evals: measure rates (accuracy, faithfulness, schema validity) over a dataset with thresholds, not single assertions.
- Record-and-replay fixtures for deterministic integration tests.
- Adversarial and chaos tests for security and resilience; load tests with a mock LLM for gateway capacity.

**What the interviewer looks for:** Layered strategy that keeps CI reliable while still measuring quality.
**Likely follow-up:** "How many eval cases?" Enough that score differences you care about are distinguishable from noise; often a few hundred per feature, with critical cases as hard gates.

</details>

**Q21. Your company is a Java shop. How do you build the AI stack, and where does resilience logic live?** `Advanced`

<details><summary>Answer</summary>

- Orchestration and business services in Spring Boot with Spring AI or LangChain4j; reactive (WebFlux) or virtual threads for many concurrent long calls.
- Resilience: gateway owns retries, fallbacks, quotas and caching; services keep a thin Resilience4j layer: timeouts, circuit breaker, bulkhead, at most one retry before first token.
- Edge: Spring Cloud Gateway or existing API gateway, configured for SSE.
- Python where its ecosystem wins: eval pipelines, fine-tuning, experimental agents; both talk OpenAI-compatible APIs through the same gateway.
- Observability: Micrometer + OpenTelemetry with LLM attributes.

**What the interviewer looks for:** Pragmatism, no duplicated resilience layers, leveraging existing team skills.
**Likely follow-up:** "Why not just use Python everywhere?" Existing domain services, security integrations and team skills are in Java; the model API is language-neutral.

</details>

### Scenario and system-design

**Q22. Overnight, JSON parse failures in your extraction pipeline jump from 0.5% to 7%. No code was deployed. Diagnose and fix.** `Scenario`

<details><summary>Answer</summary>

- **Hypothesis:** the provider changed the model behind an alias, or a prompt/registry change went out, or input data changed.
- **Check:** model version field in responses and traces (before vs after), prompt version changes in the registry, input distribution (new document types), gateway fallback rate (traffic on a different model?).
- **Likely finding:** floating alias moved to a new snapshot that adds a preamble before JSON.
- **Immediate fix:** pin the previous dated version via gateway alias config; or enable structured output / JSON schema mode; add retry-on-validation-failure.
- **Long-term:** pin all production models, contract tests in the upgrade pipeline, daily canary evals, alerts on schema failure rate.

**What the interviewer looks for:** Using traces and versions to locate the change, then process fixes.
**Likely follow-up:** "What if you were pinned already?" Check fallback traffic, input drift and provider incidents; run the canary eval to confirm model-side drift.

</details>

**Q23. The monthly LLM bill doubled. Finance wants answers by Friday. What do you do?** `Scenario`

<details><summary>Answer</summary>

- **Attribute:** spend by feature, team, model and day from gateway cost logs; find where and when the jump started.
- **Explain:** typical causes are a new feature launch, prompt change increasing tokens (more RAG chunks, longer history), a timestamp at the top breaking prompt caching, an agent loop, retry storms, routing change to a bigger model, or a batch job using real-time APIs.
- **Contain:** budgets and alerts, `max_tokens`, agent step limits, kill switch for runaway features.
- **Optimize:** restore cache-friendly prompt layout, route easy traffic to small models, batch APIs for offline jobs, trim context.
- **Report:** cost per successful task before/after, savings plan, guardrails added.

**What the interviewer looks for:** Data-driven attribution first, then containment and structural fixes.
**Likely follow-up:** "How do you prevent surprises?" Hourly spend anomaly alerts and per-feature budgets enforced at the gateway.

</details>

**Q24. Your primary provider had a 2-hour outage at peak and your AI features were down. Design so it does not happen again.** `Scenario`

<details><summary>Answer</summary>

- **Gaps found:** single provider, no circuit breaker (requests hung until timeout), no fallback prompts, no degradation mode.
- **Design:** gateway with circuit breakers per deployment; fallback chain to a second region and a second provider (respecting residency); provider-specific prompt variants evaluated in CI; capacity agreements on the fallback.
- **Degradation ladder:** smaller model, reduced context, cached answers, non-LLM search/FAQ, human handoff.
- **Operations:** alerts on error and fallback rates, runbook with alias-switch commands, quarterly game days.
- **SLO:** define availability including fallback responses; track fallback quality separately.

**What the interviewer looks for:** Defense in depth plus tested runbooks, not "add another provider" only.
**Likely follow-up:** "Fallback costs more and is lower quality, acceptable?" Yes for limited windows; set alerts so fallback is not silently permanent.

</details>

**Q25. Design an internal GenAI platform for 20 product teams.** `Scenario`

<details><summary>Answer</summary>

- **Requirements:** many providers and self-hosted models, per-team budgets, security and audit, fast onboarding, SLOs, cost visibility.
- **Architecture:** API gateway -> team orchestration services -> shared LLM gateway (virtual keys, token quotas, retries, fallbacks, routing, cache) -> providers via private endpoints and a self-hosted vLLM pool.
- **Shared services:** prompt registry, guardrails, vector DB service, eval service, OpenTelemetry tracing with LLM attributes, cost pipeline (Kafka -> warehouse -> dashboards).
- **Paved road:** templates for Spring Boot and FastAPI with SDK wrappers, SSE-safe ingress config, CI templates with eval gates.
- **Governance:** model allow-list by data class, pinned versions, change approval for production prompts, chargeback.
- **Scale numbers:** gateway HA across zones, overhead under ~20 ms, Redis for limits and cache, Postgres for keys and spend.

**What the interviewer looks for:** Platform thinking (paved road, governance, chargeback) plus solid components.
**Likely follow-up:** "What do you build first?" Gateway with keys/budgets and tracing; then prompt versioning and eval gates; then caching and routing.

</details>

**Q26. Users say the chatbot "thinks for 10 seconds, then dumps the whole answer". Locally it streams fine. Fix it.** `Scenario`

<details><summary>Answer</summary>

- **Hypothesis:** a proxy is buffering the SSE response, or the app aggregates the stream.
- **Check:** curl with `-N` against each hop (pod directly, service, ingress, public URL) to find where streaming stops; inspect ingress and gateway configs; check response headers and compression.
- **Likely finding:** ingress buffering on by default, or gzip on `text/event-stream`.
- **Fix:** disable buffering for the route, exclude event streams from compression, add heartbeats, raise idle timeouts; confirm the app returns a reactive stream instead of collecting tokens.
- **Prevent:** synthetic TTFT check through the public endpoint; streaming test in the release checklist.

**What the interviewer looks for:** Hop-by-hop isolation and concrete fixes.
**Likely follow-up:** "How do you handle output guardrails while streaming?" Check incrementally per sentence or small window, and stop the stream with a safe message on a violation.

</details>

**Q27. A nightly job must process 10M documents with an LLM, and last night it starved the customer chatbot of quota. Redesign it.** `Scenario`

<details><summary>Answer</summary>

- **Root cause:** batch and interactive traffic share the same deployment and quota with no isolation.
- **Redesign:** move the job to the provider's batch API (discounted, separate limits) or a separate deployment/self-hosted pool; if real-time APIs are required, run workers from a queue with a dedicated low-priority token budget.
- **Gateway:** separate virtual keys and TPM limits per traffic class; interactive gets reserved capacity; batch gets what remains.
- **Job design:** idempotent workers keyed by document ID, checkpointing, DLQ for failures, prompt caching for the shared instructions, smallest model that passes evals.
- **Math (illustrative):** 10M docs x 1,500 tokens = 15B tokens; at 2M TPM that is 7,500 minutes (5+ days) on real-time APIs, so a batch API or self-hosted throughput is required anyway.

**What the interviewer looks for:** Workload isolation, priority, and capacity math.
**Likely follow-up:** "How do you monitor progress?" Job metrics: processed/failed counts, tokens and cost so far, ETA from current throughput, alerts on DLQ growth.

</details>

## Cheat sheet

- Reference path: client -> API gateway -> orchestration service -> LLM gateway -> providers / self-hosted, with vector DB, cache, prompt registry, guardrails, evals, observability around it.
- LLM gateway = unified API + virtual keys + token quotas + retries + fallbacks + circuit breakers + load balancing + cost tracking + logs.
- Rate limit by tokens: reserve `input + max_tokens`, reconcile with actual usage.
- Backoff with full jitter: `random(0, min(cap, base x 2^attempt))`; honor `Retry-After`; retry in one layer only.
- Never retry a stream after the first token reached the user.
- Circuit breaker: CLOSED -> OPEN (fail fast) -> HALF-OPEN (probe).
- Fallback models need their own prompt variants and evals; respect data residency.
- Cascade cost = small + escalation_rate x large.
- Exact cache: safe, low hit rate on free text. Semantic cache: higher hit rate, wrong-hit risk; scope and tune.
- Prompt caching: static prefix first, dynamic content last; watch cached-token ratio.
- Long jobs: 202 + queue + workers + webhooks; offline jobs: batch APIs at a discount.
- SSE through proxies: disable buffering, heartbeats, raise idle timeouts, cancel upstream on disconnect.
- LLM output is non-deterministic: persist it, then act; idempotency keys on side effects.
- Pin model versions; daily canary eval for silent drift.
- CI/CD: mocked unit tests -> contract tests -> eval gate -> staging -> shadow/canary -> rollback by flag or label.
- SLOs: availability, p95 TTFT/E2E, and quality (faithfulness, schema validity, feedback).
- Measure cost per successful task, not cost per call.
- Java stack: Spring AI / LangChain4j + Resilience4j + Spring Cloud Gateway + Micrometer/OTel; Python: FastAPI + LangChain/LlamaIndex.
- Every AI feature needs a kill switch and a documented degraded mode.

## Further reading

- LiteLLM documentation (proxy, fallbacks, budgets, caching): https://docs.litellm.ai
- Spring AI reference documentation: https://docs.spring.io/spring-ai/reference/
- LangChain4j documentation: https://docs.langchain4j.dev
- Resilience4j documentation: https://resilience4j.readme.io
- AWS Architecture Blog: "Exponential Backoff And Jitter": https://aws.amazon.com/blogs/architecture/exponential-backoff-and-jitter/
- Google SRE Book, chapter "Service Level Objectives": https://sre.google/sre-book/service-level-objectives/

Next: [Module 16: AI system design interviews](16-ai-system-design-interviews.md)
