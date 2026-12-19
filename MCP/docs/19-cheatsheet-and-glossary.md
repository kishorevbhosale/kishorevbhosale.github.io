# Module 19: Cheat sheet and glossary

> **Why this matters for you:** The night before an interview you do not need new material; you need fast recall of the right facts, formulas and decisions. This module puts the whole course on a few pages, plus an A-Z glossary you can scan in minutes.
> **Time:** 1-2 hours to read; 20 minutes to revise the night before | **Prerequisites:** [Module 01](01-ai-ml-foundations.md) to [Module 18](18-interview-question-bank-and-mock-rounds.md)

## Learning goals

- After this module you can recall the key ideas of every stage of the course in one page each.
- After this module you can do the common back-of-the-envelope calculations (tokens, memory, cost, storage, reliability) from memory.
- After this module you can walk through five standard decisions using simple decision trees.
- After this module you can compare the most-asked pairs of technologies in one sentence each.
- After this module you can define more than 150 AI terms in one sentence.

## The big picture

```mermaid
flowchart LR
    A["Foundations: ML, neural nets, transformers"] --> B["LLMs: training, sampling, prompting"]
    B --> C["Knowledge: embeddings, RAG, fine-tuning"]
    C --> D["Agents: tools, patterns, MCP"]
    D --> E["Production: serving, evals, security, LLMOps"]
    E --> F["Leadership: design, strategy, interviews"]
```

- Foundations explain why models learn at all.
- LLMs are transformers trained on next-token prediction, then aligned.
- Knowledge techniques give models your data (RAG) or your behaviour (fine-tuning).
- Agents put the model in a loop with tools; MCP standardises the tool connections.
- Production is ordinary distributed systems engineering plus evals and new security risks.
- Leadership is choosing what to build, measuring it, and managing risk and cost.

---

## 1. Night-before summary per stage

### 1.1 Stage 1: Foundations ([01](01-ai-ml-foundations.md), [02](02-neural-networks-and-deep-learning.md), [03](03-nlp-embeddings-and-transformers.md))

- AI is the goal, ML learns from data, deep learning uses many-layer neural networks.
- Supervised (labels), unsupervised (structure), reinforcement (rewards), self-supervised (labels from the data itself, like next token).
- Train, validation, test: fit, tune, final honest check. Never tune on test.
- Overfitting: great on train, poor on new data. Fix: more data, regularization, early stopping, simpler model.
- Bias-variance: too simple underfits, too flexible overfits.
- Imbalanced data: use precision, recall, F1, PR-AUC, not accuracy.
- Neuron: `f(w . x + b)`. Non-linearity lets stacks learn complex functions.
- Training loop: forward pass, loss, backpropagation (chain rule), gradient descent update.
- Learning rate too high diverges, too low crawls.
- Residual connections and normalization make deep networks trainable.
- Tokens are sub-word pieces; about 4 English characters per token.
- Embeddings place similar meanings close together.
- Attention: `softmax(Q K^T / sqrt(d_k)) V`; each token mixes information from relevant tokens.
- Transformers parallelise training and capture long-range links; cost grows with the square of sequence length.
- Encoder-only for understanding and embeddings, decoder-only for generation, encoder-decoder for sequence-to-sequence.

### 1.2 Stage 2: LLMs ([04](04-large-language-models.md), [05](05-prompt-and-context-engineering.md))

- Pipeline: pretraining (next token on huge text), SFT (instructions), preference tuning (RLHF or DPO).
- The model outputs logits; softmax gives probabilities; sampling picks the next token.
- Temperature sharpens or flattens; top-k and top-p cut the tail. Temperature 0 is not guaranteed deterministic.
- Context window = input plus output tokens; max output is usually smaller.
- Hallucination: fluent text without grounding. Reduce with RAG, citations, "I don't know", verification.
- Reasoning models spend extra tokens thinking; better on hard tasks, slower and costlier.
- Mixture of experts: only some expert sub-networks run per token, so compute per token is lower than total parameters suggest.
- Prompt basics: clear role, task, constraints, examples (few-shot), output format.
- Structured output: schema mode if available, validate, retry with error.
- Context engineering: choose and order what goes in the window within a token budget.
- Lost in the middle: put key facts at the start or end.
- Stable prefix first to benefit from prompt caching.
- Prompts are code: version, review, evaluate in CI.

### 1.3 Stage 3: Knowledge ([06](06-embeddings-and-vector-databases.md), [07](07-rag-retrieval-augmented-generation.md), [08](08-fine-tuning-and-model-adaptation.md))

- Embedding model choice: test on your own retrieval eval; consider language, max input, dimension, cost, hosting.
- Same model for queries and documents; never mix models in one index.
- Cosine = dot product for normalised vectors.
- ANN: HNSW (graph, fast, memory hungry), IVF (clusters, `nprobe`), PQ (compression).
- pgvector or a search engine is often enough before a dedicated vector DB.
- RAG offline: load, parse, chunk, enrich, embed, index. Online: rewrite, retrieve, rerank, prompt, generate, cite.
- Hybrid search (BM25 plus dense) with RRF fusion; rerank top candidates with a cross-encoder.
- Chunk by structure with small overlap; tune size on recall@k.
- Permissions as pre-filters in retrieval, never in the prompt.
- Debug RAG: retrieval (recall@k) vs generation (faithfulness).
- Fine-tuning is for behaviour, format, style and cost; RAG is for knowledge.
- LoRA trains small low-rank adapters; QLoRA does it on a 4-bit base.
- Distillation: small student copies big teacher on your task.
- Always compare a fine-tuned model with the base model plus a good prompt.

### 1.4 Stage 4: Agents and MCP ([09](09-ai-agents-fundamentals.md), [10](10-agentic-patterns-and-multi-agent-systems.md), [11](11-model-context-protocol-mcp.md))

- Agent = LLM in a loop choosing tools until done or a limit hits.
- Function calling: model emits a structured request; your code executes it.
- ReAct: reason, act, observe, repeat. Plan-and-execute: plan first.
- Memory layers: working (context), session (log and summaries), long-term (retrieved store).
- Reliability compounds: `p^n`. Keep steps few and add guards.
- Guards: step, token, time and cost limits; loop detection; human approval for risky actions.
- Prefer workflows (chaining, routing, parallelisation) when the path is known.
- Orchestrator-worker and evaluator-optimizer are the main dynamic patterns.
- Multi-agent only when sub-tasks are separable and evals prove the gain.
- Tool design is API design for a model: clear names, descriptions, actionable errors, small outputs.
- MCP: open protocol; host runs clients; each client talks to one server; JSON-RPC 2.0.
- MCP servers expose tools, resources and prompts; transports are stdio (local) and Streamable HTTP (remote).
- MCP remote auth is OAuth-based; avoid token passthrough; allow-list and pin servers.
- A2A is for agent-to-agent communication; MCP is for agent-to-tool. Check current specs.

### 1.5 Stage 5: Production ([12](12-llm-inference-serving-and-optimization.md), [13](13-evaluation-and-observability.md), [14](14-ai-security-guardrails-and-responsible-ai.md), [15](15-llmops-and-production-architecture.md))

- Prefill (compute-bound, sets TTFT) vs decode (memory-bound, sets TPOT).
- KV cache saves recomputation but eats memory; GQA, paging and quantization help.
- Continuous batching and PagedAttention (vLLM) raise throughput.
- Quantization cuts memory; evaluate quality on your tasks.
- Speculative decoding: draft proposes, big model verifies.
- Evals: golden set, regression set, LLM judge calibrated with humans, code checks first.
- RAG metrics: recall@k, MRR, nDCG, faithfulness, answer relevance.
- Agent metrics: task success, trajectory quality, steps, cost, safety; repeat runs.
- Trace every step with prompt version, model, tokens, latency, cost, retrieved IDs, tool calls.
- Prompt injection direct and indirect; prompting is not a security boundary.
- Lethal trifecta: private data plus untrusted content plus external communication.
- Least privilege, approvals, policy checks on tool calls, PII masking, audit logs.
- Gateway: auth, routing, token rate limits, retries, fallbacks, caching, cost attribution.
- Caches: exact first, semantic second; scope by tenant, permissions, prompt and model version.
- Releases: CI evals, canary, feature flags, pinned model versions, rollback.

### 1.6 Stage 6: Leadership and interviews ([16](16-ai-system-design-interviews.md), [17](17-tech-lead-playbook-for-ai.md), [18](18-interview-question-bank-and-mock-rounds.md))

- System design: requirements, metrics, high-level design, data and model choices, evals, safety, cost, scale, rollout.
- Start simple (prompt plus RAG), measure, add complexity only with evidence.
- Pick use cases by value, feasibility, data readiness and risk.
- Estimate cost early: tokens per request x requests x price.
- Build vs buy: total cost of ownership, data constraints, lock-in, team skills.
- Set launch gates with stakeholders as measurable rates, not "always right".
- Graduated autonomy for agents: read-only, suggest, approve, auto for safe cases.
- Governance: model and server allow-lists, risk tiers, audit, incident process.
- Answer shape: one line, mechanism, example, trade-off, production note.
- STAR stories: "I", numbers, what you changed afterwards.

---

## 2. Key formulas and numbers

Use these for back-of-the-envelope estimates. Always say "roughly" and verify with real configs and current price lists.

### 2.1 Tokens

- 1 token is roughly 4 characters of English, or about 0.75 words.
- 1,000 tokens is roughly 750 English words.
- Code and many non-English languages use more tokens per word.
- Count exactly with the model's own tokenizer in production.

### 2.2 Model weight memory

```text
weight_memory = parameters x bytes_per_parameter

FP32 = 4 bytes, FP16/BF16 = 2 bytes, INT8/FP8 = 1 byte, 4-bit = 0.5 byte

7B  in FP16  = 7e9  x 2   = about 14 GB
13B in FP16  = 13e9 x 2   = about 26 GB
70B in FP16  = 70e9 x 2   = about 140 GB
70B in 4-bit = 70e9 x 0.5 = about 35 GB
```

- Add KV cache, activations and runtime overhead on top.
- Full fine-tuning needs much more memory than inference (gradients and optimizer states).

### 2.3 KV cache memory

```text
kv_cache_bytes = 2 x num_layers x num_kv_heads x head_dim x seq_len x batch_size x bytes_per_value
```

- The 2 is for keys and values.
- `num_kv_heads` is smaller than the number of query heads with GQA or MQA, which shrinks the cache.
- Read the real values from the model config; KV cache can rival weight memory at high concurrency and long contexts.

### 2.4 Cost

```text
cost_per_request = input_tokens x input_price + output_tokens x output_price
monthly_cost     = cost_per_request x requests_per_day x 30
agent_cost       = sum over steps (input_tokens_step x input_price + output_tokens_step x output_price)
```

- Output tokens are usually priced higher than input tokens.
- Agents resend growing context each step, so input tokens grow quickly.
- Prices change often: check the current provider pricing page.

### 2.5 Retrieval metrics

```text
recall@k    = relevant items in top k / total relevant items
precision@k = relevant items in top k / k
hit_rate@k  = share of queries with at least one relevant item in top k
MRR         = mean over queries of (1 / rank of first relevant item)
RRF score   = sum over lists of 1 / (k + rank), k often 60
```

### 2.6 Classification metrics

```text
precision = TP / (TP + FP)
recall    = TP / (TP + FN)
F1        = 2 x precision x recall / (precision + recall)
accuracy  = (TP + TN) / (TP + TN + FP + FN)
```

### 2.7 Attention and softmax

```text
Attention(Q, K, V) = softmax(Q K^T / sqrt(d_k)) V
softmax(x_i)       = e^x_i / sum_j e^x_j
softmax with temperature T: e^(x_i / T) / sum_j e^(x_j / T)
cosine(a, b)       = (a . b) / (|a| x |b|)
```

- Attention compute and memory for the score matrix grow with `seq_len^2`.

### 2.8 Reliability compounding

```text
P(all n steps succeed) = p^n

0.99^10 = about 0.90
0.95^10 = about 0.60
0.90^10 = about 0.35
```

- Fewer steps, better steps, and verification beat longer agent chains.

### 2.9 Vector storage

```text
raw_vector_storage = N_vectors x dimensions x bytes_per_value

1M  x 768  x 4 bytes (float32) = about 3.1 GB
10M x 768  x 4 bytes           = about 30.7 GB
10M x 1536 x 4 bytes           = about 61 GB
```

- Index structures (for example HNSW links) and metadata add overhead.
- Quantization (int8, PQ, binary) cuts storage at some recall cost.

### 2.10 Latency

```text
total_latency is roughly TTFT + output_tokens x TPOT
TTFT is roughly queue_time + preprocessing (retrieval, guardrails) + prefill_time
```

- Streaming improves perceived latency, not total time.

---

## 3. Decision trees

### 3.1 Prompt vs RAG vs fine-tune

```mermaid
flowchart TD
    A["What is missing?"] --> B{"Good prompt plus examples works?"}
    B -- Yes --> P["Ship prompt engineering"]
    B -- No --> C{"Missing knowledge or behaviour?"}
    C -- Knowledge --> D{"Data changes often, large, or needs ACL and citations?"}
    D -- Yes --> R["RAG"]
    D -- "No, small and stable" --> LC["Long context or RAG"]
    C -- Behaviour --> E{"Format, style, narrow task, or cost at scale?"}
    E -- Yes --> F["Fine-tune (LoRA) with eval set"]
    E -- No --> G["Improve prompt, tools or model choice"]
    R --> H["Often combine: RAG plus fine-tuned small model"]
    F --> H
```

### 3.2 Workflow vs agent

```mermaid
flowchart TD
    A["Task"] --> B{"Steps known in advance?"}
    B -- Yes --> W["Workflow: chaining, routing, parallel"]
    B -- No --> C{"Value justifies extra cost and risk?"}
    C -- No --> S["Simplify scope or keep human-driven"]
    C -- Yes --> D{"Actions risky or irreversible?"}
    D -- Yes --> HA["Agent with read-only tools plus human approval"]
    D -- No --> AG["Agent with step, cost and loop limits"]
    AG --> E{"Separable sub-tasks with proven gain?"}
    E -- Yes --> M["Consider multi-agent"]
    E -- No --> SA["Stay single agent"]
```

### 3.3 API vs self-host

```mermaid
flowchart TD
    A["Need an LLM"] --> B{"Data must stay in your environment?"}
    B -- Yes --> C{"Provider offers private or regional deployment that satisfies policy?"}
    C -- No --> SH["Self-host open-weight model"]
    C -- Yes --> D
    B -- No --> D{"High, steady volume with good GPU utilisation?"}
    D -- No --> API["Use API"]
    D -- Yes --> E{"Open model meets quality bar on your evals?"}
    E -- No --> API
    E -- Yes --> F{"Team can run GPUs and on-call?"}
    F -- No --> MAN["Managed hosting of open models or API"]
    F -- Yes --> SH
```

### 3.4 Which vector store

```mermaid
flowchart TD
    A["Need vector search"] --> B{"Already run Postgres and scale is moderate?"}
    B -- Yes --> PG["pgvector"]
    B -- No --> C{"Already run Elasticsearch or OpenSearch and need keyword plus vector?"}
    C -- Yes --> ES["Search engine with vector support"]
    C -- No --> D{"Very large scale, high QPS, or advanced vector features?"}
    D -- Yes --> VDB["Dedicated vector DB (managed or self-hosted)"]
    D -- No --> E{"Prototype or in-process only?"}
    E -- Yes --> LIB["Library index such as FAISS"]
    E -- No --> PG
```

### 3.5 Which eval metric

```mermaid
flowchart TD
    A["What are you evaluating?"] --> B{"Type"}
    B -- Retrieval --> R["recall@k, MRR, nDCG"]
    B -- "RAG answer" --> G["Faithfulness, answer relevance, correctness vs reference"]
    B -- Classification --> C["Precision, recall, F1, confusion matrix"]
    B -- "Structured extraction" --> X["Schema validity, field-level exact match"]
    B -- "Open-ended text" --> J["Rubric LLM judge calibrated with humans, pairwise preference"]
    B -- Agent --> AG["Task success, trajectory checks, steps, cost, safety, repeated runs"]
    B -- "System health" --> S["TTFT, TPOT, p95 latency, error rate, cost per request"]
```

---

## 4. Comparison tables

### 4.1 Encoder vs decoder models

| Aspect | Encoder-only | Decoder-only |
|--------|--------------|--------------|
| Attention | Bidirectional | Causal (left to right) |
| Typical use | Classification, embeddings, reranking | Text generation, chat, agents |
| Example family | BERT-style | GPT-style |
| Output | Representations of the input | Next-token predictions |

- Encoder-decoder (T5-style) combines both for input-to-output tasks such as translation and summarisation.

### 4.2 HNSW vs IVF

| Aspect | HNSW | IVF |
|--------|------|-----|
| Structure | Layered proximity graph | Clusters around centroids |
| Query speed and recall | Very good at high recall | Good; depends on `nprobe` |
| Memory | Higher (graph links) | Lower, especially with PQ |
| Build | Incremental inserts work well | Needs training of centroids |
| Main knobs | `M`, `ef_construction`, `ef_search` | `nlist`, `nprobe` |

### 4.3 LoRA vs full fine-tuning

| Aspect | LoRA / PEFT | Full fine-tuning |
|--------|-------------|------------------|
| Trainable parameters | Small fraction | All |
| GPU memory | Much lower | High (weights, gradients, optimizer) |
| Artifact | Small adapter | Full model copy |
| Forgetting risk | Lower | Higher |
| Best for | Most task and style adaptation | Large domain shifts with lots of data and budget |

### 4.4 MCP vs A2A vs function calling

| Aspect | Function calling | MCP | A2A |
|--------|------------------|-----|-----|
| What it is | Model capability | Protocol, client-server | Protocol, agent-to-agent |
| Connects | Model to your app's tools | AI hosts to tool and data servers | Agents to other agents |
| Discovery | Tools sent per request | `tools/list`, resources, prompts | Agent card describing skills |
| Where code runs | Your app | MCP server | Remote agent |
| Use when | Few tools, one app | Reusable integrations across hosts | Cross-team or cross-vendor agent collaboration |

- MCP hosts still use function calling under the hood to let the model pick MCP tools.

### 4.5 vLLM vs TGI vs Ollama

| Aspect | vLLM | TGI | Ollama |
|--------|------|-----|--------|
| Focus | High-throughput serving | Production serving from Hugging Face | Easy local running |
| Key features | PagedAttention, continuous batching, OpenAI-compatible API | Continuous batching, HF ecosystem integration | Simple CLI, model packaging, local API |
| Typical use | GPU clusters, self-hosted APIs | Self-hosted serving in HF-centric stacks | Laptops, prototyping, dev |
| Scale | Multi-GPU, tensor parallelism | Multi-GPU | Single machine |

- Project status and features change; check current docs before choosing.

### 4.6 Bi-encoder vs cross-encoder

| Aspect | Bi-encoder (embedding model) | Cross-encoder (reranker) |
|--------|------------------------------|--------------------------|
| Input | Query and doc encoded separately | Query and doc together |
| Precompute docs | Yes | No |
| Speed | Fast over millions | Slow, top candidates only |
| Accuracy | Good | Higher |

---

## 5. A-Z glossary

Each term in one simple sentence, with the module that teaches it.

### A

- **A2A (Agent2Agent):** a protocol for agents to discover each other and collaborate on tasks as peers. [Module 11](11-model-context-protocol-mcp.md)
- **Accuracy:** the share of all predictions that are correct. [Module 01](01-ai-ml-foundations.md)
- **Activation function:** a non-linear function (like ReLU or GELU) applied to a neuron's output. [Module 02](02-neural-networks-and-deep-learning.md)
- **Adapter:** a small set of trainable weights added to a frozen model to adapt it to a task. [Module 08](08-fine-tuning-and-model-adaptation.md)
- **Agent:** an LLM running in a loop that chooses actions with tools until a goal is reached. [Module 09](09-ai-agents-fundamentals.md)
- **Agent card:** an A2A description document that tells other agents what an agent can do and how to reach it. [Module 11](11-model-context-protocol-mcp.md)
- **Agentic RAG:** RAG where an agent decides when, what and how many times to retrieve. [Module 07](07-rag-retrieval-augmented-generation.md)
- **Alignment:** training a model to behave in helpful, honest and safe ways that match human intent. [Module 04](04-large-language-models.md)
- **ANN (approximate nearest neighbour):** fast vector search that finds probably-closest vectors instead of checking all of them. [Module 06](06-embeddings-and-vector-databases.md)
- **Attention:** a mechanism where each token weighs and mixes information from other tokens. [Module 03](03-nlp-embeddings-and-transformers.md)
- **AUC (ROC-AUC):** a metric for how well a classifier ranks positives above negatives across thresholds. [Module 01](01-ai-ml-foundations.md)
- **Autoregressive:** generating one token at a time, each conditioned on the tokens before it. [Module 04](04-large-language-models.md)

### B

- **Backpropagation:** the algorithm that computes gradients for all weights using the chain rule from output back to input. [Module 02](02-neural-networks-and-deep-learning.md)
- **Batch size:** how many examples (training) or requests (inference) are processed together. [Module 02](02-neural-networks-and-deep-learning.md)
- **Beam search:** a decoding method that keeps several best partial sequences at each step. [Module 04](04-large-language-models.md)
- **BERT:** a well-known encoder-only transformer used for understanding tasks and embeddings. [Module 03](03-nlp-embeddings-and-transformers.md)
- **Bias (model error):** error from a model too simple to capture the real pattern. [Module 01](01-ai-ml-foundations.md)
- **Bias (fairness):** systematic unfair outcomes for some groups of people. [Module 14](14-ai-security-guardrails-and-responsible-ai.md)
- **Bi-encoder:** a model that embeds query and document separately so documents can be indexed in advance. [Module 06](06-embeddings-and-vector-databases.md)
- **BM25:** a classic keyword ranking function based on term frequency and rarity. [Module 07](07-rag-retrieval-augmented-generation.md)
- **BPE (byte-pair encoding):** a sub-word tokenization method that merges frequent character pairs into tokens. [Module 03](03-nlp-embeddings-and-transformers.md)

### C

- **Canary release:** sending a small share of traffic to a new version to check it before full rollout. [Module 15](15-llmops-and-production-architecture.md)
- **Catastrophic forgetting:** a model losing general skills after being fine-tuned on a narrow task. [Module 08](08-fine-tuning-and-model-adaptation.md)
- **Causal mask:** a mask that stops a decoder token from attending to future tokens. [Module 03](03-nlp-embeddings-and-transformers.md)
- **Chain-of-thought:** prompting or training a model to reason step by step before answering. [Module 05](05-prompt-and-context-engineering.md)
- **Chunking:** splitting documents into smaller pieces for embedding and retrieval. [Module 07](07-rag-retrieval-augmented-generation.md)
- **Circuit breaker:** a pattern that stops calling a failing dependency for a while so the system can recover. [Module 15](15-llmops-and-production-architecture.md)
- **Classification:** predicting which category an input belongs to. [Module 01](01-ai-ml-foundations.md)
- **Clustering:** grouping similar items without labels. [Module 01](01-ai-ml-foundations.md)
- **CNN (convolutional neural network):** a network using sliding filters, mainly for images. [Module 02](02-neural-networks-and-deep-learning.md)
- **Confusion matrix:** a table of true vs predicted classes showing TP, FP, TN and FN. [Module 01](01-ai-ml-foundations.md)
- **Constrained decoding:** forcing generation to follow a grammar or JSON schema token by token. [Module 05](05-prompt-and-context-engineering.md)
- **Context engineering:** deciding what goes into the context window, in what order, within a token budget. [Module 05](05-prompt-and-context-engineering.md)
- **Context window:** the maximum number of tokens a model can process in one request, input plus output. [Module 04](04-large-language-models.md)
- **Continuous batching:** adding and removing requests from a running batch at every decode step. [Module 12](12-llm-inference-serving-and-optimization.md)
- **Cosine similarity:** similarity of two vectors measured by the angle between them. [Module 06](06-embeddings-and-vector-databases.md)
- **Cross-encoder:** a model that reads query and document together and outputs a relevance score, used for reranking. [Module 07](07-rag-retrieval-augmented-generation.md)
- **Cross-entropy loss:** the standard loss for classification and next-token prediction, penalising low probability on the correct answer. [Module 02](02-neural-networks-and-deep-learning.md)
- **Cross-validation:** training and testing on several different splits to get a more reliable estimate. [Module 01](01-ai-ml-foundations.md)

### D

- **Data leakage:** information unavailable at prediction time sneaking into training and inflating results. [Module 01](01-ai-ml-foundations.md)
- **Decode phase:** the inference phase that generates output tokens one at a time. [Module 12](12-llm-inference-serving-and-optimization.md)
- **Decoder-only model:** a transformer that generates text left to right, like GPT-style LLMs. [Module 03](03-nlp-embeddings-and-transformers.md)
- **Deep learning:** machine learning with neural networks that have many layers. [Module 01](01-ai-ml-foundations.md)
- **Dense retrieval:** search using embedding vectors that capture meaning. [Module 06](06-embeddings-and-vector-databases.md)
- **Distillation:** training a small student model to imitate a larger teacher model. [Module 08](08-fine-tuning-and-model-adaptation.md)
- **DPO (direct preference optimization):** preference tuning directly on chosen vs rejected answer pairs without a reward model. [Module 04](04-large-language-models.md)
- **Drift:** quality changes over time because inputs, data or the model change. [Module 15](15-llmops-and-production-architecture.md)
- **Dropout:** randomly turning off neurons during training to reduce overfitting. [Module 02](02-neural-networks-and-deep-learning.md)

### E

- **Early stopping:** stopping training when validation performance stops improving. [Module 02](02-neural-networks-and-deep-learning.md)
- **Elicitation (MCP):** a feature that lets an MCP server ask the user for extra input through the client. [Module 11](11-model-context-protocol-mcp.md)
- **Embedding:** a vector of numbers that represents the meaning of text or other data. [Module 06](06-embeddings-and-vector-databases.md)
- **Encoder-only model:** a transformer that reads the whole input in both directions, like BERT. [Module 03](03-nlp-embeddings-and-transformers.md)
- **Epoch:** one full pass over the training data. [Module 02](02-neural-networks-and-deep-learning.md)
- **Eval (evaluation):** a repeatable test that measures model or system quality. [Module 13](13-evaluation-and-observability.md)
- **Evaluator-optimizer:** a pattern where one LLM generates and another critiques until the output passes. [Module 10](10-agentic-patterns-and-multi-agent-systems.md)
- **Excessive agency:** giving an AI more tools, permissions or autonomy than its task needs. [Module 14](14-ai-security-guardrails-and-responsible-ai.md)

### F

- **F1 score:** the harmonic mean of precision and recall. [Module 01](01-ai-ml-foundations.md)
- **Faithfulness (groundedness):** whether every claim in an answer is supported by the provided context. [Module 13](13-evaluation-and-observability.md)
- **Feature:** an input variable a model uses to make predictions. [Module 01](01-ai-ml-foundations.md)
- **Feed-forward network (FFN):** the per-token fully connected layers inside each transformer block. [Module 03](03-nlp-embeddings-and-transformers.md)
- **Few-shot prompting:** including a few worked examples in the prompt. [Module 05](05-prompt-and-context-engineering.md)
- **Fine-tuning:** further training a pretrained model on task-specific data. [Module 08](08-fine-tuning-and-model-adaptation.md)
- **FlashAttention:** an attention implementation that reduces memory traffic by computing in tiles. [Module 12](12-llm-inference-serving-and-optimization.md)
- **Foundation model:** a large model pretrained on broad data that can be adapted to many tasks. [Module 04](04-large-language-models.md)
- **Function calling (tool calling):** a model emitting a structured request for your code to run a tool. [Module 09](09-ai-agents-fundamentals.md)

### G

- **Gateway (LLM gateway):** a central proxy for model calls handling auth, routing, limits, caching and cost. [Module 15](15-llmops-and-production-architecture.md)
- **Golden dataset:** a curated set of inputs with expected outputs used for evaluation. [Module 13](13-evaluation-and-observability.md)
- **GPU:** a processor with many parallel cores and high memory bandwidth, suited to matrix maths. [Module 02](02-neural-networks-and-deep-learning.md)
- **GQA (grouped-query attention):** attention where groups of query heads share key and value heads, shrinking the KV cache. [Module 12](12-llm-inference-serving-and-optimization.md)
- **Gradient:** the direction and size of change in loss with respect to each weight. [Module 02](02-neural-networks-and-deep-learning.md)
- **Gradient descent:** updating weights step by step against the gradient to reduce loss. [Module 02](02-neural-networks-and-deep-learning.md)
- **GraphRAG:** RAG that retrieves over a knowledge graph of entities and relations built from documents. [Module 07](07-rag-retrieval-augmented-generation.md)
- **Greedy decoding:** always picking the most likely next token. [Module 04](04-large-language-models.md)
- **Grounding:** tying model answers to provided evidence such as retrieved documents. [Module 07](07-rag-retrieval-augmented-generation.md)
- **Guardrails:** input, output and action checks around an LLM that enforce safety and policy. [Module 14](14-ai-security-guardrails-and-responsible-ai.md)

### H

- **Hallucination:** fluent model output that is false or unsupported. [Module 04](04-large-language-models.md)
- **HNSW:** a graph-based ANN index that searches through layered proximity graphs. [Module 06](06-embeddings-and-vector-databases.md)
- **Host (MCP):** the AI application that runs MCP clients and talks to the model. [Module 11](11-model-context-protocol-mcp.md)
- **Human-in-the-loop:** a human reviews or approves AI outputs or actions before they take effect. [Module 09](09-ai-agents-fundamentals.md)
- **Hybrid search:** combining keyword search and vector search results. [Module 07](07-rag-retrieval-augmented-generation.md)
- **HyDE:** generating a hypothetical answer and embedding it to retrieve better matching documents. [Module 07](07-rag-retrieval-augmented-generation.md)
- **Hyperparameter:** a setting chosen before training, such as learning rate or batch size. [Module 01](01-ai-ml-foundations.md)

### I

- **Idempotency key:** a unique ID that makes a retried action run only once. [Module 15](15-llmops-and-production-architecture.md)
- **In-context learning:** a model picking up a task from instructions and examples in the prompt without weight changes. [Module 05](05-prompt-and-context-engineering.md)
- **Indirect prompt injection:** malicious instructions hidden in content the model reads, such as web pages or emails. [Module 14](14-ai-security-guardrails-and-responsible-ai.md)
- **Inference:** using a trained model to make predictions or generate output. [Module 01](01-ai-ml-foundations.md)
- **Instruction tuning:** fine-tuning on instruction and response pairs so a model follows instructions. [Module 08](08-fine-tuning-and-model-adaptation.md)
- **IVF (inverted file index):** an ANN index that searches only the clusters nearest to the query. [Module 06](06-embeddings-and-vector-databases.md)

### J

- **Jailbreak:** a prompt crafted to make a model bypass its safety rules. [Module 14](14-ai-security-guardrails-and-responsible-ai.md)
- **JSON mode / structured output:** a provider feature that makes the model return valid JSON, often matching a schema. [Module 05](05-prompt-and-context-engineering.md)
- **JSON-RPC 2.0:** the lightweight request-response message format used by MCP. [Module 11](11-model-context-protocol-mcp.md)

### K

- **k-NN (k nearest neighbours):** finding the k closest items to a query. [Module 06](06-embeddings-and-vector-databases.md)
- **KL divergence:** a measure of how different two probability distributions are, used to keep tuned models close to the original. [Module 04](04-large-language-models.md)
- **Knowledge cutoff:** the date after which a model has no training data. [Module 04](04-large-language-models.md)
- **KV cache:** stored attention keys and values of earlier tokens so decoding does not recompute them. [Module 12](12-llm-inference-serving-and-optimization.md)

### L

- **Label:** the correct answer attached to a training example. [Module 01](01-ai-ml-foundations.md)
- **LangGraph:** a framework for building LLM workflows and agents as stateful graphs. [Module 10](10-agentic-patterns-and-multi-agent-systems.md)
- **Layer normalization:** rescaling activations inside each layer to keep training stable. [Module 03](03-nlp-embeddings-and-transformers.md)
- **Learning rate:** the step size used when updating weights. [Module 02](02-neural-networks-and-deep-learning.md)
- **Lethal trifecta:** private data access plus untrusted content plus external communication in one agent, a recipe for data theft. [Module 14](14-ai-security-guardrails-and-responsible-ai.md)
- **LLM (large language model):** a large transformer trained on huge text to predict the next token. [Module 04](04-large-language-models.md)
- **LLM-as-judge:** using an LLM to grade outputs against a rubric. [Module 13](13-evaluation-and-observability.md)
- **LLMOps:** practices and tools for deploying, monitoring and improving LLM applications. [Module 15](15-llmops-and-production-architecture.md)
- **Logits:** raw model scores for each possible next token before softmax. [Module 04](04-large-language-models.md)
- **LoRA (low-rank adaptation):** fine-tuning small low-rank matrices while the base model stays frozen. [Module 08](08-fine-tuning-and-model-adaptation.md)
- **Loss function:** a number measuring how wrong predictions are, minimised during training. [Module 02](02-neural-networks-and-deep-learning.md)
- **Lost in the middle:** models using facts in the middle of long contexts less well than at the edges. [Module 05](05-prompt-and-context-engineering.md)

### M

- **MCP (Model Context Protocol):** an open protocol connecting AI applications to tools and data servers. [Module 11](11-model-context-protocol-mcp.md)
- **MCP client:** the component inside a host that holds a connection to one MCP server. [Module 11](11-model-context-protocol-mcp.md)
- **MCP server:** a program that exposes tools, resources and prompts over MCP. [Module 11](11-model-context-protocol-mcp.md)
- **Memory (agent):** stored information an agent can use across steps or sessions. [Module 09](09-ai-agents-fundamentals.md)
- **Metadata filtering:** restricting search to items with matching attributes such as tenant or date. [Module 07](07-rag-retrieval-augmented-generation.md)
- **Mixture of experts (MoE):** a model where a router activates only some expert sub-networks per token. [Module 04](04-large-language-models.md)
- **Model routing:** sending each request to the most suitable model by difficulty or type. [Module 15](15-llmops-and-production-architecture.md)
- **MRR (mean reciprocal rank):** average of one over the rank of the first relevant result. [Module 13](13-evaluation-and-observability.md)
- **Multi-agent system:** several agents with different roles working together on a task. [Module 10](10-agentic-patterns-and-multi-agent-systems.md)
- **Multi-head attention:** several attention operations in parallel, each learning different relationships. [Module 03](03-nlp-embeddings-and-transformers.md)
- **Multimodal model:** a model that handles more than one data type, such as text and images. [Module 04](04-large-language-models.md)

### N

- **nDCG:** a ranking metric that rewards relevant results near the top, with graded relevance. [Module 13](13-evaluation-and-observability.md)
- **Neural network:** layers of connected neurons that learn weights from data. [Module 02](02-neural-networks-and-deep-learning.md)
- **Normalisation (vectors):** scaling a vector to length 1 so dot product equals cosine similarity. [Module 06](06-embeddings-and-vector-databases.md)
- **nprobe:** the number of IVF clusters searched per query, trading speed for recall. [Module 06](06-embeddings-and-vector-databases.md)

### O

- **Observability (LLM):** traces, metrics and logs that show what an AI system did and how well. [Module 13](13-evaluation-and-observability.md)
- **Orchestrator-worker:** a pattern where a lead LLM splits a task and delegates parts to worker LLMs. [Module 10](10-agentic-patterns-and-multi-agent-systems.md)
- **Overfitting:** a model memorising training data and failing on new data. [Module 01](01-ai-ml-foundations.md)
- **OWASP Top 10 for LLM applications:** a community list of the main security risks in LLM apps. [Module 14](14-ai-security-guardrails-and-responsible-ai.md)

### P

- **PagedAttention:** storing the KV cache in fixed-size blocks like memory pages to reduce waste. [Module 12](12-llm-inference-serving-and-optimization.md)
- **Parameter (weight):** a learned number inside a model. [Module 02](02-neural-networks-and-deep-learning.md)
- **PEFT (parameter-efficient fine-tuning):** methods that train only a small number of extra or selected parameters. [Module 08](08-fine-tuning-and-model-adaptation.md)
- **Perplexity:** a measure of how surprised a language model is by text; lower means better prediction. [Module 04](04-large-language-models.md)
- **PII:** personally identifiable information such as names, emails or ID numbers. [Module 14](14-ai-security-guardrails-and-responsible-ai.md)
- **Planning (agent):** breaking a goal into steps before or during execution. [Module 09](09-ai-agents-fundamentals.md)
- **Positional encoding:** information added so a transformer knows token order. [Module 03](03-nlp-embeddings-and-transformers.md)
- **PPO:** a reinforcement learning algorithm classically used in RLHF. [Module 04](04-large-language-models.md)
- **PQ (product quantization):** compressing vectors by encoding sub-vectors with codebooks. [Module 06](06-embeddings-and-vector-databases.md)
- **Precision:** of the items predicted positive, the share that are truly positive. [Module 01](01-ai-ml-foundations.md)
- **Prefill phase:** the inference phase that processes the whole prompt in parallel. [Module 12](12-llm-inference-serving-and-optimization.md)
- **Prefix (prompt) caching:** reusing computed state for a repeated prompt prefix to save time and cost. [Module 12](12-llm-inference-serving-and-optimization.md)
- **Pretraining:** the first, largest training stage on broad data, usually next-token prediction. [Module 04](04-large-language-models.md)
- **Prompt:** the input text and instructions given to a model. [Module 05](05-prompt-and-context-engineering.md)
- **Prompt chaining:** a fixed sequence of LLM calls where each output feeds the next. [Module 10](10-agentic-patterns-and-multi-agent-systems.md)
- **Prompt injection:** input that tricks a model into ignoring its instructions. [Module 14](14-ai-security-guardrails-and-responsible-ai.md)
- **Prompt registry:** a versioned store of prompts used by applications. [Module 15](15-llmops-and-production-architecture.md)
- **Prompts (MCP):** reusable prompt templates an MCP server offers to users. [Module 11](11-model-context-protocol-mcp.md)

### Q

- **QLoRA:** LoRA fine-tuning on top of a 4-bit quantized base model. [Module 08](08-fine-tuning-and-model-adaptation.md)
- **Quantization:** storing weights or activations in fewer bits to save memory and speed up inference. [Module 12](12-llm-inference-serving-and-optimization.md)
- **Query rewriting:** reformulating a user query to improve retrieval. [Module 07](07-rag-retrieval-augmented-generation.md)
- **Query, key, value (Q, K, V):** the three projections attention uses to match and mix tokens. [Module 03](03-nlp-embeddings-and-transformers.md)

### R

- **RAG (retrieval-augmented generation):** retrieving relevant documents and adding them to the prompt before generation. [Module 07](07-rag-retrieval-augmented-generation.md)
- **Rate limiting:** capping requests or tokens per time window per client. [Module 15](15-llmops-and-production-architecture.md)
- **ReAct:** an agent pattern that alternates reasoning, actions and observations. [Module 09](09-ai-agents-fundamentals.md)
- **Reasoning model:** an LLM trained to think through many steps before answering. [Module 04](04-large-language-models.md)
- **Recall:** of the truly positive items, the share the model found. [Module 01](01-ai-ml-foundations.md)
- **Recall@k:** the share of relevant items that appear in the top k results. [Module 13](13-evaluation-and-observability.md)
- **Red teaming:** deliberately attacking a system to find safety and security weaknesses. [Module 14](14-ai-security-guardrails-and-responsible-ai.md)
- **Regression (task):** predicting a continuous number. [Module 01](01-ai-ml-foundations.md)
- **Regression set:** saved test cases from past failures run on every change. [Module 13](13-evaluation-and-observability.md)
- **Regularization:** techniques that discourage overly complex models to reduce overfitting. [Module 01](01-ai-ml-foundations.md)
- **Reinforcement learning:** learning actions by trial and error from rewards. [Module 01](01-ai-ml-foundations.md)
- **Reranker:** a model that re-scores retrieved candidates to put the most relevant first. [Module 07](07-rag-retrieval-augmented-generation.md)
- **Residual connection:** adding a layer's input to its output so signals and gradients flow through deep networks. [Module 03](03-nlp-embeddings-and-transformers.md)
- **Resources (MCP):** read-only data an MCP server exposes for the host to put into context. [Module 11](11-model-context-protocol-mcp.md)
- **Reward model:** a model trained to score responses by human preference. [Module 04](04-large-language-models.md)
- **RLHF:** reinforcement learning from human feedback to align a model with preferences. [Module 04](04-large-language-models.md)
- **RNN (recurrent neural network):** a network that processes sequences one step at a time with a hidden state. [Module 02](02-neural-networks-and-deep-learning.md)
- **RoPE (rotary position embedding):** a positional method that rotates query and key vectors by position. [Module 03](03-nlp-embeddings-and-transformers.md)
- **Routing pattern:** classifying an input and sending it to a specialised handler. [Module 10](10-agentic-patterns-and-multi-agent-systems.md)
- **RRF (reciprocal rank fusion):** merging ranked lists by summing one over (k plus rank). [Module 07](07-rag-retrieval-augmented-generation.md)

### S

- **Sampling (decoding):** choosing the next token randomly from the probability distribution. [Module 04](04-large-language-models.md)
- **Sampling (MCP):** a feature letting an MCP server request an LLM completion through the client. [Module 11](11-model-context-protocol-mcp.md)
- **Self-attention:** attention where queries, keys and values all come from the same sequence. [Module 03](03-nlp-embeddings-and-transformers.md)
- **Self-supervised learning:** learning from labels created automatically from the data, such as the next word. [Module 01](01-ai-ml-foundations.md)
- **Semantic cache:** a cache that reuses answers for queries with similar meaning. [Module 15](15-llmops-and-production-architecture.md)
- **SFT (supervised fine-tuning):** fine-tuning on input and ideal output pairs. [Module 08](08-fine-tuning-and-model-adaptation.md)
- **Shadow deployment:** running a new version on real traffic without showing its output to users. [Module 15](15-llmops-and-production-architecture.md)
- **Softmax:** a function that turns scores into probabilities that sum to one. [Module 03](03-nlp-embeddings-and-transformers.md)
- **Sparse retrieval:** keyword-based search such as BM25. [Module 07](07-rag-retrieval-augmented-generation.md)
- **Speculative decoding:** a small model drafts tokens and the large model verifies them in one pass. [Module 12](12-llm-inference-serving-and-optimization.md)
- **stdio transport:** MCP communication through standard input and output of a local subprocess. [Module 11](11-model-context-protocol-mcp.md)
- **Streamable HTTP:** the MCP transport for remote servers over HTTP with optional streaming. [Module 11](11-model-context-protocol-mcp.md)
- **Streaming:** sending tokens to the client as they are generated. [Module 12](12-llm-inference-serving-and-optimization.md)
- **Supervised learning:** learning from labelled input and output examples. [Module 01](01-ai-ml-foundations.md)
- **Sycophancy:** a model agreeing with the user even when the user is wrong. [Module 04](04-large-language-models.md)
- **Synthetic data:** training or evaluation data generated by models instead of collected from people. [Module 08](08-fine-tuning-and-model-adaptation.md)
- **System prompt:** the instruction message that sets a model's role and rules for a conversation. [Module 05](05-prompt-and-context-engineering.md)

### T

- **Temperature:** a setting that controls how random sampling is. [Module 04](04-large-language-models.md)
- **Tensor parallelism:** splitting each layer's matrices across several GPUs. [Module 12](12-llm-inference-serving-and-optimization.md)
- **Test set:** held-out data used once for the final performance estimate. [Module 01](01-ai-ml-foundations.md)
- **Throughput:** how many tokens or requests a system processes per second. [Module 12](12-llm-inference-serving-and-optimization.md)
- **Token:** a sub-word unit of text that a model reads and writes. [Module 03](03-nlp-embeddings-and-transformers.md)
- **Tokenizer:** the component that converts text to token IDs and back. [Module 03](03-nlp-embeddings-and-transformers.md)
- **Tool:** a function or API an agent can ask to call. [Module 09](09-ai-agents-fundamentals.md)
- **Tool poisoning:** hiding malicious instructions in tool descriptions or tool outputs. [Module 14](14-ai-security-guardrails-and-responsible-ai.md)
- **Top-k sampling:** sampling only from the k most likely tokens. [Module 04](04-large-language-models.md)
- **Top-p (nucleus) sampling:** sampling from the smallest token set whose probabilities sum to p. [Module 04](04-large-language-models.md)
- **TPOT (time per output token):** average time to generate each token after the first. [Module 12](12-llm-inference-serving-and-optimization.md)
- **Tracing:** recording each step of a request as linked spans for debugging. [Module 13](13-evaluation-and-observability.md)
- **Training:** adjusting model weights from data to reduce loss. [Module 01](01-ai-ml-foundations.md)
- **Transfer learning:** reusing a model trained on one task as a starting point for another. [Module 08](08-fine-tuning-and-model-adaptation.md)
- **Transformer:** a neural architecture built on attention, the basis of modern LLMs. [Module 03](03-nlp-embeddings-and-transformers.md)
- **TTFT (time to first token):** time from sending a request to receiving the first output token. [Module 12](12-llm-inference-serving-and-optimization.md)

### U

- **Underfitting:** a model too simple to learn the pattern, poor on both train and test. [Module 01](01-ai-ml-foundations.md)
- **Unsupervised learning:** finding structure in data without labels. [Module 01](01-ai-ml-foundations.md)

### V

- **Validation set:** data used to tune choices during development. [Module 01](01-ai-ml-foundations.md)
- **Vanishing gradient:** gradients shrinking through many layers so early layers barely learn. [Module 02](02-neural-networks-and-deep-learning.md)
- **Variance (model error):** error from a model being too sensitive to its training data. [Module 01](01-ai-ml-foundations.md)
- **Vector database:** a store optimised for indexing and searching embedding vectors. [Module 06](06-embeddings-and-vector-databases.md)
- **vLLM:** an open-source high-throughput LLM serving engine known for PagedAttention. [Module 12](12-llm-inference-serving-and-optimization.md)

### W

- **Weights:** the learned parameters of a neural network. [Module 02](02-neural-networks-and-deep-learning.md)
- **Word2Vec:** an early method for learning word embeddings from context. [Module 03](03-nlp-embeddings-and-transformers.md)
- **Workflow (LLM):** a code-defined sequence of steps that includes LLM calls. [Module 10](10-agentic-patterns-and-multi-agent-systems.md)

### Z

- **Zero-shot prompting:** asking a model to do a task with instructions only, no examples. [Module 05](05-prompt-and-context-engineering.md)

---

## 6. Last 10 minutes before the interview

- Say the answer in one line first.
- Ask clarifying questions in design rounds; write down requirements and metrics.
- Draw the diagram early; talk through data flow.
- Name at least one trade-off and one failure mode for every component.
- Mention evals, security and cost in every design.
- Use numbers or say how you would measure.
- Say "I would check the current docs" for fast-changing facts.
- In behavioural rounds, use "I" and finish with results and lessons.
- Ask the interviewer two good questions ([Module 18](18-interview-question-bank-and-mock-rounds.md), section 9).
- Breathe. You have built distributed systems; AI systems are distributed systems with a probabilistic component.

Back to [Start here](00-START-HERE.md)
