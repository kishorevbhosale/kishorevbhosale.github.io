# AI/ML and Agentic AI for Tech Leads: From Basics to Expert

> A complete, stepwise course for a backend developer and technical lead who wants to understand AI deeply, ship it to production, lead an AI team, and pass AI/ML, GenAI and agentic AI interviews.

---

## Who this is for

- You already know backend engineering well: APIs, microservices, databases, queues, caching, cloud, system design.
- You are new (or rusty) on AI/ML and want to become the person in the room who can explain, design and lead AI systems.
- You will be interviewed for roles such as Senior/Lead/Staff Engineer (AI), AI Platform Lead, GenAI Architect, or Tech Lead on an AI product.

## How every module is written

Each module follows the same structure so you always know where to look:

1. **Why this matters for you**: the link to your current backend and tech-lead work.
2. **The big picture**: one diagram showing how the pieces fit.
3. **Concepts**: every concept has a one-line definition, a backend analogy, how it works step by step, a worked example, and what it looks like in production.
4. **How it works in production**: real architectures, numbers, failure modes.
5. **Common mistakes**: what goes wrong in real teams.
6. **Tech lead lens**: the decisions and trade-offs you will own.
7. **Hands-on lab**: a small runnable exercise.
8. **Interview questions and answers**: 25+ per module, from basic to scenario-based, with "what the interviewer looks for" and the likely follow-up.
9. **Cheat sheet**: revise the night before an interview.

## The learning path

```mermaid
flowchart TD
    A["Stage 1: Foundations<br/>01 ML basics, 02 Neural nets, 03 Transformers"] --> B["Stage 2: LLMs<br/>04 LLMs, 05 Prompt and context engineering"]
    B --> C["Stage 3: Knowledge<br/>06 Embeddings and vector DBs, 07 RAG, 08 Fine-tuning"]
    C --> D["Stage 4: Agents<br/>09 Agent fundamentals, 10 Agentic patterns and multi-agent, 11 MCP"]
    D --> E["Stage 5: Production<br/>12 Inference and serving, 13 Evals and observability, 14 Security and guardrails, 15 LLMOps"]
    E --> F["Stage 6: Leadership and interviews<br/>16 AI system design, 17 Tech lead playbook, 18 Question bank and mocks, 19 Cheat sheet"]
```

## Modules

### Stage 1: Foundations (why models work)

| # | Module | What you will be able to do |
|---|--------|-----------------------------|
| 01 | [AI and ML foundations](01-ai-ml-foundations.md) | Explain AI vs ML vs DL, learning types, training vs inference, overfitting, metrics |
| 02 | [Neural networks and deep learning](02-neural-networks-and-deep-learning.md) | Explain neurons, loss, gradient descent, backpropagation, CNNs, RNNs, GPUs |
| 03 | [NLP, embeddings and transformers](03-nlp-embeddings-and-transformers.md) | Explain tokenization, embeddings, attention and the transformer architecture |

### Stage 2: Large language models

| # | Module | What you will be able to do |
|---|--------|-----------------------------|
| 04 | [Large language models](04-large-language-models.md) | Explain pretraining, SFT, RLHF/DPO, sampling, context windows, reasoning models, hallucination |
| 05 | [Prompt and context engineering](05-prompt-and-context-engineering.md) | Write reliable prompts, structured outputs, and manage context for production |

### Stage 3: Giving models knowledge

| # | Module | What you will be able to do |
|---|--------|-----------------------------|
| 06 | [Embeddings and vector databases](06-embeddings-and-vector-databases.md) | Choose embedding models, ANN indexes (HNSW, IVF, PQ) and a vector store |
| 07 | [RAG: retrieval-augmented generation](07-rag-retrieval-augmented-generation.md) | Build and debug production RAG: chunking, hybrid search, reranking, evaluation |
| 08 | [Fine-tuning and model adaptation](08-fine-tuning-and-model-adaptation.md) | Decide RAG vs fine-tuning, run LoRA/QLoRA, distillation, preference tuning |

### Stage 4: Agents and agentic AI

| # | Module | What you will be able to do |
|---|--------|-----------------------------|
| 09 | [AI agents fundamentals](09-ai-agents-fundamentals.md) | Explain the agent loop, tool calling, ReAct, planning and memory |
| 10 | [Agentic patterns and multi-agent systems](10-agentic-patterns-and-multi-agent-systems.md) | Pick workflows vs agents, orchestrator-worker, evaluator-optimizer, frameworks |
| 11 | [Model Context Protocol (MCP)](11-model-context-protocol-mcp.md) | Design, build, secure and run MCP servers and clients; compare MCP with A2A |

### Stage 5: Running AI in production

| # | Module | What you will be able to do |
|---|--------|-----------------------------|
| 12 | [LLM inference, serving and optimization](12-llm-inference-serving-and-optimization.md) | Size GPUs, use KV cache, batching, quantization, vLLM, and cut latency and cost |
| 13 | [Evaluation and observability](13-evaluation-and-observability.md) | Build eval sets, LLM-as-judge, RAG/agent metrics, tracing and monitoring |
| 14 | [AI security, guardrails and responsible AI](14-ai-security-guardrails-and-responsible-ai.md) | Defend against prompt injection, data leaks, unsafe tools; apply governance |
| 15 | [LLMOps and production architecture](15-llmops-and-production-architecture.md) | Run an LLM gateway, caching, routing, fallbacks, versioning, CI/CD for prompts |

### Stage 6: Leadership and interviews

| # | Module | What you will be able to do |
|---|--------|-----------------------------|
| 16 | [AI system design interviews](16-ai-system-design-interviews.md) | Solve AI system-design rounds with a repeatable framework and worked designs |
| 17 | [Tech lead playbook for AI](17-tech-lead-playbook-for-ai.md) | Pick use cases, estimate ROI and cost, build teams, roadmap and govern AI |
| 18 | [Interview question bank and mock rounds](18-interview-question-bank-and-mock-rounds.md) | Practise rapid-fire, deep-dive, behavioural and full mock interviews |
| 19 | [Cheat sheet and glossary](19-cheatsheet-and-glossary.md) | Revise every key term and number in one place |

## Suggested 8-week plan (about 1-1.5 hours a day)

| Week | Modules | Output you should produce |
|------|---------|---------------------------|
| 1 | 01, 02 | Train a small classifier; explain overfitting and backprop out loud |
| 2 | 03, 04 | Explain attention on a whiteboard; call an LLM API with different temperatures |
| 3 | 05, 06 | A prompt with structured JSON output; a semantic search over your own docs |
| 4 | 07, 08 | A working RAG service with hybrid search, reranking and an eval set |
| 5 | 09, 10 | A tool-calling agent; a multi-step workflow with LangGraph or plain code |
| 6 | 11 | Your own MCP server exposing a backend API, used from Cursor or Claude Desktop |
| 7 | 12, 13, 14, 15 | Add tracing, evals, guardrails, caching and a fallback model to your RAG/agent |
| 8 | 16, 17, 18, 19 | Three mock system-design rounds; one-page AI strategy for your team |

## How to use this for interviews

- **Two weeks before:** read the cheat sheet of every module, then do all Scenario questions.
- **One week before:** do the mock rounds in Module 18 out loud, with a timer.
- **Night before:** Module 19 only.
- **In the interview:** use the answer shape every module follows: one-line answer, how it works, example, trade-off, production note.

## The answer shape that wins interviews

1. **Answer in one line first.** "A KV cache stores the attention keys and values of earlier tokens so each new token does not recompute them."
2. **Explain the mechanism** in 2-3 points.
3. **Give a concrete example** with a number.
4. **Name the trade-off.** "It speeds up decoding but uses a lot of GPU memory, which limits batch size."
5. **Close with production experience.** "In production we use paged attention (vLLM) so the cache does not fragment memory."

Start here: [Module 01: AI and ML foundations](01-ai-ml-foundations.md)
