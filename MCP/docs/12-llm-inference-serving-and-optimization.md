# Module 12: LLM inference, serving and optimization

> **Why this matters for you:** Once an AI feature works, the next questions are always "why is it slow?", "why is it so expensive?" and "can we host it ourselves?". This module gives you the mental model and the math (GPU memory, KV cache, batching, cost break-even) to answer those questions the way you already answer them for databases and JVM services.
> **Time:** 6-8 hours | **Prerequisites:** [Module 03: NLP, embeddings and transformers](03-nlp-embeddings-and-transformers.md), [Module 04: Large language models](04-large-language-models.md)

## Learning goals

- After this module you can explain the two phases of LLM inference (prefill and decode) and why they stress the GPU differently.
- After this module you can define and measure TTFT, TPOT/ITL, end-to-end latency, throughput and goodput, and explain how they trade off.
- After this module you can calculate GPU memory for weights and KV cache for any model and context length, and decide if it fits on a given GPU.
- After this module you can explain KV cache, PagedAttention, continuous batching, prefix caching, quantization, speculative decoding and FlashAttention in interview-ready terms.
- After this module you can choose a serving engine (vLLM, SGLang, TensorRT-LLM, TGI, Triton/NIM, Ollama, llama.cpp) and a GPU class for a workload.
- After this module you can design autoscaling for LLM servers on Kubernetes and explain cold-start and scale-to-zero trade-offs.
- After this module you can build an API-vs-self-hosting cost model with a break-even analysis.
- After this module you can cut user-perceived latency at the application level (streaming, smaller models, shorter prompts, parallelism, caching).

## The big picture

```mermaid
flowchart LR
    U["Client app"] --> GW["API / LLM gateway"]
    GW --> R["Router (load balancer, KV-aware)"]
    R --> E1["Serving engine replica 1 (vLLM)"]
    R --> E2["Serving engine replica 2 (vLLM)"]
    E1 --> S1["Scheduler: continuous batching"]
    S1 --> P1["Prefill: process prompt in parallel"]
    S1 --> D1["Decode: one token per step"]
    P1 --> KV1["KV cache (paged GPU memory)"]
    D1 --> KV1
    KV1 --> G1["GPU: weights + KV cache + activations"]
    M["Metrics: TTFT, ITL, queue depth, KV usage"] --> HPA["Autoscaler (KServe / KEDA)"]
    E1 --> M
    E2 --> M
    HPA --> E1
    HPA --> E2
```

- A request arrives at a gateway, gets routed to one of several **serving engine** replicas. A serving engine is the server process that loads the model onto GPUs and runs it (vLLM, SGLang, TensorRT-LLM and so on).
- Inside the engine, a **scheduler** batches many requests together every step, like a database connection pool that multiplexes many clients onto a few connections.
- Each request goes through **prefill** (read the whole prompt at once) and then **decode** (generate output tokens one by one).
- Prefill and decode both read and write the **KV cache**, a per-request memory of past tokens' attention data that lives in GPU memory.
- GPU memory is split between **model weights** (fixed), **KV cache** (grows with users and context) and **activations** (temporary working memory).
- Optimizations attack different bottlenecks: quantization shrinks weights, PagedAttention stops KV memory waste, continuous batching keeps the GPU busy, prefix caching skips repeated prompt work, speculative decoding cuts decode steps, FlashAttention speeds up attention itself.
- Metrics like queue depth and KV-cache utilization drive autoscaling, the same way you would scale a Kafka consumer group on lag.

## 1. What happens when an LLM serves a request

### 1.1 Prefill and decode: the two phases

**In one line:** Prefill reads the whole prompt in one parallel pass and produces the first token; decode then generates the rest one token at a time, each step depending on the previous token.

**Analogy:** Prefill is a bulk `INSERT ... SELECT` that processes 2,000 rows in one go. Decode is a loop of 500 single-row `SELECT ... FOR UPDATE` calls where each call needs the result of the previous one. The bulk job is limited by CPU (compute); the loop is limited by round trips (here, memory reads).

**How it works:**
1. The prompt is tokenized, for example 2,000 tokens.
2. **Prefill:** all 2,000 tokens go through every transformer layer in one big matrix multiplication. The model computes attention keys (K) and values (V) for each token and stores them in the KV cache. The output of the last position gives the first generated token.
3. **Decode step 1:** the new token goes through all layers. It only needs its own K and V computed; it attends to all cached K/V from earlier tokens. Out comes token 2.
4. Repeat decode until an end-of-sequence token, a stop string, or `max_tokens` is reached.
5. Every decode step must read **all model weights** from GPU memory once (shared across the batch) plus that request's KV cache.

**Example:** A RAG request with a 3,000-token prompt (system prompt + retrieved chunks + question) and a 300-token answer.
- Prefill: 1 forward pass over 3,000 tokens.
- Decode: 300 forward passes, each over 1 new token.
- So the "short" answer actually causes 100x more forward passes than the "long" prompt. This is why output tokens are priced higher than input tokens by most API providers.

**In production:**
- Prefill time drives **time to first token**. Decode speed drives **how fast text streams**.
- Long prompts (RAG, agents with big tool lists) hurt TTFT. Long outputs (reports, code) hurt total latency.
- Mixing a giant prefill into a batch can stall decode for every other user for that step. Engines use **chunked prefill** (Section 5.4) to fix this.

### 1.2 Why prefill is compute-bound and decode is memory-bandwidth-bound

**In one line:** Prefill does lots of math per byte of weights read, so it waits on GPU compute; decode does very little math per byte read, so it waits on memory bandwidth.

**Analogy:** Reading a 16 GB table from disk to answer one query is wasteful; reading it once to answer 200 queries in the same scan is efficient. Decode at batch size 1 is the "one query per full scan" case.

**How it works:**
1. A matrix multiply with a weight matrix costs about 2 FLOPs (multiply + add) per weight per token.
2. **Arithmetic intensity** = FLOPs done / bytes moved from memory. A GPU is compute-bound when intensity is above its "ridge point" (peak FLOPs / memory bandwidth), and memory-bound below it.
3. In prefill with 2,000 tokens, each weight read from memory is reused 2,000 times. Intensity is high, so compute is the limit.
4. In decode with batch size 1, each FP16 weight (2 bytes) is used for 1 token, about 2 FLOPs. Intensity is about 1 FLOP/byte, far below the ridge point. The GPU's math units sit idle waiting for memory.
5. Batching B requests in decode reuses each weight B times, raising intensity. This is the core reason batching gives huge throughput gains.

**Example (approximate public spec numbers, check the current NVIDIA datasheet):**
- An H100 SXM has roughly 989 TFLOPS of dense BF16 compute and roughly 3.35 TB/s memory bandwidth.
- Ridge point is about 989e12 / 3.35e12 ≈ 295 FLOPs per byte.
- Decode at batch 1 is about 1 FLOP/byte, so the GPU is around 0.3% compute-utilized in theory.
- Upper bound on decode speed for an 8B model in FP16 (16 GB of weights) at batch 1: `3.35 TB/s / 16 GB ≈ 210 steps/s`, so at most about 210 tokens/s for that single user, ignoring KV reads and overheads. Real numbers are lower.
- Same GPU, batch 64: each step still reads 16 GB of weights once, but produces 64 tokens. Aggregate throughput can approach 64x higher until compute or KV-cache memory becomes the limit.
- Prefill for 2,000 tokens on an 8B model: `2 x 8e9 x 2,000 = 32 TFLOPs`. At an assumed 50% of peak (about 500 TFLOPS), that is about 64 ms.

**In production:**
- "Make decode faster" means: read fewer bytes per token (quantization, smaller model, GQA), or produce more tokens per read (batching, speculative decoding).
- "Make prefill faster" means: fewer prompt tokens (shorter prompts, prefix caching), more compute (bigger GPU, tensor parallelism), or faster kernels (FlashAttention).
- Memory bandwidth, not TFLOPS, is often the most important GPU spec for LLM serving.

## 2. Latency and throughput metrics

### 2.1 TTFT: time to first token

**In one line:** TTFT is the time from sending the request until the first output token arrives at the client.

**Analogy:** Like time-to-first-byte (TTFB) for an HTTP response.

**How it works:**
1. TTFT = network + gateway + queue wait in the engine + prefill time + first decode/sampling + network back.
2. Queue wait grows when the server is overloaded. Prefill grows with prompt length.

**Example:** 50 ms network and gateway + 120 ms queue + 180 ms prefill (4,000-token prompt) + 10 ms = about 360 ms TTFT.

**In production:**
- For chat UIs, TTFT is the most important "feels fast" metric. Common internal targets are in the hundreds of milliseconds to around 1-2 s at p95; set your own from user research.
- Track TTFT split by prompt-length bucket, otherwise long-prompt requests hide inside averages.
- Reasoning models may "think" before visible output; measure time to first **visible** token separately.

### 2.2 TPOT / ITL: time per output token and inter-token latency

**In one line:** TPOT is the average time to generate each output token after the first; ITL is the measured gap between consecutive streamed tokens.

**Analogy:** Like the throughput of a streaming download after the first byte arrives.

**How it works:**
1. `TPOT = (end-to-end latency - TTFT) / (output_tokens - 1)`.
2. ITL is the distribution of individual gaps; its p99 shows stutters (for example a big prefill from another user stalling the batch).
3. Larger batch sizes usually increase TPOT a little per user while increasing total throughput a lot.

**Example:** TTFT 400 ms, 301 output tokens, total 6.4 s. `TPOT = (6.4 - 0.4) / 300 = 20 ms/token`, which is 50 tokens/s for this user. Humans read roughly 4-8 tokens/s, so streaming at 50 tokens/s feels instant; for agents and batch jobs that consume output with code, faster still matters.

**In production:**
- Users notice stutter (ITL spikes) more than the average. Monitor ITL p99.
- For agent pipelines with many sequential LLM calls, TPOT x output tokens per call x number of calls dominates the total.

### 2.3 End-to-end latency

**In one line:** End-to-end latency is the total time from request to the last token.

**How it works:**
1. `E2E ≈ TTFT + TPOT x (output_tokens - 1)`.
2. Output length often dominates. Cutting output from 800 to 200 tokens cuts decode time by 75%.

**Example:** TTFT 0.5 s, TPOT 25 ms, 800 tokens: `0.5 + 0.025 x 799 ≈ 20.5 s`. Same request with a "be concise, max 150 words" instruction and `max_tokens=250`, producing 200 tokens: `0.5 + 0.025 x 199 ≈ 5.5 s`.

**In production:**
- For non-streaming APIs behind a gateway, E2E latency must fit inside every timeout on the path (load balancer idle timeout, gateway timeout, client timeout).
- Set `max_tokens` on every call. It is both a latency guard and a cost guard.

### 2.4 Throughput and goodput

**In one line:** Throughput is how much work the server does per second (tokens/s or requests/s); goodput is the part of that throughput that met your latency SLO.

**Analogy:** A Kafka consumer can process 50,000 messages/s, but if half of them are processed after their deadline, your useful rate is 25,000/s. Goodput counts only on-time work.

**How it works:**
1. **Output tokens/s (aggregate):** sum of all generated tokens across users per second. The main capacity number.
2. **Total tokens/s:** input + output tokens per second. Inflated by prefill, which is cheap per token, so be clear which one you quote.
3. **Requests/s:** depends heavily on average prompt and output length; only meaningful with a fixed workload shape.
4. **Goodput:** requests/s (or tokens/s) where TTFT <= target AND TPOT <= target.

**Example:** A server does 3,000 output tokens/s at concurrency 64. Average output is 250 tokens, so about 12 requests/s. But at that load p95 TTFT is 4 s and your SLO is 1.5 s; only 70% of requests meet it. Goodput is about 8.4 requests/s. At concurrency 32 you get 2,200 tokens/s (8.8 req/s) with 99% meeting SLO, so goodput is about 8.7 req/s, better than at 64 and with happier users.

**In production:**
- Vendor benchmark numbers usually report max throughput at a concurrency where latency is terrible. Always ask "at what TTFT and TPOT?".
- Capacity planning should use goodput at your SLO, not peak throughput.

### 2.5 The latency-throughput trade-off

**In one line:** Bigger batches raise total throughput and lower cost per token, but each user waits longer.

**How it works:**
1. Low concurrency: low TTFT and TPOT, GPU underused, expensive per token.
2. Rising concurrency: throughput climbs almost linearly because decode is memory-bound and batching is nearly free.
3. Past the knee: compute or KV memory saturates, requests queue, TTFT shoots up, throughput flattens.
4. Your operating point is the highest concurrency that still meets your SLO.

**Example (illustrative curve, measure your own):**

| Concurrency | Output tok/s (total) | p95 TTFT | TPOT per user |
|---|---|---|---|
| 1 | 80 | 0.15 s | 12 ms |
| 16 | 1,000 | 0.30 s | 16 ms |
| 64 | 2,800 | 0.90 s | 23 ms |
| 256 | 3,300 | 6.00 s | 40 ms |

- The knee is between 64 and 256. Running at 256 gives only 18% more throughput than 64 with almost 7x worse TTFT.

**In production:**
- Interactive chat: run near the left of the knee. Offline batch jobs (summarizing a million documents): run at the far right; only throughput matters.
- Separate interactive and batch traffic onto different pools or priorities so batch jobs do not ruin chat TTFT.

## 3. GPU memory math

### 3.1 Model weights

**In one line:** Weight memory = number of parameters x bytes per parameter.

**Analogy:** Like sizing a JVM heap for a big in-memory lookup table: rows x bytes per row, before you count anything else.

**How it works:**
1. FP32 = 4 bytes, FP16/BF16 = 2 bytes, FP8/INT8 = 1 byte, INT4 = 0.5 bytes per parameter.
2. Weights are loaded once and shared by all requests on that GPU (or group of GPUs).

**Example:**

| Model size | FP16/BF16 | FP8/INT8 | INT4 |
|---|---|---|---|
| 7-8B | 14-16 GB | 7-8 GB | 3.5-4 GB |
| 13B | 26 GB | 13 GB | 6.5 GB |
| 70B | 140 GB | 70 GB | 35 GB |
| 405B | 810 GB | 405 GB | ~203 GB |

- 7B x 2 bytes = 14 GB. 70B x 2 bytes = 140 GB, which does not fit on one 80 GB GPU; you need 2+ GPUs or quantization.
- Real INT4 files are a bit larger than 0.5 bytes/param because of scale factors and some layers kept in higher precision.

**In production:**
- Rule of thumb: in FP16, "billions of params x 2 = GB of weights".
- Weights are the floor, not the total. You must leave room for KV cache or the server can only handle a handful of users.

### 3.2 KV cache size: the formula

**In one line:** `KV bytes = 2 x layers x kv_heads x head_dim x seq_len x batch x bytes_per_value`.

**Analogy:** Like a per-session cache in Redis: each active session holds data proportional to its history, and the total grows with sessions x history length.

**How it works:**
1. The `2` is for keys and values.
2. `layers` = number of transformer layers.
3. `kv_heads` = number of key/value heads. With classic multi-head attention (MHA), this equals the number of attention heads. With **grouped-query attention (GQA)**, several query heads share one KV head, so `kv_heads` is much smaller. **Multi-query attention (MQA)** uses a single KV head.
4. `head_dim` = hidden size / number of attention heads, often 128.
5. `seq_len` = prompt tokens + generated tokens for that request.
6. `batch` = number of concurrent sequences.
7. `bytes_per_value` = 2 for FP16/BF16, 1 for FP8 KV cache.
8. Per-token KV size = `2 x layers x kv_heads x head_dim x bytes`. Memorize per-token size for models you use; then multiply by tokens in flight.

**Example (configs from the public model cards; verify for the exact model you run):**

*Llama 2 7B (MHA): 32 layers, 32 KV heads, head_dim 128, FP16.*
- Per token: `2 x 32 x 32 x 128 x 2 = 524,288 bytes = 512 KB`.
- One 4,096-token sequence: `512 KB x 4,096 = 2 GB`.
- Batch of 16: 32 GB of KV cache, more than double the 14 GB of weights.

*Llama 3.1 8B (GQA): 32 layers, 8 KV heads, head_dim 128, FP16.*
- Per token: `2 x 32 x 8 x 128 x 2 = 131,072 bytes = 128 KB` (4x smaller than Llama 2 7B, thanks to GQA).
- One 8,192-token sequence: `128 KB x 8,192 = 1 GB`.
- Batch 32 at 8K: 32 GB. Plus 16 GB weights = 48 GB. Fits on an 80 GB GPU with room for activations.

*Llama 3.1 70B (GQA): 80 layers, 8 KV heads, head_dim 128, FP16.*
- Per token: `2 x 80 x 8 x 128 x 2 = 327,680 bytes = 320 KB`.
- One 32K-token sequence: `320 KB x 32,768 = 10 GB`.
- 16 concurrent 32K sequences: 160 GB of KV cache, more than the 140 GB of weights.
- With FP8 KV cache: 80 GB instead of 160 GB.

**In production:**
- KV cache is what limits concurrency. Engines like vLLM pre-allocate a KV pool from the memory left after weights and report how many tokens fit (vLLM logs the number of KV cache blocks / tokens at startup).
- Capacity in "tokens in flight" = KV pool bytes / per-token KV bytes. For the 8B example with 50 GB of KV pool: `50e9 / 131,072 ≈ 381,000 tokens`, for example about 46 users at 8K each or 190 users at 2K each.

### 3.3 Activations and overhead

**In one line:** Activations are temporary tensors used during the forward pass; overhead is CUDA context, kernels, CUDA graphs and fragmentation.

**How it works:**
1. Activation memory peaks during prefill of large batches of tokens, because intermediate tensors scale with the number of tokens processed in one step.
2. Engines cap tokens per step (for example vLLM's `--max-num-batched-tokens`) to bound activation memory.
3. Framework overhead: CUDA context, cuBLAS workspaces, CUDA graphs, often a few GB.

**Example:** On an 80 GB GPU running an 8B FP16 model, a rough budget: 16 GB weights + about 4-6 GB activations and overhead + the rest (about 50-55 GB) for KV cache when using `--gpu-memory-utilization 0.9` (which caps the engine at 72 GB).

**In production:**
- Do not plan for 100% of GPU memory. vLLM defaults to using 90% of GPU memory; leave headroom for spikes and other processes.
- Out-of-memory at startup usually means `max_model_len` x minimum batch does not fit; reduce context length or quantize.

### 3.4 Putting it together: does it fit?

**In one line:** Total memory ≈ weights + KV cache for your target concurrency and context + activations/overhead, and it must be below usable GPU memory.

**How it works:**
1. Pick model, precision, max context, target concurrent users.
2. Compute weights.
3. Compute KV = per-token KV x average tokens in flight per user x users.
4. Add 10-20% for activations and overhead.
5. Compare with total GPU memory across the GPUs you will shard over.

**Example:** "Serve Llama 3.1 70B, 40 concurrent users, average 6K tokens in flight, on H100 80 GB GPUs."
- Weights FP16: 140 GB. FP8: 70 GB.
- KV FP16: `320 KB x 6,000 x 40 ≈ 78.6 GB` (using 327,680 x 240,000 = 78.6e9 bytes).
- FP16 total: 140 + 79 + about 20 overhead ≈ 239 GB, so 4 x H100 (320 GB) with tensor parallelism 4.
- FP8 weights + FP8 KV: 70 + 39 + 15 ≈ 124 GB, so 2 x H100 (160 GB) is possible, at a small quality risk you must evaluate.

**In production:**
- Tensor parallelism degree is usually a power of 2 (1, 2, 4, 8) and must divide the number of attention heads.
- Write this calculation into a spreadsheet for your platform; it is the first step of every model onboarding.

## 4. KV cache and PagedAttention

### 4.1 What the KV cache is

**In one line:** The KV cache stores the attention keys and values of earlier tokens so each new token does not recompute them.

**Analogy:** Memoization. Without it, generating token 500 would recompute the K and V for tokens 1-499 again, like recomputing a running total from scratch for every new row.

**How it works:**
1. In attention, each token's query compares against keys of all previous tokens and mixes their values.
2. Keys and values of past tokens never change (the model is causal: past tokens cannot see future ones).
3. So compute them once, store them per layer, and on each decode step only compute K/V for the new token and append.
4. This turns per-step attention cost from recomputing everything into a single new row of work plus reading the cache.

**Example:** Without cache, generating 500 tokens after a 2,000-token prompt would process roughly 2,000 + 2,001 + ... + 2,499 ≈ 1.1 million token-positions through the model. With cache, it processes 2,000 (prefill) + 500 (decode) = 2,500. That is about 450x less work.

**In production:**
- Every serving engine uses a KV cache. The engineering question is how to manage its memory well.
- KV usage % is one of the most useful metrics on a serving dashboard (vLLM exposes a KV-cache usage gauge in Prometheus; the metric name has changed across versions, check your version's docs).

### 4.2 Why the KV cache dominates at long context

**In one line:** Weights are fixed, but KV grows linearly with context length and with the number of concurrent users, so at long context and high concurrency it becomes the biggest consumer of memory.

**How it works:**
1. Weights: constant, shared.
2. KV: per-user, `per_token_kv x tokens`. 10x longer context = 10x KV memory.
3. More KV per user means fewer users fit, means smaller batches, means lower throughput and higher cost per token.
4. Each decode step also reads that user's entire KV cache, so long contexts also slow decode (more bytes to read).

**Example:** Llama 3.1 8B on an 80 GB GPU with about 50 GB KV pool (381,000 tokens):
- 2K context per user: about 186 concurrent users.
- 32K context per user: about 11 users.
- 128K context: about 2-3 users.
- Same model, same GPU, roughly 60x difference in concurrency driven only by context length.

**In production:**
- "We support 128K context" is a capacity decision, not a free feature. Set `max_model_len` to what your product really needs.
- Fixes: GQA/MQA models, FP8 KV cache, shorter prompts, RAG with fewer and better chunks, conversation summarization, KV offload to CPU memory (supported by some engines and add-ons like LMCache).

### 4.3 PagedAttention

**In one line:** PagedAttention stores the KV cache in small fixed-size blocks (pages) that need not be contiguous, like OS virtual memory, so memory is not wasted on reserved-but-unused space.

**Analogy:** Virtual memory paging in an operating system, or a database buffer pool with fixed-size pages, instead of `malloc`-ing one giant contiguous array per user sized for the worst case.

**How it works:**
1. Older systems reserved a contiguous KV region per request sized for the maximum possible length (for example 4,096 tokens) even if the request only used 300. This causes **internal fragmentation** (reserved but unused) and **external fragmentation** (gaps between regions).
2. PagedAttention splits KV memory into blocks of, for example, 16 tokens each.
3. Each request has a **block table** mapping its logical token positions to physical blocks, like a page table.
4. Blocks are allocated on demand as the sequence grows. Waste is at most one partially filled block per sequence.
5. Blocks can be **shared** between requests (copy-on-write), which enables prefix caching and parallel sampling (n > 1, beam search) without duplicating the prompt's KV.
6. The attention kernel is modified to read K/V from these scattered blocks.

**Example:** 100 requests, max length 4,096, actual average length 800.
- Contiguous pre-allocation: reserve 409,600 token slots, use 80,000. About 80% wasted.
- Paged with 16-token blocks: allocate about 80,000 + up to 15 x 100 = 81,500 slots. Under 2% waste.
- The same GPU can now batch about 5x more requests. The vLLM paper (Kwon et al., 2023) reports existing systems wasting a large majority of KV memory and PagedAttention reducing waste to a few percent, which is the main source of its throughput gains.

**In production:**
- PagedAttention is now standard: vLLM introduced it, and SGLang, TensorRT-LLM and others use paged KV management.
- When the KV pool is full, the engine must **preempt** some requests (swap their KV to CPU or drop and recompute later). Frequent preemption shows up as latency spikes; monitor it.

### 4.4 Other KV-cache techniques worth knowing

- **FP8 KV cache:** store K/V in 1 byte instead of 2. Halves KV memory, usually small quality impact; validate with evals. In vLLM, `--kv-cache-dtype fp8`.
- **GQA / MQA / MLA:** architecture choices that reduce KV size at training time. MLA (multi-head latent attention, used in DeepSeek models) compresses K/V into a smaller latent vector.
- **Sliding window attention:** some models only attend to the last N tokens in some layers, capping KV per layer.
- **KV offload and tiered caching:** move cold KV blocks to CPU RAM or SSD and bring them back for reuse (useful for multi-turn chat and shared prefixes).

## 5. Batching

### 5.1 Static batching

**In one line:** Collect a fixed batch of requests, run them together until all finish, then start the next batch.

**Analogy:** A bus that waits until full, then drives the whole route; nobody can get on mid-route and everyone waits for the last passenger's stop.

**How it works:**
1. Wait for N requests.
2. Run prefill and decode for all of them together.
3. Short requests finish early but their slot sits idle until the longest one finishes.

**Example:** Batch of 8 requests, output lengths 20, 30, 40, 50, 60, 80, 100, 500 tokens. The batch runs 500 steps. Useful work = 880 token-steps out of 4,000 slots: 22% utilization.

**In production:** fine for offline jobs with similar lengths; bad for interactive LLM serving.

### 5.2 Dynamic batching

**In one line:** Batch whatever requests arrive within a short time window or up to a max size, then run that batch.

**How it works:**
1. Wait up to T ms (for example 10 ms) or until N requests arrive.
2. Run the batch to completion.
3. Common in classic model servers (for example NVIDIA Triton's dynamic batcher) for fixed-size models like classifiers and embedding models.

**Example:** Embedding service: batch up to 64 texts or 5 ms, whichever first. Great for embeddings because every item takes about the same time.

**In production:** works well for **embedding, reranker and classifier** models; for generative LLMs it still suffers from the "wait for the longest sequence" problem.

### 5.3 Continuous (in-flight) batching

**In one line:** The scheduler re-forms the batch at every decode step: finished requests leave immediately and new ones join immediately.

**Analogy:** A connection pool or an elevator that lets people on and off at every floor, instead of a bus that only runs full routes.

**How it works:**
1. The engine runs one iteration (one decode step for all running sequences).
2. After each iteration, it removes sequences that hit a stop condition and frees their KV blocks.
3. It admits waiting requests if KV memory allows, running their prefill (possibly in chunks) alongside others' decode.
4. The GPU stays full as long as there is demand. Introduced in the Orca paper (Yu et al., 2022) as iteration-level scheduling; called "in-flight batching" in TensorRT-LLM.

**Example:** Same 8 requests as 5.1. With continuous batching, when the 20-token request finishes, a new request takes its slot at step 21. Utilization approaches 100% under steady load. Throughput gains over static batching are commonly several-fold for mixed-length chat traffic (exact numbers depend on workload).

**In production:**
- Every modern LLM engine (vLLM, SGLang, TensorRT-LLM, TGI) does continuous batching. If you write your own FastAPI + Hugging Face `generate()` server, you do not get it, and throughput will be poor.
- Key knobs: max concurrent sequences (vLLM `--max-num-seqs`), max tokens per step (`--max-num-batched-tokens`).

### 5.4 Chunked prefill

**In one line:** Split a long prompt's prefill into chunks and mix them into decode steps so one big prompt does not freeze everyone else's streaming.

**How it works:**
1. A 30,000-token prompt arrives. Without chunking, one iteration processes all of it, and every decoding user's next token waits for that iteration.
2. With chunked prefill, the engine processes, say, 2,048 prompt tokens per step together with decode tokens of other users.
3. Decode latency stays smooth; the long prompt's TTFT goes up a bit.

**Example:** Without chunking, ITL p99 for chat users jumps from 25 ms to 900 ms whenever a big document is summarized. With chunked prefill, ITL p99 stays around 40-60 ms.

**In production:**
- Enabled by default in recent vLLM versions for many configurations; check your engine's docs and tune the chunk size (token budget per step).
- Trade-off: smaller chunks = smoother decode, slightly slower prefill.

## 6. Prefix caching (prompt caching)

**In one line:** If many requests start with the same tokens (system prompt, tool definitions, a shared document), compute that prefix's KV cache once and reuse it.

**Analogy:** A shared read-only cache entry, like caching a compiled query plan or a common SQL subquery result that every request uses.

**How it works:**
1. The engine hashes blocks of prompt tokens (for example every 16-token block, chained with the hash of previous blocks).
2. When a new request's prefix matches cached blocks, it reuses them and only prefills the new suffix.
3. Cached blocks are kept in GPU memory while space allows and evicted with LRU-like policies.
4. The prefix must match **exactly**, token for token, from the very start. One changed character early in the prompt breaks the cache for everything after it.
5. SGLang's **RadixAttention** stores prefixes in a radix tree, which makes sharing among many branching prompts (multi-turn chat, agents, few-shot variants) efficient.

**Example:** Agent with a 6,000-token system prompt + tool definitions, plus a 300-token user turn.
- Without caching: prefill 6,300 tokens per request.
- With caching: prefill 300 tokens. Prefill work drops by about 95%, and TTFT drops accordingly (for example from 400 ms to 60 ms, illustrative).

**In production:**
- Self-hosted: vLLM `--enable-prefix-caching` (enabled by default in recent versions; check docs). Use KV-aware routing so requests with the same prefix land on the same replica.
- API providers offer **prompt caching** with discounted pricing for cached input tokens and sometimes lower latency. Some cache automatically, some require explicit cache markers, and minimum prefix lengths and TTLs apply. Check each provider's current docs and pricing.
- Design prompts for caching: **static content first** (system prompt, tools, few-shot examples, documents), **dynamic content last** (user question, timestamp). Never put `current time: 10:14:03` at the top of the prompt.

## 7. Quantization

### 7.1 What quantization is

**In one line:** Quantization stores weights (and sometimes activations and KV cache) in fewer bits, such as 8 or 4 instead of 16, to save memory and bandwidth.

**Analogy:** Storing prices as `int` cents with a shared scale instead of `double`. You lose a tiny bit of precision but save a lot of space and speed up every read.

**How it works:**
1. Take a group of weights (for example 128 values). Find a scale (and maybe a zero point) so they map onto a small integer range, such as -8..7 for INT4.
2. Store the small integers plus the scale per group.
3. At inference, kernels de-quantize on the fly (weight-only quantization) or compute directly in low precision (W8A8, FP8 matmuls on supporting GPUs).
4. Since decode is memory-bound, reading half as many bytes per token can give close to 2x faster decode, plus room for more KV cache.

**Example:** 70B model.
- BF16: 140 GB, needs 2 x 80 GB GPUs minimum, realistically 4 with KV room.
- FP8: 70 GB, fits on 1 x 80 GB GPU with a small KV pool, or comfortably on 2.
- INT4 (AWQ/GPTQ): about 35-40 GB, fits on one 48 GB GPU (L40S class) with a modest KV pool.

**In production:**
- Quantization is usually the single biggest cost lever for self-hosting.
- Always re-run your own eval suite on the quantized model. Generic benchmark scores can hide drops on your specific tasks (code, math, non-English, long context, strict JSON).

### 7.2 Number formats: FP8, INT8, INT4

| Format | Bytes/param | Typical use | Quality risk |
|---|---|---|---|
| FP16 / BF16 | 2 | Default for serving; BF16 is standard for training | Baseline |
| FP8 (E4M3 / E5M2) | 1 | Weights + activations on GPUs with FP8 support (Hopper, Ada, Blackwell); KV cache | Usually very small |
| INT8 (W8A8 or W8A16) | 1 | Older GPUs, CPUs; SmoothQuant-style W8A8 | Small |
| INT4 (weight-only, W4A16) | 0.5 | Fit big models on fewer or smaller GPUs; local inference | Small to noticeable; task-dependent |
| 2-3 bit | <0.5 | Experiments, very constrained devices | Often significant |

- **W8A16** means 8-bit weights, 16-bit activations. **W8A8** means both are 8-bit, so matmuls can run in 8-bit hardware too.
- FP8 keeps a floating-point shape (exponent + mantissa), so it handles outliers better than INT8 at the same size. Blackwell-generation GPUs add FP4 formats; check current support in your engine.

### 7.3 Methods and file formats: GPTQ, AWQ, GGUF

**GPTQ (post-training quantization):**
- Quantizes weights layer by layer using a small calibration dataset, adjusting remaining weights to compensate for rounding error (uses second-order information).
- Common for 4-bit GPU serving. Supported by vLLM, TGI and others.

**AWQ (activation-aware weight quantization):**
- Observes that a small fraction of weight channels matter much more (those multiplied by large activations). Scales those channels to protect them before quantizing.
- Also 4-bit, fast to apply, good quality; widely supported in vLLM and TensorRT-LLM.

**GGUF:**
- A **file format** (not an algorithm) used by llama.cpp and Ollama. Holds the model plus metadata and supports many quantization types, such as `Q8_0`, `Q5_K_M`, `Q4_K_M`.
- Designed for CPU, Apple Silicon and consumer GPUs; supports partial GPU offload of layers.
- `Q4_K_M` is a popular quality/size balance for local use.

**Others you may hear:** bitsandbytes NF4 (used in QLoRA fine-tuning, see [Module 08](08-fine-tuning-and-model-adaptation.md)), SmoothQuant (W8A8), and NVIDIA's ModelOpt / LLM Compressor tooling for producing FP8 checkpoints.

**Example decision:**
- Production on H100: FP8 weights + FP8 KV cache, validated with evals.
- Production on A100 (no native FP8 matmuls): AWQ or GPTQ INT4, or INT8.
- Developer laptop: GGUF `Q4_K_M` via Ollama.

**In production:**
- Prefer official or well-known quantized checkpoints, and pin their exact revision.
- Quantization speeds up decode most at small and medium batch sizes; at very large batches, de-quantization overhead in weight-only schemes can reduce the gain. Benchmark at your real concurrency.

### 7.4 Quality vs memory trade-offs

- Bigger model in 4-bit often beats a smaller model in 16-bit at the same memory (for example a 4-bit 70B vs FP16 13B), but verify on your tasks.
- Sensitive areas: long-context reasoning, math, code, structured output, rare languages.
- Measure: your task eval score, JSON-valid rate, refusal rate, and a side-by-side human review on a sample.
- Rule: quantize, eval, compare cost per successful task, then decide. Do not decide by perplexity alone.

## 8. Speculative decoding

**In one line:** A cheap "draft" proposes several next tokens, and the big model verifies them all in one forward pass, accepting the ones it agrees with, so you get multiple tokens per expensive step without changing the output distribution.

**Analogy:** A junior engineer writes five lines of code; the senior reviews all five at once and accepts the first three that are right, rewriting from the fourth. Reviewing is much faster than writing every line yourself.

**How it works:**
1. A draft mechanism proposes k tokens (for example k = 4).
2. The target (big) model runs one forward pass over those k tokens in parallel, like a mini-prefill. Because decode is memory-bound, checking 4 tokens costs about the same as generating 1.
3. Using a rejection-sampling rule, it accepts the longest prefix of draft tokens consistent with its own distribution, and samples one corrected token at the first rejection.
4. With correct implementation, the output distribution is the same as the target model alone (Leviathan et al., 2023; Chen et al., 2023). It is a pure speed optimization.
5. Speedup depends on the **acceptance rate**: how often the draft guesses right.

**Draft options:**
- **Draft model:** a small model from the same family (for example a 1B draft for a 70B target) sharing the tokenizer.
- **Medusa:** adds extra prediction heads on top of the target model that guess tokens at positions +2, +3, ... No separate model.
- **EAGLE (and later versions):** a small draft head that predicts using the target model's internal features, usually with higher acceptance than plain draft models.
- **N-gram / prompt lookup:** copy candidate tokens from the prompt. Great for tasks that echo input (code editing, RAG with quotations, summarization).

**Example:** k = 4, average 2.5 tokens accepted per verification step (plus the corrected one) and the draft costs about 10% of a target step. Target steps for 300 tokens drop from 300 to about 300 / 3.5 ≈ 86, plus draft overhead. A real speedup of around 2-3x on per-user decode latency is commonly reported, but measure for your workload.

**In production:**
- Helps most at **low to moderate batch sizes** where the GPU has spare compute. At high batch the GPU is already compute-busy and gains shrink or turn negative.
- Acceptance rate varies by task: high for code and templated text, lower for creative writing at high temperature.
- Supported in vLLM, SGLang and TensorRT-LLM; configuration flags change often, check the docs.

## 9. FlashAttention

**In one line:** FlashAttention computes exact attention in tiles that stay in fast on-chip memory (SRAM), avoiding writing the huge N x N attention matrix to slow GPU memory (HBM).

**Analogy:** Instead of materializing a giant temp table for a join and writing it to disk, you stream through the data in blocks that fit in L1/L2 cache and keep running aggregates.

**How it works:**
1. Standard attention computes `S = Q K^T` (an N x N matrix), writes it to HBM, applies softmax, writes again, multiplies by V. For N = 32K tokens that is a billion entries per head, all memory traffic.
2. FlashAttention splits Q, K, V into blocks, loads a block into SRAM, computes partial scores, and uses an **online softmax** (tracking running max and sum) to combine blocks correctly.
3. The N x N matrix is never stored. Memory use becomes linear in sequence length, and HBM reads/writes drop a lot.
4. The result is mathematically exact (not an approximation).
5. Versions: FlashAttention-2 improved parallelism; FlashAttention-3 targets Hopper features including FP8. Decode-specific variants (for example FlashDecoding, FlashInfer kernels) split long KV across many GPU blocks.

**Example:** Prefill of a 16K-token prompt. Naive attention would need to store a 16K x 16K score matrix per head: 268 million values, about 0.5 GB in FP16 per head per layer at once. FlashAttention keeps only small tiles in SRAM, so memory stays manageable and prefill runs several times faster at long context (exact speedup depends on GPU and sequence length).

**In production:** you rarely call it directly; vLLM, SGLang, TensorRT-LLM and PyTorch (`scaled_dot_product_attention`) pick optimized attention kernels automatically. It matters when you choose GPUs and engine versions, because newer kernels often need newer GPU architectures and CUDA versions.

## 10. Parallelism for serving big models

### 10.1 Tensor, pipeline, data and expert parallelism

**In one line:** When a model does not fit (or is too slow) on one GPU, split it: tensor parallelism splits each layer across GPUs, pipeline parallelism splits layers into stages, data parallelism runs full replicas, and expert parallelism spreads MoE experts across GPUs.

**Analogy:** Tensor parallelism is like sharding one big table across nodes and querying all shards for every request (needs fast network). Pipeline parallelism is like an assembly line of microservices, each owning some steps. Data parallelism is plain horizontal scaling with replicas behind a load balancer.

**How it works:**
1. **Tensor parallelism (TP):** each weight matrix is split column- or row-wise across N GPUs. Every layer needs an all-reduce between GPUs. Needs very high bandwidth (NVLink within a node). Reduces latency and memory per GPU. Typical: TP=2, 4 or 8 inside one server.
2. **Pipeline parallelism (PP):** layers 1-40 on GPU group A, 41-80 on group B. Less communication (only activations between stages) so it can span nodes, but adds pipeline bubbles and does not reduce per-token latency.
3. **Data parallelism (DP):** multiple independent replicas, each holding the full (possibly TP-sharded) model. Scales throughput linearly. This is what your autoscaler adds.
4. **Expert parallelism (EP):** in MoE models, different experts live on different GPUs; tokens are sent to the GPUs holding their chosen experts (all-to-all communication).

**Example:** Serving a 70B FP16 model on one 8 x H100 server.
- Option A: TP=8, one replica. Lowest latency per token, but all 8 GPUs serve one batch.
- Option B: TP=4 x DP=2. Two replicas of 4 GPUs. Usually better total throughput, slightly higher per-token latency.
- Option C: FP8 weights, TP=2 x DP=4. Four replicas. Often the best cost-throughput, if FP8 quality is acceptable.

**In production:**
- Rule: use the **smallest TP that fits the model plus a healthy KV pool**, then scale out with replicas. More TP = more communication overhead per token.
- Never run TP across nodes over ordinary Ethernet; use PP or keep TP inside an NVLink domain. Multi-node needs InfiniBand or RoCE-class networking.

### 10.2 MoE serving considerations

**In one line:** Mixture-of-Experts models only activate a few experts per token, so compute per token is small but **all experts must be in memory**.

**How it works:**
1. Each MoE layer has many expert feed-forward networks plus a router that picks the top-k (for example 2 of 8) per token.
2. Memory scales with **total** parameters; compute and bandwidth per token scale with **active** parameters.
3. Example from public model cards: Mixtral 8x7B has about 47B total and about 13B active parameters; DeepSeek-V3 has 671B total and 37B active.

**Example:** Mixtral 8x7B in FP16 needs about 94 GB just for weights (47B x 2) even though per-token compute is like a 13B dense model. So it needs 2 x 80 GB GPUs for memory, but decodes faster than a 47B dense model would.

**In production:**
- MoE shines at high batch sizes where many experts are busy; at batch 1 you pay memory for experts you are not using.
- Load imbalance: popular experts become hot spots. Engines use expert parallelism plus load-balancing tricks; very large MoE models are served across many GPUs or nodes with EP.
- Quantization is especially attractive for MoE because memory is the bottleneck.

## 11. Disaggregated prefill and decode

**In one line:** Run prefill and decode on separate GPU pools, because one is compute-bound and the other is memory-bound, and they interfere when mixed.

**Analogy:** CQRS or separating OLTP and OLAP workloads: different access patterns get different infrastructure so they stop hurting each other.

**How it works:**
1. A prefill worker processes the prompt and produces the KV cache.
2. The KV cache is transferred over a fast interconnect (NVLink, InfiniBand/RDMA) to a decode worker.
3. The decode worker streams tokens.
4. Each pool can be sized and tuned separately: prefill pool for TTFT (maybe higher TP), decode pool for TPOT and large batches.

**Example:** A RAG service with 8K-token prompts and 200-token answers. Prefill is heavy. Mixed serving causes decode stutters. Splitting into 3 prefill GPUs and 5 decode GPUs (illustrative ratio) gives stable ITL and better goodput at the same GPU count, as described in research such as DistServe and Splitwise.

**In production:**
- Worth it at large scale with long prompts and strict SLOs. Adds complexity: KV transfer, two pools to scale, more failure modes.
- Implementations: NVIDIA Dynamo, llm-d (Kubernetes-native), and disaggregation features in vLLM and SGLang. These are evolving fast; check current maturity.
- For most teams, chunked prefill + prefix caching on regular replicas is enough.

## 12. Serving engines and how to choose

### 12.1 The main engines

**vLLM**
- Open source, originated at UC Berkeley. PagedAttention, continuous batching, prefix caching, speculative decoding, quantization (FP8, AWQ, GPTQ and more), TP/PP/EP, multi-LoRA serving.
- OpenAI-compatible server out of the box (`vllm serve <model>`). Huge model support, large community. The default choice for most teams.

**SGLang**
- Open source. RadixAttention for aggressive prefix reuse, fast structured (JSON/grammar) decoding, strong performance on multi-turn, agentic and shared-prefix workloads, good large-MoE support.
- OpenAI-compatible server. A strong alternative to vLLM; benchmark both on your workload.

**TensorRT-LLM**
- NVIDIA's library that builds optimized engines for NVIDIA GPUs (custom kernels, in-flight batching, FP8/FP4, speculative decoding).
- Often the highest raw performance on NVIDIA hardware, at the cost of more complex build steps and NVIDIA lock-in. Typically served via Triton or NIM.

**Hugging Face TGI (Text Generation Inference)**
- Rust/Python server with continuous batching, used in Hugging Face Inference Endpoints. Easy if you live in the HF ecosystem. Check its current maintenance status and roadmap before choosing it for new projects.

**NVIDIA Triton Inference Server and NIM**
- **Triton:** general model server (any framework: TensorRT, PyTorch, ONNX, Python, plus TensorRT-LLM and vLLM backends). Dynamic batching, model ensembles, metrics. Great for mixed fleets (LLM + embeddings + classic ML).
- **NIM (NVIDIA Inference Microservices):** prebuilt, optimized containers per model with an OpenAI-compatible API. Fast path to production on NVIDIA; licensing is part of NVIDIA AI Enterprise, check terms.

**Ollama and llama.cpp (local and edge)**
- **llama.cpp:** C/C++ inference for CPUs, Apple Silicon (Metal), consumer GPUs; GGUF format; `llama-server` gives an OpenAI-compatible endpoint.
- **Ollama:** developer-friendly wrapper around llama.cpp-style inference: `ollama run llama3.1`, model library, OpenAI-compatible API at `http://localhost:11434/v1`.
- Great for laptops, prototypes, offline demos, small internal tools. Not designed for high-concurrency production serving.

### 12.2 How to choose

| Need | Good default |
|---|---|
| General self-hosted production on GPUs | vLLM |
| Heavy prefix sharing, agents, structured output, large MoE | SGLang (benchmark vs vLLM) |
| Max performance on NVIDIA, team can handle build complexity | TensorRT-LLM (via Triton or NIM) |
| Enterprise support, prebuilt containers | NVIDIA NIM, or a managed endpoint |
| Mixed model types in one server (LLM + CV + tabular) | Triton |
| Laptop, offline, edge, quick demos | Ollama / llama.cpp |
| No GPU ops team at all | Managed API or managed endpoints (Bedrock, Vertex AI, Azure AI, HF Endpoints, Together, Fireworks and others) |

- Decide with a benchmark on **your** prompt/output length distribution and SLO, not on blog charts.
- Also weigh: model support on day one of a new release, quantization formats supported, LoRA adapter serving, observability (Prometheus metrics), and community activity.

### 12.3 OpenAI-compatible endpoints

**In one line:** Most engines expose the same HTTP API shape as OpenAI (`/v1/chat/completions`, `/v1/completions`, `/v1/embeddings`, `/v1/models`), so clients can switch backends by changing a base URL.

**Analogy:** Like JDBC: one interface, many drivers. Or like S3-compatible object stores.

**How it works:**
1. Server accepts OpenAI-format JSON (messages, temperature, max_tokens, stream, tools).
2. Streaming uses Server-Sent Events: lines of `data: {json chunk}` ending with `data: [DONE]`.
3. Clients (OpenAI SDKs, LangChain, Spring AI, LangChain4j, LiteLLM) just point `base_url` at your server.

**Example:**

```python
from openai import OpenAI

client = OpenAI(base_url="http://vllm.internal:8000/v1", api_key="not-needed")
resp = client.chat.completions.create(
    model="meta-llama/Llama-3.1-8B-Instruct",
    messages=[{"role": "user", "content": "Explain KV cache in one sentence."}],
    max_tokens=60,
)
print(resp.choices[0].message.content)
```

**In production:**
- "Compatible" is not "identical". Tool calling, JSON mode, logprobs and newer API features differ by engine and model. Contract-test the features you rely on.
- Put an LLM gateway in front ([Module 15](15-llmops-and-production-architecture.md)) so apps do not hard-code engine URLs.

## 13. GPU choices and sizing

### 13.1 GPU classes at concept level

Approximate public specs; always check the current vendor datasheet, because variants (SXM vs PCIe vs NVL) differ.

| GPU | Memory | Approx. bandwidth | Typical role |
|---|---|---|---|
| H100 (SXM) | 80 GB HBM3 | ~3.35 TB/s | Mainstream for large-model serving and training; FP8 |
| H200 | 141 GB HBM3e | ~4.8 TB/s | Same compute class as H100, more memory and bandwidth: bigger models / longer context per GPU |
| B200 (Blackwell) | ~180-192 GB HBM3e | ~8 TB/s | Newest generation; FP4/FP8; highest throughput per GPU |
| A100 | 40 or 80 GB HBM2e | ~1.5-2 TB/s | Previous generation; still widely available; no native FP8 |
| L40S | 48 GB GDDR6 | ~0.86 TB/s | Cost-effective inference for small and mid models (up to ~30B quantized), FP8 |
| L4 | 24 GB GDDR6 | ~0.3 TB/s | Cheap, low power; small models (7-8B quantized), embeddings, rerankers |
| Consumer (RTX 4090/5090 class) | 24-32 GB | ~1-1.8 TB/s | Dev, research, local; data-center licensing restrictions may apply |
| Apple Silicon (M-series) | Unified memory up to large sizes | Lower than HBM | Local inference with llama.cpp/MLX |

- Other accelerators exist (AMD MI300-series, Google TPU, AWS Inferentia/Trainium, Intel Gaudi). Engine support varies; vLLM supports several. Check current support.

### 13.2 Sizing guidance

**How it works:**
1. **Memory check:** weights + KV for target concurrency + 10-20% overhead (Section 3.4).
2. **Bandwidth check:** for decode speed per user at low batch, `bandwidth / bytes of weights read per step` is your ceiling.
3. **Throughput check:** benchmark tokens/s at your SLO on one replica; replicas needed = peak demand / per-replica goodput, plus headroom (for example 30%).
4. **Availability:** at least 2 replicas (N+1) for anything user-facing, ideally across zones.

**Example:** Peak demand 40 requests/s, average 300 output tokens, so 12,000 output tokens/s. One replica (8B FP8 on one H100, illustrative benchmark) delivers 3,000 output tokens/s at your SLO. Replicas = 12,000 / 3,000 = 4, plus 30% headroom = 5.2, so run 6 GPUs at peak, and scale down off-peak.

**Rough fit guide (FP16 unless noted, with moderate KV room):**
- 7-8B: 1 x L4 (quantized) or 1 x L40S / A100 / H100.
- 13-34B: 1 x 80 GB GPU (FP8 or INT4) or 2 x GPUs in FP16.
- 70B: 2-4 x 80 GB GPUs in FP16; 1-2 x 80 GB in FP8; 1 x H200 in FP8 with good KV room.
- 400B+ dense or large MoE: a full 8-GPU node or multiple nodes.

**In production:**
- GPU availability and quota are real constraints; reserve capacity early for launches.
- Track **GPU utilization**, **KV usage**, **tokens/s per GPU** and **cost per million tokens** per pool.

## 14. Autoscaling LLM serving on Kubernetes

### 14.1 What to scale on

**In one line:** Scale LLM replicas on inference-specific signals (queue depth, KV-cache utilization, in-flight requests, TTFT), not on CPU usage.

**Analogy:** You scale Kafka consumers on consumer lag, not on CPU. LLM servers are the same: waiting requests are the "lag".

**How it works:**
1. CPU is irrelevant (the GPU does the work) and GPU utilization % is misleading (it can read near 100% even when there is spare batch capacity).
2. Better signals from the engine's Prometheus endpoint:
   - **Waiting requests** (vLLM exposes a gauge such as `vllm:num_requests_waiting`). Scale up when it stays above 0 for a while.
   - **KV-cache utilization** near 90%+ means preemptions are coming.
   - **Running requests per replica** versus your benchmarked sweet spot.
   - **p95 TTFT** as an SLO-based signal (lagging but user-centric).
3. Use **KEDA** with a Prometheus scaler or HPA with custom metrics (Prometheus Adapter) to act on these.
4. Add scale-down stabilization (for example 5-10 minutes) because adding a replica is slow and expensive; avoid flapping.

**Example (KEDA ScaledObject sketch):**

```yaml
apiVersion: keda.sh/v1alpha1
kind: ScaledObject
metadata:
  name: llama-8b-scaler
spec:
  scaleTargetRef:
    name: llama-8b-vllm          # Deployment running vLLM
  minReplicaCount: 2
  maxReplicaCount: 12
  cooldownPeriod: 600
  triggers:
    - type: prometheus
      metadata:
        serverAddress: http://prometheus.monitoring:9090
        query: sum(vllm:num_requests_waiting{model_name="llama-8b"})
        threshold: "5"            # target waiting requests per replica
```

**In production:**
- Combine with request-level routing that knows replica load and cached prefixes. The Kubernetes **Gateway API Inference Extension** and projects like llm-d add model-aware and KV-cache-aware load balancing; plain round-robin wastes prefix caches.
- Separate pools per model and per traffic class (interactive vs batch).

### 14.2 KServe and serving platforms

**In one line:** KServe is a Kubernetes-native model serving platform; you declare an `InferenceService` and it handles deployment, routing, autoscaling and canaries.

**How it works:**
1. You define an `InferenceService` with the model location and a runtime (KServe has a Hugging Face runtime that can use vLLM as the backend, or you plug in a custom container).
2. In **serverless mode** (with Knative), it supports request-based autoscaling and **scale-to-zero**.
3. In **raw deployment mode**, it uses standard Deployments and HPA/KEDA; no Knative dependency.
4. Supports canary rollouts (send a percentage of traffic to a new model version).

**Example (field names and runtime args vary by KServe version; check its docs):**

```yaml
apiVersion: serving.kserve.io/v1beta1
kind: InferenceService
metadata:
  name: llama-8b
spec:
  predictor:
    minReplicas: 1
    maxReplicas: 6
    model:
      modelFormat:
        name: huggingface
      args:
        - --model_name=llama-8b
        - --model_id=meta-llama/Llama-3.1-8B-Instruct
      resources:
        limits:
          nvidia.com/gpu: "1"
```

**In production:**
- Alternatives: Ray Serve, NVIDIA NIM Operator, cloud-managed endpoints (SageMaker, Vertex AI, Azure ML), or plain Deployments + KEDA.

### 14.3 Cold starts, model load time and scale-to-zero

**In one line:** A new LLM replica can take minutes to become ready because it needs a GPU node, a big container image and tens to hundreds of GB of weights loaded into GPU memory.

**How it works (cold-start stages, illustrative timings):**
1. GPU node provisioning by the cluster autoscaler: often minutes, longer if GPUs are scarce.
2. Pull container image (CUDA + engine, often 5-15 GB).
3. Download weights: 16 GB for 8B FP16, 140 GB for 70B FP16. At 1 GB/s that is 16 s vs 140 s; from the public internet it can be much slower.
4. Load weights into GPU, compile CUDA graphs, warm up: tens of seconds.
5. Readiness probe passes; traffic starts.

**Example:** 70B model, new node: about 4 min node + 1 min image + 2.5 min weights + 1 min load/warmup ≈ 8-9 minutes before serving. A traffic spike that lasts 5 minutes is over before the new replica helps.

**Ways to cut it:**
- Keep warm spare capacity (min replicas, over-provisioning with low-priority placeholder pods).
- Pre-pull images onto GPU nodes (DaemonSet, node image baking).
- Cache weights on local NVMe or a fast shared filesystem near the cluster; avoid downloading from the internet at startup.
- Use faster weight formats and loaders (safetensors, streaming loaders), and FP8 weights (half the bytes).
- Use readiness probes that check the model is actually loaded (for example `/health` plus a tiny test request).

**Scale-to-zero trade-offs:**
- Pro: no GPU cost when idle. Good for internal tools, dev/test, rare-use fine-tuned models.
- Con: first user after idle waits minutes. Unacceptable for customer-facing chat.
- Middle ground: scale to zero overnight on schedule, or route to a managed API when the self-hosted pool is cold, or use multi-LoRA serving (many fine-tunes on one warm base model).

**In production:**
- Readiness, liveness and startup probes need long timeouts for LLM pods; a too-short liveness probe kills pods mid-load in a restart loop.
- Set a `terminationGracePeriodSeconds` long enough to drain in-flight streams on scale-down.

## 15. API vs self-hosting: the cost model

### 15.1 The decision factors

**In one line:** Self-hosting wins on cost only when utilization is high and steady; APIs win on quality frontier, elasticity and zero ops. Data, latency and control requirements often decide before cost does.

**Factors:**
- **Quality:** frontier closed models may outperform open models on your hardest tasks. Measure with your eval set.
- **Cost:** API cost scales with tokens; self-hosting cost scales with GPU hours, whether used or not.
- **Utilization:** a GPU idle 70% of the time costs the same as a busy one.
- **Data and compliance:** data residency, no third-party processing, air-gapped environments. Note that cloud-hosted APIs (Azure OpenAI, Bedrock, Vertex) with private networking often satisfy this without self-hosting.
- **Latency and control:** self-hosting gives control over TTFT, model version pinning, fine-tuned weights, custom decoding.
- **Team cost:** GPU on-call, upgrades, security patches, capacity planning. Often 1-3 engineers worth of time.

### 15.2 Break-even analysis (worked example, illustrative numbers only)

All prices below are **illustrative placeholders** to show the method. Check current provider pricing and your cloud's GPU rates.

**Formula:**
- API cost/day = `input_tokens/day x input_price + output_tokens/day x output_price`.
- Self-host cost/day = `GPUs x hours x price_per_GPU_hour` + ops overhead/day.
- Capacity check: self-hosted output tokens/day = `per-GPU goodput (tokens/s) x 86,400 x GPUs`. Effective utilization = actual tokens / capacity.
- Break-even tokens/day ≈ self-host cost/day / blended API price per token.

**Workload:** an internal assistant. 50M input tokens/day, 10M output tokens/day. Traffic in business hours.

**Scenario A: compare with a small, cheap API model.**
- Illustrative API price: $0.50 per 1M input, $1.50 per 1M output.
- API cost/day = 50 x 0.50 + 10 x 1.50 = 25 + 15 = **$40/day** (about $1,200/month).
- Self-host an 8B-class model: 2 GPUs (for redundancy) at an illustrative $3/GPU-hour, 24 x 7 = 2 x 24 x 3 = **$144/day** (about $4,300/month), before engineer time.
- Capacity: illustrative 2,500 output tokens/s per GPU at SLO. 2 GPUs x 2,500 x 86,400 ≈ 432M output tokens/day. We use 10M. Utilization ≈ 2.3%.
- Verdict: API is far cheaper. Self-hosting would need about 3.6x more traffic just to match $144/day, and much more to pay for the ops team.

**Scenario B: compare with a frontier API model.**
- Illustrative API price: $3 per 1M input, $15 per 1M output.
- API cost/day = 50 x 3 + 10 x 15 = 150 + 150 = **$300/day** (about $9,000/month).
- Self-host a 70B-class open model in FP8 on 2 GPUs per replica, 2 replicas = 4 GPUs at $3/hr = **$288/day**.
- Roughly break-even on GPU cost alone, but you pay ops time on top, and you must prove the 70B model matches the frontier model's quality on your evals.
- Verdict: only worth it if quality is equal **and** traffic grows (say 3-5x) **or** compliance demands it.

**Scenario C: high, steady volume.**
- 2B input + 400M output tokens/day (for example a classification/extraction pipeline running 24x7) against the Scenario A small-model API prices: 2,000 x 0.50 + 400 x 1.50 = 1,000 + 600 = **$1,600/day**.
- Self-host: 8 GPUs at $3/hr = $576/day, plus prefix caching makes input tokens cheap. Utilization high.
- Verdict: self-hosting (or a reserved/provisioned-throughput deal with a provider) saves about $1,000/day, about $365K/year, enough to fund the ops effort.

**In production:**
- Include in the model: redundancy (N+1), off-peak waste or autoscaling savings, reserved vs on-demand GPU pricing, engineer time, eval and upgrade work, and egress.
- Also compare middle options: provider **batch APIs** (discounted for async work), **provisioned throughput** offerings, and **serverless open-model hosts** that charge per token for open models.
- Recompute every quarter. API prices tend to fall and new models shift the quality curve.

## 16. Edge and on-device inference

**In one line:** Running small models directly on phones, laptops, browsers or edge boxes for privacy, offline use and zero per-call cost.

**Analogy:** Like moving logic from a central service into a mobile app's local cache and SQLite: faster and private, but limited and harder to update.

**How it works:**
1. Use small models (roughly 1-8B parameters, or smaller task-specific models) heavily quantized (4-bit).
2. Runtimes: llama.cpp, Ollama, Apple MLX and Core ML, ONNX Runtime, MediaPipe/LiteRT on Android, WebGPU-based runtimes in the browser, and OS-provided on-device models on recent phones and PCs.
3. Device memory limits model size: a 3B model in 4-bit is about 1.5-2 GB of weights, plus KV cache.

**Example:** A field-service app summarizes technician notes offline with a 3B 4-bit model on a tablet. Hard questions are routed to a cloud model when online (hybrid routing).

**In production:**
- Pros: privacy, offline, no per-token cost, low network latency. Cons: weaker quality, device fragmentation, battery and thermal limits, model updates ship with app releases, harder to monitor.
- Common pattern: on-device for simple and private tasks, cloud for complex ones, with a router deciding.

## 17. Optimizing application-level latency

**In one line:** Most user-perceived latency wins come from the application, not the GPU: stream, use smaller models, send fewer tokens, run calls in parallel and cache.

**Analogy:** Same as web performance: compress payloads, parallelize independent calls, cache aggressively, and show something on screen early.

**How it works (ordered by usual impact):**
1. **Stream responses.** Perceived latency becomes TTFT instead of E2E. A 12 s answer feels fast if the first words appear in 0.5 s.
2. **Generate fewer output tokens.** Ask for concise answers, structured output, set `max_tokens`. Output tokens are the slowest and most expensive part.
3. **Use a smaller or faster model** where quality allows: route easy requests to a small model (see routing in [Module 15](15-llmops-and-production-architecture.md)).
4. **Shorten prompts.** Fewer RAG chunks with reranking, trim chat history, remove unused tools. Lower TTFT and cost.
5. **Make prompts cache-friendly.** Static prefix first; benefits from prefix/prompt caching.
6. **Parallelize independent calls.** Classification, retrieval and guardrail checks can run concurrently instead of sequentially (like `CompletableFuture.allOf`).
7. **Cache results.** Exact-match cache for repeated requests; **semantic cache** (embedding similarity) for near-duplicates, with care about wrong hits. See [Module 15](15-llmops-and-production-architecture.md).
8. **Reduce sequential LLM hops** in agents. Each hop adds TTFT + decode time. Combine steps or use deterministic code where possible.
9. **Speculative and predicted outputs** for edit-style tasks where most of the output is known.
10. **Infrastructure:** keep the model close to users (region), keep connections warm (HTTP keep-alive, connection pooling), avoid buffering proxies that break streaming.

**Example:** A support bot takes 9.5 s end to end.
- Before: sequential guardrail (0.8 s) -> query rewrite (1.2 s) -> retrieval (0.3 s) -> generate 600 tokens with a large model (TTFT 1.2 s + 600 x 10 ms = 7.2 s). Total about 9.5 s, nothing visible until the end.
- After: guardrail runs in parallel with rewrite + retrieval (saves 0.8 s); rewrite moved to a small model (0.4 s); answer limited to about 250 tokens; streaming on.
- Result: first visible token at about 0.4 + 0.3 + 1.2 ≈ 1.9 s, complete answer at about 1.9 + 2.5 ≈ 4.4 s.

**In production:** measure each stage with tracing ([Module 13](13-evaluation-and-observability.md)) before optimizing. Teams often blame the model while 40% of the time is spent in sequential pre-processing.

## How it works in production

A realistic self-hosted serving setup for a company running an internal assistant and a customer-facing RAG bot:

```mermaid
flowchart LR
    APP["Apps (chat, RAG, agents)"] --> LGW["LLM gateway (auth, quotas, routing)"]
    LGW -->|"hard tasks"| API["Managed frontier API"]
    LGW -->|"most traffic"| IGW["Inference gateway (KV/prefix-aware LB)"]
    IGW --> P1["Pool A: 8B FP8, vLLM, 3-10 replicas, 1 GPU each"]
    IGW --> P2["Pool B: 70B FP8, vLLM TP=2, 2-4 replicas"]
    IGW --> P3["Pool C: embeddings + reranker, Triton"]
    P1 --> PROM["Prometheus: TTFT, ITL, waiting, KV usage"]
    P2 --> PROM
    PROM --> KEDA["KEDA autoscaler"]
    KEDA --> P1
    KEDA --> P2
    S3["Weights cache (NVMe / fast shared FS)"] --> P1
    S3 --> P2
```

**Components and numbers (illustrative):**
- **LLM gateway** decides per request: small self-hosted model, big self-hosted model, or frontier API. Around 70-80% of traffic often goes to the small pool after routing is tuned.
- **Pool A (8B FP8):** each replica on one H100-class GPU, `max_model_len` 16K, prefix caching on. Benchmarked goodput (say 2,500 output tokens/s at p95 TTFT < 1 s) sets the per-replica target. Min 3 replicas across 2 zones.
- **Pool B (70B FP8, TP=2):** used for complex requests. Min 2 replicas.
- **Pool C:** embeddings and reranker with dynamic batching on cheaper GPUs (L4/L40S class).
- **Weights** are cached close to the cluster so a new replica loads in a couple of minutes instead of pulling from the internet.
- **Autoscaling:** KEDA on waiting requests and KV usage; scale-down cooldown 10 minutes; nightly scheduled scale-down for internal-only pools.

**Dashboards every team should have:**
- p50/p95/p99 TTFT and ITL per model, split by prompt-length bucket.
- Output tokens/s per GPU, requests running and waiting, KV-cache usage %, preemptions.
- Error rates (OOM, timeouts, 5xx), replica count, GPU memory used.
- Cost per 1M tokens per pool and per consuming team.

**Failure modes and how teams handle them:**
- **KV cache full -> preemptions -> latency spikes.** Lower `max-num-seqs`, cap `max_model_len`, add replicas, use FP8 KV cache.
- **One long-prompt tenant hurts everyone.** Chunked prefill, per-tenant token rate limits at the gateway, separate pool for long-document jobs.
- **Spike faster than scale-up.** Keep headroom, overflow to a managed API through the gateway's fallback.
- **GPU node failure / Xid errors.** Multiple replicas across nodes and zones, health checks that send a real tiny inference request, automatic node cordon.
- **New model version regresses quality.** Canary through the gateway with eval gates before full rollout ([Module 15](15-llmops-and-production-architecture.md)).
- **Engine upgrade breaks a feature** (tool-call parsing, a quantization format). Pin engine image versions; run contract tests in CI before upgrading.

## Common mistakes and anti-patterns

- **Serving with a plain `transformers.generate()` loop behind Flask.** No continuous batching or paged KV; throughput is a small fraction of what a real engine gives. Use vLLM/SGLang/TGI/TensorRT-LLM.
- **Sizing GPUs by weights only.** The model loads, then supports 3 users. Always compute KV cache for target concurrency and context.
- **Setting `max_model_len` to the model's maximum "because we can".** Kills concurrency and invites OOM. Set it to what the product needs.
- **Quoting peak throughput as capacity.** At that load TTFT is unusable. Plan with goodput at your SLO.
- **Autoscaling on CPU or GPU utilization %.** Neither reflects queueing. Use waiting requests, KV usage, TTFT.
- **Liveness probes with short timeouts on LLM pods.** Pods get killed during model load and never come up. Use startup probes with long thresholds.
- **Putting dynamic data (timestamps, user IDs) at the start of prompts.** Breaks prefix and provider prompt caching. Static first, dynamic last.
- **Quantizing without evals.** Generic benchmarks look fine; your JSON extraction breaks. Eval before rollout.
- **Over-sharding (TP=8 for a model that fits on 2 GPUs).** Communication overhead and fewer replicas. Use the smallest TP that fits, then replicate.
- **Self-hosting at 5% utilization to "save money".** Do the break-even math; include engineer time.
- **Ignoring output length.** Teams optimize the GPU while the prompt invites 1,000-token answers. Limit and shape output first.
- **Round-robin load balancing across replicas with prefix caching.** Each replica re-computes the same prefixes. Use prefix/KV-aware routing or session affinity.

## Tech lead lens

**Decisions you will own:**
- **API vs managed endpoint vs self-host**, per use case, backed by an eval set and a cost model you refresh quarterly.
- **Model size and precision:** the smallest model and the lowest precision that pass your quality bar, measured as cost per successful task.
- **Engine and GPU class:** default to vLLM on mainstream NVIDIA GPUs unless a benchmark on your traffic says otherwise.
- **SLOs:** p95 TTFT, p95 TPOT, availability, and the max context you will support. These drive everything else.
- **Capacity strategy:** min replicas, headroom %, reserved vs on-demand GPUs, overflow to API.

**Build vs buy:**
- Buy (API) when traffic is small, spiky, or needs frontier quality; when the team lacks GPU ops skills.
- Build (self-host) when traffic is large and steady, data cannot leave your boundary, or you need fine-tuned or custom models with tight latency control.
- Hybrid is the common end state: gateway in front, self-hosted for bulk, API for hard or overflow cases.

**How to explain to stakeholders:**
- "Prompt length controls how long users wait for the first word; answer length controls how long the full answer takes; GPU memory controls how many users we can serve at once."
- "A GPU costs the same whether it is busy or idle; self-hosting only pays off if we keep it busy."
- "Quantization is like compressing images: much smaller and usually indistinguishable, but we verify with our own test set."

**What to measure:**
- TTFT/TPOT percentiles, goodput, tokens/s per GPU, KV usage, preemptions, cold-start time, cost per 1M tokens, cost per successful task, GPU utilization over the day.

## Hands-on lab

**Goal:** serve an open model with an OpenAI-compatible API, benchmark TTFT and throughput at different concurrency, and compute KV-cache memory for your config.

**Option A: vLLM on an NVIDIA GPU (Linux, 16 GB+ GPU memory).**

```bash
# Uses an ungated small model so no Hugging Face token is needed.
docker run --gpus all --rm -p 8000:8000 \
  -v ~/.cache/huggingface:/root/.cache/huggingface \
  vllm/vllm-openai:latest \
  --model Qwen/Qwen2.5-1.5B-Instruct \
  --max-model-len 8192 \
  --gpu-memory-utilization 0.85
```

- Watch the startup log: vLLM prints the memory used by weights and how much KV cache it allocated (number of blocks / tokens, and the maximum concurrency for `max-model-len`). Write those numbers down.
- Flag names change between versions; run `vllm serve --help` inside the container if a flag is rejected.

**Option B: Ollama (no GPU needed; Mac, Windows or Linux).**

```bash
ollama pull qwen2.5:1.5b
# Allow parallel requests so concurrency tests mean something.
OLLAMA_NUM_PARALLEL=8 ollama serve
# OpenAI-compatible base URL: http://localhost:11434/v1  model: qwen2.5:1.5b
```

**Step 1: smoke test.**

```bash
curl http://localhost:8000/v1/chat/completions \
  -H "Content-Type: application/json" \
  -d '{"model":"Qwen/Qwen2.5-1.5B-Instruct",
       "messages":[{"role":"user","content":"Say hello in 5 words."}],
       "max_tokens":20}'
```

**Step 2: benchmark script (`bench.py`).** Install with `pip install openai`.

```python
import asyncio, time, statistics, sys
from openai import AsyncOpenAI

BASE_URL = sys.argv[1] if len(sys.argv) > 1 else "http://localhost:8000/v1"
MODEL = sys.argv[2] if len(sys.argv) > 2 else "Qwen/Qwen2.5-1.5B-Instruct"
PROMPT = "Explain how a KV cache works in LLM inference. " * 20  # ~200 tokens
MAX_TOKENS = 200

client = AsyncOpenAI(base_url=BASE_URL, api_key="local")

async def one_request():
    start = time.perf_counter()
    ttft, chunks, usage_tokens = None, 0, None
    stream = await client.chat.completions.create(
        model=MODEL,
        messages=[{"role": "user", "content": PROMPT}],
        max_tokens=MAX_TOKENS,
        temperature=0.0,
        stream=True,
        stream_options={"include_usage": True},
    )
    async for event in stream:
        if event.usage:
            usage_tokens = event.usage.completion_tokens
        if event.choices and event.choices[0].delta.content:
            if ttft is None:
                ttft = time.perf_counter() - start
            chunks += 1
    total = time.perf_counter() - start
    out_tokens = usage_tokens or chunks
    tpot = (total - ttft) / max(out_tokens - 1, 1)
    return ttft, tpot, total, out_tokens

async def run(concurrency, requests_per_worker=4):
    async def worker():
        return [await one_request() for _ in range(requests_per_worker)]
    t0 = time.perf_counter()
    results = [r for batch in await asyncio.gather(*[worker() for _ in range(concurrency)]) for r in batch]
    wall = time.perf_counter() - t0
    ttfts = sorted(r[0] for r in results)
    tpots = [r[1] for r in results]
    tokens = sum(r[3] for r in results)
    p95 = ttfts[int(0.95 * (len(ttfts) - 1))]
    print(f"conc={concurrency:3d}  p50_TTFT={statistics.median(ttfts)*1000:7.0f}ms  "
          f"p95_TTFT={p95*1000:7.0f}ms  mean_TPOT={statistics.mean(tpots)*1000:6.1f}ms  "
          f"throughput={tokens/wall:8.0f} out_tok/s  req/s={len(results)/wall:5.2f}")

async def main():
    for c in [1, 4, 16, 32, 64]:
        await run(c)

asyncio.run(main())
```

Run it:

```bash
python bench.py http://localhost:8000/v1 Qwen/Qwen2.5-1.5B-Instruct
# Ollama: python bench.py http://localhost:11434/v1 qwen2.5:1.5b
```

**Step 3: compute KV-cache memory for your config (`kv_calc.py`).** Install with `pip install huggingface_hub`.

```python
import json, sys
from huggingface_hub import hf_hub_download

model_id = sys.argv[1] if len(sys.argv) > 1 else "Qwen/Qwen2.5-1.5B-Instruct"
seq_len, batch, kv_bytes = 8192, 32, 2  # FP16 KV cache

cfg = json.load(open(hf_hub_download(model_id, "config.json")))
layers = cfg["num_hidden_layers"]
heads = cfg["num_attention_heads"]
kv_heads = cfg.get("num_key_value_heads", heads)
head_dim = cfg.get("head_dim") or cfg["hidden_size"] // heads

per_token = 2 * layers * kv_heads * head_dim * kv_bytes
total = per_token * seq_len * batch
print(f"{model_id}: layers={layers} kv_heads={kv_heads} head_dim={head_dim}")
print(f"KV per token: {per_token/1024:.1f} KB")
print(f"KV per {seq_len}-token sequence: {per_token*seq_len/2**30:.2f} GiB")
print(f"KV for batch {batch}: {total/2**30:.2f} GiB")
```

- For Qwen2.5-1.5B-Instruct the public config has 28 layers, 2 KV heads and head_dim 128, so expect about 28 KB per token and about 0.22 GiB per 8K sequence. Compare with the KV capacity vLLM printed at startup and compute how many 8K sequences fit.

**Step 4: experiments (vLLM).**
1. Restart with `--max-model-len 2048` and note how the reported max concurrency changes.
2. Restart with `--kv-cache-dtype fp8` (on a supporting GPU) and compare KV capacity.
3. Make every request share a long identical system prompt and compare TTFT with prefix caching on vs off (`--no-enable-prefix-caching` in recent versions; check `--help`).

**Expected result:**
- A table where throughput rises steeply from concurrency 1 to 16-32, then flattens, while p95 TTFT stays low and then jumps once the server saturates. Identify the knee.
- TPOT rises gently with concurrency.
- On Ollama/CPU, absolute numbers are much lower and the knee comes earlier, which is the point: concurrency is where GPU engines shine.
- Your KV calculation should roughly match the engine's reported capacity (the engine reserves some memory for activations and overhead).

**Java equivalent:** Spring AI's OpenAI starter works against this server unchanged: set `spring.ai.openai.base-url` to `http://localhost:8000` (vLLM) or `http://localhost:11434` (Ollama), any non-empty API key, and the model name above. The [Module 15](15-llmops-and-production-architecture.md) lab builds a full streaming Spring Boot client with Resilience4j.

## Interview questions and answers

### Basic

**Q1. What are the prefill and decode phases of LLM inference?** `Basic`

<details><summary>Answer</summary>

- Prefill processes the whole prompt in one parallel pass and produces the first token; decode generates the remaining tokens one at a time.
- Prefill is compute-bound: many tokens share each weight read, so big matrix multiplies keep the GPU busy.
- Decode is memory-bandwidth-bound: each step reads all weights to produce one token per sequence.
- Both build and use the KV cache; prefill writes it for the prompt, decode appends one entry per step.
- Example: a 3,000-token prompt with a 300-token answer is 1 prefill pass plus 300 decode passes.

**What the interviewer looks for:** Clear understanding that the two phases have different bottlenecks and map to different metrics (TTFT vs TPOT).
**Likely follow-up:** "Which phase do output tokens affect?" Decode; that is why output tokens are slower and usually priced higher.

</details>

**Q2. What is the difference between TTFT and TPOT, and which matters more?** `Basic`

<details><summary>Answer</summary>

- TTFT (time to first token) is the wait until the first output token; TPOT (time per output token) is the average gap between subsequent tokens.
- TTFT = queueing + prefill + network; it grows with prompt length and load.
- TPOT depends on decode speed, model size, batch size and context length.
- `E2E ≈ TTFT + TPOT x (tokens - 1)`.
- Which matters depends on the use case: chat UIs with streaming care most about TTFT; agents and batch pipelines care about E2E and throughput.

**What the interviewer looks for:** Precise definitions, the formula, and tying metric choice to the product.
**Likely follow-up:** "What is ITL?" Inter-token latency, the per-gap distribution; its p99 reveals stutters that averages hide.

</details>

**Q3. How much GPU memory do you need to serve a 7B and a 70B model?** `Basic`

<details><summary>Answer</summary>

- Weights = params x bytes per param: 7B in FP16 ≈ 14 GB; 70B ≈ 140 GB. In FP8 halve that; INT4 roughly a quarter.
- Then add KV cache for your concurrency and context, plus about 10-20% for activations and overhead.
- So 7B FP16 fits one 24 GB GPU for light use, but an 80 GB GPU gives far more concurrency. 70B FP16 needs at least 2 x 80 GB GPUs, realistically 4 for a useful KV pool, or 1-2 GPUs in FP8.

**What the interviewer looks for:** The bytes-per-param rule plus the awareness that KV cache, not weights, limits concurrency.
**Likely follow-up:** "And the KV cache?" Give the formula `2 x layers x kv_heads x head_dim x seq_len x batch x bytes`.

</details>

**Q4. How does a KV cache speed up LLM inference?** `Basic`

<details><summary>Answer</summary>

- It stores the attention keys and values of earlier tokens so each new token does not recompute them.
- Past tokens' K and V never change in a causal model, so they can be computed once and reused.
- Each decode step computes K/V for only the new token and attends over the cache.
- Example: generating 500 tokens after a 2,000-token prompt processes about 2,500 token positions with a cache vs about 1.1 million without.
- Trade-off: it uses a lot of GPU memory that grows with context and concurrency, which limits batch size.

**What the interviewer looks for:** The memoization idea and the memory trade-off.
**Likely follow-up:** "How do engines manage that memory?" PagedAttention: fixed-size blocks with a block table, allocated on demand.

</details>

**Q5. What is quantization and why use it for serving?** `Basic`

<details><summary>Answer</summary>

- Quantization stores weights (and optionally activations/KV) in fewer bits, such as FP8, INT8 or INT4 instead of FP16.
- It cuts memory (fit bigger models on fewer GPUs, more room for KV cache) and speeds up memory-bound decode because fewer bytes are read per token.
- Example: 70B goes from 140 GB (FP16) to 70 GB (FP8) or about 35-40 GB (INT4).
- Trade-off: some quality loss, task-dependent; always validate with your own evals.

**What the interviewer looks for:** Memory and bandwidth reasoning, plus eval discipline.
**Likely follow-up:** "FP8 or INT4?" FP8 on GPUs that support it for near-lossless speedup; INT4 (AWQ/GPTQ) when memory is the hard limit.

</details>

**Q6. Why not just wrap Hugging Face `generate()` in a Flask/FastAPI app for production?** `Basic`

<details><summary>Answer</summary>

- Because you lose the features that make serving efficient: continuous batching, paged KV cache, prefix caching, optimized kernels, quantized kernels, streaming at scale and metrics.
- A naive server handles one request at a time or uses static batches, so the GPU is mostly idle while bandwidth-bound decode runs at batch 1.
- Dedicated engines (vLLM, SGLang, TensorRT-LLM, TGI) commonly deliver many times the throughput on the same GPU.
- They also give OpenAI-compatible APIs and Prometheus metrics out of the box.

**What the interviewer looks for:** Knowing that serving engine choice is a major cost lever, not a detail.
**Likely follow-up:** "When is a simple server fine?" Prototypes, very low traffic, or non-generative models like small classifiers.

</details>

### Intermediate

**Q7. Calculate the KV cache for Llama 3.1 70B at 32K context and batch 16.** `Intermediate`

<details><summary>Answer</summary>

- Formula: `2 x layers x kv_heads x head_dim x seq_len x batch x bytes`.
- Public config: 80 layers, 8 KV heads (GQA), head_dim 128. FP16 = 2 bytes.
- Per token: `2 x 80 x 8 x 128 x 2 = 327,680 bytes ≈ 320 KB`.
- Per 32K sequence: `320 KB x 32,768 ≈ 10 GiB`.
- Batch 16: about 160 GiB, more than the 140 GB of weights.
- With FP8 KV: about 80 GiB.
- Total FP16 deployment: 140 + 160 + overhead ≈ 320+ GB, so 8 x 80 GB GPUs, or quantize weights and KV to fit on 4.

**What the interviewer looks for:** Correct formula, use of KV heads (not attention heads), units, and a deployment conclusion.
**Likely follow-up:** "What would it be without GQA?" With 64 KV heads it is 8x larger, about 1,280 GiB (1.25 TiB), which is why GQA matters.

</details>

**Q8. What problem does PagedAttention solve?** `Intermediate`

<details><summary>Answer</summary>

- It removes KV-cache memory fragmentation by storing KV in fixed-size blocks (for example 16 tokens) mapped through a per-request block table, like OS virtual memory pages.
- Before, engines reserved contiguous memory for the maximum sequence length; most of it went unused (internal fragmentation) and gaps formed (external fragmentation).
- With paging, blocks are allocated on demand; waste is at most one partial block per sequence.
- Blocks can be shared copy-on-write, enabling prefix caching and parallel sampling without copying.
- Result: many more concurrent sequences per GPU, so much higher throughput.

**What the interviewer looks for:** The OS paging analogy, the fragmentation problem, and the link from memory efficiency to batch size to throughput.
**Likely follow-up:** "What happens when blocks run out?" The scheduler preempts sequences (swap to CPU or recompute later), which shows up as latency spikes.

</details>

**Q9. Compare static, dynamic and continuous batching.** `Intermediate`

<details><summary>Answer</summary>

- Static: fixed batch runs until the longest request finishes; short requests waste slots.
- Dynamic: batch whatever arrives within a time window or size limit, then run to completion. Great for fixed-cost models (embeddings, classifiers), still wasteful for generation.
- Continuous (in-flight): the batch is re-formed every decode step; finished sequences leave and new ones join immediately.
- Example: outputs of 20 to 500 tokens in a static batch of 8 use only 22% of slots; continuous batching keeps slots near fully used.
- All modern LLM engines use continuous batching, often with chunked prefill.

**What the interviewer looks for:** Understanding why variable output length breaks static batching.
**Likely follow-up:** "What does continuous batching cost?" More complex scheduling and memory management, and new requests' prefill can disturb decode unless chunked.

</details>

**Q10. How does prefix caching work, and how should you design prompts for it?** `Intermediate`

<details><summary>Answer</summary>

- The engine reuses the KV cache of an identical token prefix across requests, so only the new suffix needs prefill.
- Implemented by hashing KV blocks (vLLM) or a radix tree of prefixes (SGLang RadixAttention).
- Match must be exact from the first token; any change early invalidates everything after.
- Prompt design: static system prompt, tool definitions, few-shot examples and shared documents first; user-specific and time-varying content last.
- Example: a 6,000-token agent preamble plus a 300-token question drops prefill work by about 95%.
- In a cluster, route requests with the same prefix to the same replica (prefix-aware routing).

**What the interviewer looks for:** Exact-match constraint, prompt ordering, and routing awareness.
**Likely follow-up:** "Do API providers do this?" Yes, as prompt caching with discounted cached-input pricing; rules on minimum length and TTL differ by provider.

</details>

**Q11. What is goodput and why is it better than throughput for capacity planning?** `Intermediate`

<details><summary>Answer</summary>

- Goodput is the rate of requests (or tokens) completed within your latency SLOs (for example TTFT < 1 s and TPOT < 50 ms).
- Raw throughput keeps rising as you add concurrency, even while TTFT becomes terrible.
- Planning on peak throughput leads to under-provisioning and bad user experience.
- Example: 12 req/s at concurrency 64 with only 70% within SLO gives 8.4 req/s goodput; 8.8 req/s at concurrency 32 with 99% within SLO gives 8.7 req/s. The lower concurrency is better.

**What the interviewer looks for:** SLO-driven thinking instead of benchmark-chasing.
**Likely follow-up:** "How do you find the operating point?" Sweep concurrency with a realistic prompt/output distribution and pick the highest load that meets SLOs.

</details>

**Q12. GPTQ vs AWQ vs GGUF: what are they and when do you use each?** `Intermediate`

<details><summary>Answer</summary>

- GPTQ: post-training weight quantization layer by layer with a calibration set, compensating for rounding error. Common 4-bit format for GPU serving.
- AWQ: activation-aware; protects the small set of salient weight channels by scaling before quantizing. 4-bit, good quality, widely supported in vLLM/TensorRT-LLM.
- GGUF: a file format for llama.cpp/Ollama holding many quantization types (Q4_K_M, Q8_0, ...), aimed at CPUs, Apple Silicon and consumer GPUs.
- Use FP8 on modern data-center GPUs, AWQ/GPTQ INT4 when memory is tight on GPUs, GGUF for local and edge.

**What the interviewer looks for:** Knowing GGUF is a format, not an algorithm; matching method to hardware.
**Likely follow-up:** "How do you validate?" Run your task evals, JSON-validity rate and a human side-by-side before rollout.

</details>

**Q13. Why is decode memory-bandwidth-bound? Show with numbers.** `Intermediate`

<details><summary>Answer</summary>

- Each decode step must read all weights from HBM but does only about 2 FLOPs per weight per sequence.
- At batch 1 with FP16, that is about 1 FLOP per byte. An H100-class GPU's ridge point is roughly 300 FLOPs/byte (about 989 TFLOPS / 3.35 TB/s, approximate specs).
- So compute units idle; time per step ≈ bytes read / bandwidth. 8B FP16: 16 GB / 3.35 TB/s ≈ 4.8 ms, a ceiling of about 210 tokens/s per sequence.
- Batching B sequences reuses each weight read B times, so aggregate throughput rises nearly linearly until compute or KV memory limits.

**What the interviewer looks for:** Arithmetic intensity reasoning and the link to batching and quantization.
**Likely follow-up:** "So which GPU spec matters most for decode?" Memory bandwidth and capacity, then compute.

</details>

**Q14. What metrics would you autoscale an LLM serving deployment on?** `Intermediate`

<details><summary>Answer</summary>

- Queue depth (waiting requests), KV-cache utilization, running requests per replica vs benchmarked sweet spot, and p95 TTFT as an SLO guard.
- Not CPU (irrelevant) and not raw GPU utilization % (often high even with spare batch capacity).
- Implementation: engine Prometheus metrics -> KEDA Prometheus scaler or HPA with custom metrics; KServe for a higher-level platform.
- Long scale-down cooldown because scale-up is slow (node provisioning + weight loading).
- Keep min replicas >= 2 for user-facing pools; overflow to an API if scale-up lags.

**What the interviewer looks for:** The Kafka-lag analogy, awareness of slow cold starts.
**Likely follow-up:** "Why not scale to zero?" Cold start can take minutes; only acceptable for internal or rarely used models.

</details>

### Advanced

**Q15. Explain speculative decoding. When does it help and when does it hurt?** `Advanced`

<details><summary>Answer</summary>

- A cheap draft (small model, Medusa heads, EAGLE head, or n-gram prompt lookup) proposes k tokens; the target model verifies all k in one forward pass.
- Rejection sampling accepts the longest consistent prefix and corrects at the first mismatch, so the output distribution matches the target model.
- Since decode is memory-bound, verifying k tokens costs about the same as generating one; accepted tokens are nearly free.
- Helps at low/moderate batch sizes and predictable outputs (code, templated or extractive text).
- Hurts at high batch sizes (GPU already compute-busy), low acceptance rates (creative, high temperature), or when the draft is too expensive.

**What the interviewer looks for:** That it is lossless, why it works (spare compute in decode), and the batch-size caveat.
**Likely follow-up:** "Medusa vs EAGLE?" Medusa adds parallel heads predicting future positions; EAGLE drafts from the target's hidden features and usually gets higher acceptance.

</details>

**Q16. What does FlashAttention change, and is it an approximation?** `Advanced`

<details><summary>Answer</summary>

- It computes exact attention in tiles held in on-chip SRAM, using an online softmax, so the N x N score matrix is never written to HBM.
- Memory for attention becomes linear in sequence length; HBM traffic drops sharply, so long-context prefill gets much faster.
- It is exact, not approximate (unlike sparse or linear attention).
- Later versions improve parallelism (v2) and use Hopper features and FP8 (v3); decode-oriented kernels split long KV across GPU blocks.
- In practice engines pick these kernels automatically; it matters for GPU/CUDA version choices.

**What the interviewer looks for:** IO-awareness as the key idea, and "exact".
**Likely follow-up:** "Does FlashAttention reduce KV cache size?" No; it reduces attention compute memory traffic, not stored KV.

</details>

**Q17. You must serve a 70B model on one 8-GPU H100 node. How do you choose tensor, pipeline and data parallelism?** `Advanced`

<details><summary>Answer</summary>

- Rule: smallest TP that fits weights plus a healthy KV pool, then replicate with DP.
- FP16 (140 GB weights): TP=4 gives 320 GB per replica, leaving about 150+ GB for KV; run 2 replicas (TP=4 x DP=2).
- FP8 (70 GB): TP=2 gives 160 GB per replica; run 4 replicas for more total throughput.
- TP=8 single replica gives the lowest per-token latency but worse throughput per GPU due to all-reduce overhead.
- PP only when the model spans nodes or NVLink is limited; it adds bubbles and does not reduce latency.
- Benchmark goodput for each layout on your traffic.

**What the interviewer looks for:** Memory math driving the layout, and the latency vs throughput trade-off of TP.
**Likely follow-up:** "What constrains TP degree?" It must divide the number of attention/KV heads and should stay within the NVLink domain.

</details>

**Q18. What is different about serving Mixture-of-Experts models?** `Advanced`

<details><summary>Answer</summary>

- Memory scales with total parameters; compute per token scales with active parameters (for example Mixtral 8x7B: about 47B total, about 13B active).
- So you need GPU memory for all experts but get the speed of a much smaller dense model.
- Efficient at high batch where many experts are busy; inefficient at batch 1.
- Expert parallelism spreads experts across GPUs, needing all-to-all communication and load balancing for hot experts.
- Quantization is very attractive because memory is the bottleneck.

**What the interviewer looks for:** Total vs active params distinction and its serving consequences.
**Likely follow-up:** "How do you size it?" Weights by total params, throughput expectation by active params, then benchmark.

</details>

**Q19. What is disaggregated prefill/decode and when is it worth it?** `Advanced`

<details><summary>Answer</summary>

- Run prefill and decode on separate GPU pools and transfer the KV cache between them over a fast interconnect.
- Motivation: prefill is compute-bound and bursty, decode is memory-bound and steady; mixing them causes interference (decode stutters, TTFT variance).
- Each pool is tuned and scaled independently (prefill for TTFT, decode for TPOT and large batches).
- Worth it at large scale, long prompts and strict SLOs. Costs: KV transfer bandwidth, two pools to operate, more failure modes.
- Implementations: NVIDIA Dynamo, llm-d, vLLM/SGLang disaggregation features (check maturity). Chunked prefill is the simpler first step.

**What the interviewer looks for:** The interference argument and a cost-benefit judgment.
**Likely follow-up:** "What is the main technical challenge?" Moving large KV caches fast enough (RDMA/NVLink) without eating the latency you saved.

</details>

**Q20. Users report streaming "freezes" for a second at random times. What is likely happening?** `Advanced`

<details><summary>Answer</summary>

- Likely a large prefill from another request is processed in one iteration, blocking everyone's next decode step (ITL spike), or KV-cache preemption is occurring.
- Check ITL p99, prompt-length distribution, preemption counters and KV usage.
- Fixes: enable/tune chunked prefill (smaller token budget per step), cap `max_model_len`, route long-document jobs to a separate pool, add replicas or FP8 KV to avoid preemption.
- Also rule out network buffering at proxies (gateway buffering SSE).

**What the interviewer looks for:** Connecting a UX symptom to scheduler mechanics.
**Likely follow-up:** "Trade-off of smaller prefill chunks?" Smoother decode but slightly longer TTFT for long prompts.

</details>

**Q21. How do GQA and MQA affect serving cost?** `Advanced`

<details><summary>Answer</summary>

- They reduce the number of KV heads: MHA has one KV head per query head, GQA shares one KV head across a group, MQA uses one KV head total.
- KV cache size scales with KV heads, so GQA with 8 KV heads instead of 64 cuts KV memory 8x.
- Less KV memory means more concurrent sequences and less KV to read per decode step, so higher throughput and lower cost.
- Example: Llama 2 7B (MHA) uses 512 KB/token; Llama 3.1 8B (GQA) uses 128 KB/token.
- It is a model architecture choice made at training time; as a platform lead you factor it into model selection.

**What the interviewer looks for:** Linking architecture details to capacity math.
**Likely follow-up:** "Quality impact?" GQA keeps quality close to MHA; MQA can lose a bit, which is why GQA became the common choice.

</details>

### Scenario and system-design

**Q22. Your self-hosted chat model's p95 TTFT jumps from 0.6 s to 5 s every weekday at 11 AM. Diagnose and fix.** `Scenario`

<details><summary>Answer</summary>

- **Hypothesis:** load exceeds the replicas' goodput; requests queue in the engine.
- **Check:** waiting-requests gauge, KV usage and preemptions, running sequences per replica, prompt-length distribution at 11 AM, replica count and autoscaler events, any batch jobs scheduled then.
- **Likely findings:** queue depth > 0 for minutes; autoscaler on CPU never fires, or scales but new pods take 8 minutes; a reporting job sends long prompts at 11.
- **Fixes:**
  - Autoscale on waiting requests / KV usage via KEDA; pre-scale on a schedule before 11 AM.
  - Keep headroom; cache weights locally to cut cold start.
  - Move batch jobs to a separate pool or off-peak; per-tenant token rate limits.
  - Enable prefix caching and shorten prompts; chunked prefill.
  - Overflow to a managed API via the gateway during spikes.
- **Verify:** TTFT p95 per hour after changes; goodput at SLO.

**What the interviewer looks for:** Structured diagnosis using queue and KV metrics, not "add GPUs".
**Likely follow-up:** "How do you size the headroom?" From benchmarked per-replica goodput and peak-to-average ratio, plus cold-start time.

</details>

**Q23. The CFO asks: "Should we stop paying the API provider and run our own models?" How do you answer?** `Scenario`

<details><summary>Answer</summary>

- **Frame:** cost is one factor; quality, compliance, latency and team capacity also matter.
- **Data:** current input/output tokens per day by use case, peak vs average, current API bill, eval results of candidate open models on our tasks.
- **Model:** API cost/day vs GPU cost/day (with N+1 redundancy, realistic utilization) plus engineering time; compute break-even tokens/day = GPU cost/day / blended API price.
- **Illustrative result:** at 50M in / 10M out per day against a cheap API model, API is about $40/day vs about $144/day for 2 GPUs: keep the API. A 24x7 extraction pipeline at hundreds of millions of tokens/day can save hundreds of thousands per year self-hosted.
- **Recommendation:** hybrid. Self-host high-volume steady workloads where an open model passes evals; keep the API for low-volume, spiky and frontier-quality tasks; use batch APIs for offline jobs. Revisit quarterly.

**What the interviewer looks for:** A quantitative, per-use-case answer that includes utilization and people cost.
**Likely follow-up:** "What would change your mind?" Data residency rules, a big traffic increase, or API price changes.

</details>

**Q24. The product team wants 128K context for a 70B model on your existing 4 x 80 GB GPUs. vLLM fails to start. What do you do?** `Scenario`

<details><summary>Answer</summary>

- **Diagnose:** 140 GB FP16 weights on 320 GB leaves about 150 GB for KV after overhead. One 128K sequence needs `320 KB x 131,072 ≈ 40 GiB`, so only about 3-4 such sequences fit; with startup checks and activation reservation the engine may refuse.
- **Options:**
  - FP8 weights (70 GB) and FP8 KV (about 20 GiB per 128K sequence): about 10+ long sequences.
  - Lower `max_model_len` for the default pool; create a small dedicated long-context pool (maybe on higher-memory GPUs such as H200 class).
  - Challenge the requirement: does the use case need 128K, or would RAG with 8-16K context be better and cheaper?
  - Tune `--max-num-seqs` and `--gpu-memory-utilization`.
- **Decide with numbers:** concurrency at each option, cost per request, eval quality at long context.

**What the interviewer looks for:** Doing the KV math live and pushing back on requirements with data.
**Likely follow-up:** "Any risk with FP8 KV at long context?" Possible quality drift on long-context retrieval tasks; validate with needle-in-haystack style and real evals.

</details>

**Q25. Traffic spikes last 5-10 minutes but new LLM replicas take 9 minutes to become ready. How do you handle it?** `Scenario`

<details><summary>Answer</summary>

- **Break down cold start:** node provisioning, image pull, weight download, GPU load and warmup. Measure each.
- **Cut each stage:** warm GPU node pool / placeholder pods; pre-pulled images; weights on local NVMe or nearby fast storage; FP8 weights (half the bytes); faster loaders.
- **Absorb spikes without new replicas:** keep headroom (min replicas at peak-hour level), predictive or scheduled scaling, priority queues so interactive beats batch, shed or degrade (shorter `max_tokens`, smaller model) under load.
- **Overflow:** gateway fallback to a managed API endpoint during saturation.
- **Probes:** startup probe long enough for load; readiness only after a real test inference.

**What the interviewer looks for:** Treating cold start as a pipeline to optimize plus a fallback strategy.
**Likely follow-up:** "Cost of headroom?" Quantify idle GPU hours vs the SLO breach cost; often cheaper than lost users.

</details>

**Q26. After switching to an INT4 AWQ version of your model to save cost, the JSON extraction pipeline's failure rate goes from 1% to 6%. What now?** `Scenario`

<details><summary>Answer</summary>

- **Confirm:** run the same eval set against FP16 and INT4 with identical prompts, sampling settings and engine version. Check whether failures are invalid JSON, missing fields or wrong values.
- **Mitigate quickly:** use structured/guided decoding (JSON schema-constrained generation in vLLM/SGLang) so outputs are always syntactically valid; add retry-on-validation-failure.
- **Try better precision options:** FP8 instead of INT4 on GPUs that support it; a different INT4 checkpoint or group size; keep sensitive layers at higher precision.
- **Decide on cost per successful task:** if INT4 needs 6% retries plus errors, FP8 may be cheaper overall.
- **Process:** add quantized-variant evals as a gate in model rollout.

**What the interviewer looks for:** Eval-driven decision, structured decoding knowledge, cost-per-success framing.
**Likely follow-up:** "Why can quantization hurt JSON specifically?" Small probability shifts on rare format tokens add up over long structured outputs.

</details>

**Q27. An agent feature takes 20 s end to end. Leadership wants under 5 s. Plan the optimization.** `Scenario`

<details><summary>Answer</summary>

- **Measure first:** trace every step (LLM calls with TTFT/tokens, tools, retrieval). Typical finding: 5-6 sequential LLM calls, long prompts with all tools listed, verbose outputs.
- **Reduce hops:** merge planning steps, replace LLM steps with deterministic code where possible, cap agent iterations.
- **Parallelize:** run independent tool calls and checks concurrently.
- **Smaller/faster models** for routing, classification and rewriting; keep the large model for the final answer.
- **Fewer tokens:** trim tool lists per step, shorter system prompts, concise structured outputs, `max_tokens`.
- **Caching:** prompt caching (static prefix first), cache tool results, semantic cache for common questions.
- **Stream** the final answer and show progress events for long steps.
- **Infra:** same-region deployment, warm connections; if self-hosted, check queueing and consider speculative decoding at low batch.
- **Target budget:** for example 2 small calls at 0.6 s, tools in parallel 0.8 s, final call TTFT 1 s with streaming.

**What the interviewer looks for:** Measurement-led plan, application-level levers before GPU tuning, and a latency budget.
**Likely follow-up:** "What if quality drops with the smaller model?" Use a cascade: small model first, escalate to large on low confidence, and track quality with evals.

</details>

## Cheat sheet

- Prefill = parallel over prompt, compute-bound, drives TTFT. Decode = one token per step, memory-bandwidth-bound, drives TPOT.
- `E2E ≈ TTFT + TPOT x (output_tokens - 1)`. Output length usually dominates.
- Goodput = throughput that meets SLO. Plan capacity on goodput, not peak throughput.
- Weights = params x bytes: 7B FP16 ≈ 14 GB, 70B FP16 ≈ 140 GB; FP8 halves, INT4 quarters.
- KV cache = `2 x layers x kv_heads x head_dim x seq_len x batch x bytes`.
- Llama 3.1 8B ≈ 128 KB/token KV (FP16); Llama 3.1 70B ≈ 320 KB/token; Llama 2 7B (MHA) ≈ 512 KB/token.
- KV cache, not weights, limits concurrency at long context.
- PagedAttention = KV in fixed blocks with a block table (OS paging); near-zero fragmentation, enables sharing.
- Continuous batching = batch re-formed every step; chunked prefill keeps decode smooth.
- Prefix caching needs an exact prefix match: static content first, dynamic last.
- Quantization: FP8 on Hopper/Blackwell-class GPUs; AWQ/GPTQ INT4 for tight memory; GGUF for llama.cpp/Ollama. Always eval.
- Speculative decoding is lossless; best at low batch and predictable text.
- FlashAttention = exact, tiled, IO-aware attention; linear memory in sequence length.
- Use the smallest tensor parallelism that fits, then replicate (data parallelism).
- MoE: memory by total params, compute by active params.
- Default engine: vLLM; SGLang for heavy prefix/structured workloads; TensorRT-LLM for max NVIDIA performance; Ollama/llama.cpp for local.
- Autoscale on waiting requests and KV usage, not CPU; cold starts can take minutes.
- Break-even tokens/day = GPU cost/day / blended API price per token; include redundancy and engineer time.
- App-level wins first: stream, fewer output tokens, smaller model, shorter prompts, parallel calls, caching.

## Further reading

- Efficient Memory Management for Large Language Model Serving with PagedAttention (Kwon et al., 2023): https://arxiv.org/abs/2309.06180
- FlashAttention: Fast and Memory-Efficient Exact Attention with IO-Awareness (Dao et al., 2022): https://arxiv.org/abs/2205.14135
- Fast Inference from Transformers via Speculative Decoding (Leviathan et al., 2023): https://arxiv.org/abs/2211.17192
- Orca: A Distributed Serving System for Transformer-Based Generative Models (Yu et al., OSDI 2022)
- vLLM documentation: https://docs.vllm.ai
- SGLang documentation: https://docs.sglang.ai

Next: [Module 13: Evaluation and observability](13-evaluation-and-observability.md)
