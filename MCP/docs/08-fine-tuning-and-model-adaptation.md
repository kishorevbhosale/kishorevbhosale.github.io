# Module 08: Fine-tuning and model adaptation

> **Why this matters for you:** Sooner or later someone on your team will say "let's fine-tune a model". Often it is the wrong tool (they need RAG or a better prompt); sometimes it is the right one and saves 80% of the cost. As a tech lead you must decide which, estimate GPU memory, time and cost, and run it with the same discipline as any data pipeline: clean data, versioned artefacts, evals and rollback.
> **Time:** 8-10 hours | **Prerequisites:** [Module 02](02-neural-networks-and-deep-learning.md), [Module 04](04-large-language-models.md), [Module 05](05-prompt-and-context-engineering.md), [Module 07](07-rag-retrieval-augmented-generation.md)

## Learning goals

- After this module you can place a problem on the adaptation ladder (prompting, RAG, fine-tuning, pretraining) and justify the choice.
- After this module you can explain full fine-tuning vs parameter-efficient fine-tuning (PEFT), and the intuition and maths of LoRA and QLoRA.
- After this module you can estimate GPU memory for inference, full fine-tuning, LoRA and QLoRA from the parameter count.
- After this module you can prepare a fine-tuning dataset: format, chat templates, size, dedup, PII scrubbing, splits, and synthetic data with its risks.
- After this module you can choose between SFT, DPO, ORPO, KTO and RL fine-tuning, and explain distillation.
- After this module you can evaluate a fine-tuned model before and after, and detect catastrophic forgetting.
- After this module you can serve fine-tuned models (merged weights or multi-LoRA in vLLM/LoRAX) and fine-tune embedding models for retrieval.
- After this module you can govern fine-tuning: data licensing, model versioning, rollback.

## The big picture

```mermaid
flowchart TD
    P["Problem"] --> Q{"Knowledge or behaviour?"}
    Q -->|"Needs facts, fresh data, citations"| R["RAG (Module 07)"]
    Q -->|"Format, style, task skill, cost, latency"| S{"Prompting enough?"}
    S -->|"Yes, passes eval"| PR["Prompt + few-shot (Module 05)"]
    S -->|"No, or too costly at volume"| D["Build dataset<br/>(clean, dedup, PII-scrubbed)"]
    D --> F["Fine-tune<br/>(LoRA / QLoRA / hosted API)"]
    F --> E["Evaluate vs baseline<br/>(task + general + safety)"]
    E -->|"better"| SV["Serve<br/>(merged or multi-LoRA)"]
    E -->|"worse"| D
    SV --> M["Monitor + versioning + rollback"]
```

- **Adaptation ladder:** start with the cheapest lever (prompting), add knowledge with RAG, change the model's weights only when needed.
- **Fine-tuning teaches behaviour** (format, style, a narrow skill, shorter prompts), **RAG supplies knowledge**.
- **PEFT (LoRA, QLoRA)** trains a tiny fraction of parameters, making fine-tuning feasible on one GPU.
- **Data quality** decides the outcome more than hyperparameters.
- **Evaluation** compares the fine-tuned model with the few-shot baseline on the same held-out set, plus general-capability checks.
- **Serving** either merges adapters into the base model or serves many adapters on one base.
- **Governance** treats datasets, adapters and models as versioned, auditable artefacts.

## 1. The adaptation ladder

### 1.1 Four rungs

**In one line:** Adapt a model with the cheapest method that meets the quality bar: prompting, then RAG, then fine-tuning, and only very rarely pretraining.

**Analogy:** Like scaling a slow service: first tune the query (prompt), then add a cache or index (RAG), then change the schema (fine-tuning), and only in extreme cases rewrite the database engine (pretraining).

**How it works:**
1. **Prompting:** instructions, few-shot examples, structured output. Minutes to change, no training. Limits: long prompts cost tokens on every call; some behaviours will not stick.
2. **RAG:** retrieve relevant documents at query time. Best for facts that change, large corpora, citations and access control.
3. **Fine-tuning:** update weights (all or a few) on your examples. Best for consistent format, tone, domain-specific task skill, and replacing long prompts with a smaller, cheaper model.
4. **Continued pretraining / pretraining:** train on large raw domain corpora (billions of tokens) to teach a new language or domain vocabulary. Expensive; rarely justified outside large organisations.

**Example:**

```text
Need: "Answer questions about our 20,000 internal policies"     -> RAG
Need: "Always output our 14-field incident JSON in our tone"   -> prompt first, fine-tune if unreliable
Need: "Classify 5M tickets/day under 200 ms cheaply"           -> fine-tune a small model
Need: "Model must understand a low-resource language"          -> continued pretraining (rare)
```

**In production:** most successful teams combine rungs: a fine-tuned small model that also uses RAG for facts.

### 1.2 Decision framework: when to fine-tune

**In one line:** Fine-tune for behaviour, format, style, narrow task skill, latency and cost; use RAG for knowledge.

**Analogy:** Fine-tuning is training an employee's habits; RAG is giving them access to the wiki. You do not retrain someone every time a policy changes; you update the wiki.

**How it works (ask these questions):**
1. **Is the gap knowledge or behaviour?** If the model lacks facts, fine-tuning is a poor fix: it memorises unreliably, cannot cite sources, and goes stale. Use RAG.
2. **Have you exhausted prompting?** A strong prompt plus few-shot plus structured output is the baseline you must beat.
3. **Do you have data?** Hundreds to thousands of high-quality examples, or a way to create them.
4. **Is there a volume/latency/cost reason?** At millions of calls, a fine-tuned small model can replace a large model with a 3,000-token prompt.
5. **Can you maintain it?** Base models are updated and deprecated; you will need to re-train and re-evaluate.

**Example (cost argument, illustrative numbers):**

```text
Large model + 2,500-token few-shot prompt: 2,500 in + 50 out tokens per call
Fine-tuned small model + 150-token prompt:   150 in + 50 out tokens per call
At 3M calls/day: input tokens drop from 7.5B/day to 0.45B/day, and the per-token price is also lower.
One-off training cost + eval effort is usually small compared with this, if accuracy holds.
```

**In production:**
- Write the decision down with the eval evidence: "few-shot baseline 86%, fine-tuned 94%, cost per 1k calls down from X to Y".
- Fine-tuning on facts that change (prices, policies) is a classic mistake; you must retrain on every change and the model still hallucinates.

## 2. Full fine-tuning vs PEFT

### 2.1 Full fine-tuning

**In one line:** Full fine-tuning updates every weight of the model on your data.

**Analogy:** Rewriting every table in the database during a migration: maximum flexibility, maximum cost and risk.

**How it works:**
1. Load the model, run forward and backward passes on your examples, update all parameters with an optimiser (usually AdamW).
2. Needs memory for weights, gradients, optimiser states and activations (Section 4).
3. Produces a full new copy of the model (e.g. 14 GB for a 7B model in bf16).

**Example:** Fully fine-tuning a 7B model needs roughly 112 GB plus activations with standard mixed-precision AdamW, which means several 80 GB GPUs with sharding (DeepSpeed ZeRO or PyTorch FSDP).

**In production:**
- Gives the most capacity to change the model, but also the most catastrophic forgetting risk.
- Mostly used by labs and teams with large datasets and GPU clusters, or for small models.

### 2.2 PEFT: parameter-efficient fine-tuning

**In one line:** PEFT freezes the base model and trains a small number of extra or selected parameters, cutting memory, cost and storage dramatically.

**Analogy:** Instead of forking and modifying a large library, you write a small plugin that hooks into it. The library stays untouched; you ship only the plugin.

**How it works (main families):**
1. **LoRA (low-rank adaptation):** add small trainable low-rank matrices next to existing weight matrices (Section 3).
2. **QLoRA:** LoRA on top of a 4-bit quantized frozen base model.
3. **Adapters (Houlsby et al., 2019):** insert small bottleneck layers (down-project, nonlinearity, up-project) inside each transformer block.
4. **Prompt tuning (Lester et al., 2021) and prefix tuning (Li and Liang, 2021):** learn "soft prompt" vectors prepended to the input (or to each layer's keys and values) while the model stays frozen.
5. **Others:** IA3 (learned scaling vectors), DoRA (a LoRA variant decomposing magnitude and direction).

**Example:** A LoRA adapter for a 7B model with rank 16 on the attention projections is about 17M parameters, around 34 MB in bf16, versus 14 GB for the full model.

**In production:**
- LoRA/QLoRA is the default for most teams today.
- Tiny adapters mean you can keep one per customer or task and swap them at serving time (Section 10).
- PEFT usually matches full fine-tuning on narrow tasks; for large shifts (new language, big domain change) full fine-tuning or continued pretraining may do better.

## 3. LoRA and QLoRA

### 3.1 LoRA intuition and maths

**In one line:** LoRA keeps the pretrained weight matrix W frozen and learns a low-rank update `delta W = B x A`, so the adapted layer computes `W x + (alpha / r) x B x A x`.

**Analogy:** Instead of storing a full new version of a huge table, you store a small "diff". Because the needed change is simple (low rank), a small diff is enough.

**How it works:**
1. A weight matrix W has shape `d x k` (e.g. 4096 x 4096 = 16.8M numbers).
2. LoRA adds two small matrices: `B` of shape `d x r` and `A` of shape `r x k`, with rank `r` much smaller than d (typically 8-64).
3. Forward pass: `h = W x + (alpha / r) * B (A x)`. W is frozen; only A and B are trained.
4. Initialisation: A random, B zeros, so at the start `B A = 0` and the model behaves exactly like the base.
5. **Rank r:** capacity of the update. Higher r can learn more but uses more memory and can overfit.
6. **Alpha:** a scaling factor; the effective scale is `alpha / r`. A common heuristic is alpha = r or alpha = 2r. Treat it like a learning-rate multiplier for the adapter.
7. **Which layers:** the original paper applied LoRA to attention projections (query and value). Today it is common to target all linear layers (q, k, v, o projections plus MLP gate/up/down projections), which often gives better quality for a modest parameter increase.
8. **Why low rank works:** the LoRA paper (Hu et al., 2021) hypothesised, and showed empirically, that the weight changes needed for adaptation have low "intrinsic rank".

**Example (parameter count):**

```text
One 4096 x 4096 matrix:   full = 16,777,216 params
LoRA r = 16:              B (4096 x 16) + A (16 x 4096) = 131,072 params  (0.78%)
Applied to q, k, v, o in 32 layers: 131,072 x 4 x 32 = 16.8M params
For a ~7B model that is about 0.25% of the weights trainable.
```

**In production:**
- Start with r = 16, alpha = 32, dropout 0.05, target all linear layers, learning rate around 1e-4 to 2e-4 (higher than for full fine-tuning). Then tune on your eval.
- The LoRA paper reported, for GPT-3 175B, about 10,000x fewer trainable parameters and about 3x lower GPU memory than full fine-tuning, with comparable quality on their tasks.
- No extra inference latency if you merge `W + (alpha/r) B A` into W before serving.

### 3.2 QLoRA

**In one line:** QLoRA quantizes the frozen base model to 4-bit and trains LoRA adapters on top in higher precision, letting large models be fine-tuned on a single GPU.

**Analogy:** Storing a huge read-only reference table compressed on disk and decompressing pages on the fly, while your small writable diff stays uncompressed.

**How it works:**
1. Load base weights in 4-bit **NF4** (NormalFloat4), a data type designed for normally distributed weights.
2. **Double quantization:** the quantization constants themselves are quantized, saving extra memory.
3. **Paged optimizers:** optimizer states can page to CPU memory during spikes to avoid out-of-memory errors.
4. During forward/backward, 4-bit weights are dequantized to bf16 for computation; gradients flow only into the LoRA adapters.
5. The QLoRA paper (Dettmers et al., 2023) showed fine-tuning a 65B model on a single 48 GB GPU while matching 16-bit fine-tuning quality on their benchmarks.

**Example:** A 7B base in 4-bit is about 3.5-4 GB of weights. With LoRA adapters, optimizer states for them, and activations for short sequences, QLoRA fine-tuning of a 7B model fits on a single 16-24 GB GPU.

**In production:**
- QLoRA trades some training speed (dequantization overhead) for memory.
- After training you can merge the adapter into a 16-bit copy of the base model for serving, or serve the 4-bit base plus adapter. Evaluate the exact artefact you deploy.
- Libraries: Hugging Face `transformers` + `bitsandbytes` + `peft` + `trl`; Unsloth adds optimised kernels for speed and memory.

### 3.3 Adapters and prompt tuning (brief)

**In one line:** Adapters insert small trainable layers inside each block; prompt tuning learns a few trainable "virtual tokens" prepended to the input.

**Analogy:** Adapters are middleware inserted into each request pipeline stage; prompt tuning is a learned request header that steers the whole pipeline.

**How it works:**
1. **Adapters:** a bottleneck MLP (e.g. 4096 -> 64 -> 4096) with a residual connection after attention and/or MLP. Adds a little inference latency unless fused.
2. **Prompt tuning:** e.g. 20 learned embedding vectors prepended to every input; only these vectors train. Works better on larger models.
3. **Prefix tuning:** learned vectors at every layer's attention keys/values.

**Example:** Prompt tuning with 20 virtual tokens on a model with 4096-dimensional embeddings trains only 20 x 4096 = 81,920 parameters.

**In production:** LoRA has largely won in practice due to quality, tooling and mergeability. Know the others for interviews.

## 4. Memory math for fine-tuning

### 4.1 What takes GPU memory

**In one line:** Training memory = weights + gradients + optimizer states + activations (+ framework overhead); inference memory = weights + KV cache + overhead.

**Analogy:** Like sizing a JVM heap: the data you load (weights), plus working sets (activations), plus bookkeeping (gradients and optimizer state), plus GC headroom.

**How it works (bytes per parameter):**
1. **Weights:** fp32 = 4 bytes, bf16/fp16 = 2, int8 = 1, 4-bit = 0.5.
2. **Gradients:** same count as trainable parameters, usually 2 bytes (bf16) each.
3. **AdamW optimizer states:** two values per trainable parameter (momentum and variance), typically fp32 = 8 bytes; mixed-precision training also keeps an fp32 master copy of the weights = 4 bytes.
4. **Activations:** saved intermediate values for backprop; grow with batch size x sequence length x hidden size x layers. Reduced by gradient checkpointing (recompute instead of store) at about 20-30% more compute.

**Example (rough estimates, excluding activations and overhead):**

```text
Model: 7B parameters

Inference (bf16):           7B x 2 bytes                         = 14 GB  (+ KV cache)
Full fine-tune (mixed AdamW): 7B x (2 weights + 2 grads + 4 master + 8 Adam) = 7B x 16 = 112 GB
LoRA (bf16 base, 17M trainable):
    base 7B x 2 = 14 GB
    adapters 17M x 16 bytes ~ 0.27 GB
    total ~ 14.3 GB + activations           -> fits a 24-40 GB GPU for moderate sequence lengths
QLoRA (4-bit base):
    base 7B x 0.5 = 3.5 GB (+ quantization constants)
    adapters ~ 0.27 GB
    total ~ 4 GB + activations              -> fits a 16-24 GB GPU

Model: 70B parameters
    Inference bf16: 140 GB (two 80 GB GPUs); 4-bit: ~35 GB
    QLoRA: ~35-40 GB + activations -> one 48-80 GB GPU
    Full fine-tune: ~1.1 TB -> a multi-node GPU cluster with sharding
```

**In production:**
- Activations often dominate for long sequences. If you go out of memory: reduce sequence length, reduce micro-batch size and increase gradient accumulation, enable gradient checkpointing.
- Leave 10-20% headroom for CUDA context and fragmentation.
- These are planning numbers; always do a short trial run and read peak memory (`torch.cuda.max_memory_allocated()`).

### 4.2 Batch size, gradient accumulation and sequence length

**In one line:** The effective batch size = micro-batch per GPU x gradient accumulation steps x number of GPUs; you trade memory for steps.

**Analogy:** Like batching writes to a database: small batches fit in memory, and you commit after several of them.

**How it works:**
1. Micro-batch: examples processed in one forward/backward pass. Limited by memory.
2. Gradient accumulation: sum gradients over several micro-batches before one optimizer step.
3. Sequence length: tokens per example; longer sequences mean more activation memory and compute.
4. Packing: concatenate short examples into full-length sequences to avoid wasting compute on padding.

**Example:** Micro-batch 4 x accumulation 8 x 1 GPU = effective batch 32. Ten thousand examples means about 313 optimizer steps per epoch.

**In production:** set the max sequence length from your data's token-length distribution (e.g. the 99th percentile), not from the model's maximum context.

## 5. Dataset preparation

### 5.1 Format and chat templates

**In one line:** Fine-tuning data is a set of examples in the model's conversation format, rendered with the model's exact chat template so training matches inference.

**Analogy:** Like a wire protocol: if training uses one message framing and production uses another, the receiver misparses everything.

**How it works:**
1. Store examples as JSONL with `messages` (system, user, assistant), or `prompt`/`completion` pairs.
2. The tokenizer's chat template (`tokenizer.apply_chat_template`) inserts the model-specific role tokens and end-of-turn tokens.
3. Train with loss on assistant tokens only (masking the prompt) for instruction tasks; libraries like TRL support this. Check current docs for the flag names.
4. Use the **same system prompt and template at inference** as in training.

**Example:**

```json
{"messages": [
  {"role": "system", "content": "Extract invoice fields as JSON."},
  {"role": "user", "content": "Invoice INV-2291 from Acme GmbH, total EUR 1,240.50, due 2026-12-15."},
  {"role": "assistant", "content": "{\"invoice_number\":\"INV-2291\",\"vendor\":\"Acme GmbH\",\"total\":1240.50,\"currency\":\"EUR\",\"due_date\":\"2026-12-15\"}"}
]}
```

**In production:**
- Template mismatch is one of the most common causes of a fine-tuned model "not working": wrong special tokens, missing end-of-turn token (the model never stops), or a different system prompt.
- Fine-tune the instruct version of a model for chat-style tasks unless you have a lot of data; starting from base requires teaching the chat format too.

### 5.2 Quality over quantity, and typical sizes

**In one line:** A few hundred to a few thousand clean, consistent, representative examples usually beat tens of thousands of noisy ones.

**Analogy:** A test suite of 300 precise tests catches more bugs than 30,000 flaky, contradictory ones.

**How it works:**
1. **Consistency:** the same input should always map to the same style of output. Contradictory labels teach noise.
2. **Coverage:** include edge cases, rare classes, long and short inputs, different languages if relevant.
3. **Correctness:** review outputs by hand (or by domain experts); a wrong label is worse than no label.
4. **Typical sizes (rules of thumb, vary by task):**
   - Format/style adaptation: a few hundred to ~1,000 examples.
   - Classification/extraction on a narrow domain: ~1,000 to 10,000.
   - Broad behaviour change or distillation of a complex skill: tens of thousands or more.
5. Scale data until the eval plateaus: train on 25%, 50%, 100% of the data and plot accuracy.

**Example:** A team trained on 40,000 auto-labelled tickets and got 85%. Retraining on 3,000 expert-reviewed tickets gave 91%, because the auto labels had ~12% noise.

**In production:** budget most of the project time for data, not training. Training runs take hours; good data takes weeks.

### 5.3 Dedup, PII scrubbing and splits

**In one line:** Remove duplicates and personal data, then split into train, validation and test sets in a way that prevents leakage.

**Analogy:** Like preparing a production data snapshot for a staging environment: mask PII, remove junk, and never test on the data you tuned on.

**How it works:**
1. **Dedup:** exact (hash of normalised text) and near-duplicate (MinHash, or embedding similarity above a threshold like 0.95). Duplicates cause memorisation and inflate eval scores if they cross splits.
2. **PII scrubbing:** detect and replace names, emails, phone numbers, account numbers, addresses with placeholders (`<EMAIL>`) using tools like Microsoft Presidio, regexes and NER models. Models can memorise and regurgitate training data.
3. **Splits:** e.g. 80/10/10. Split by **entity or time** where needed (all tickets of one customer in one split; or train on older data, test on newer) to simulate production.
4. **Freeze the test set** and never use it for tuning decisions.

**Example:**

```text
Raw:     12,400 tickets
Dedup:   -1,900 exact/near duplicates (auto-replies, templates)
Filter:  -600 empty/non-English/garbled
PII:     emails, phones, IBANs replaced with placeholders
Split:   train 7,920 / val 990 / test 990 (split by customer ID)
```

**In production:**
- Keep a data card: source, date range, filters, PII method, label guidelines, known gaps.
- Legal/privacy review before using customer data for training (consent, contracts, retention).

### 5.4 Synthetic data generation and its risks

**In one line:** Synthetic data is training data generated by a (usually stronger) LLM, useful to bootstrap or augment datasets, but it carries the generator's errors, biases and blind spots.

**Analogy:** Like generating test fixtures with a script: fast and plentiful, but they only test what the script's author imagined.

**How it works:**
1. **Generate inputs:** ask a strong model for realistic, diverse inputs ("write 50 support tickets about failed webhooks, varied tone and length").
2. **Generate outputs:** have a strong model (with a careful prompt and RAG if needed) produce the target outputs.
3. **Filter:** validate format, dedup, check with a judge model or rules, sample-review by humans.
4. **Mix:** combine with real data; real data anchors the distribution.

**Example:** You have 300 real labeled invoices; you generate 3,000 synthetic invoices across 40 layouts and currencies, validate fields with rules (totals add up), and human-review 5%.

**Risks:**
- **Low diversity:** generators repeat patterns ("mode collapse"); the model fails on real messy inputs.
- **Errors propagate:** wrong teacher outputs become "truth".
- **Bias amplification** and unrealistic style.
- **Model collapse:** training models recursively on model outputs over generations can degrade quality (Shumailov et al., 2024, Nature).
- **Licensing:** some providers' terms restrict using outputs to train competing models. Check current terms.

**In production:** always evaluate on **real** held-out data, never only on synthetic data.

## 6. Training methods: SFT, preference tuning, RL

### 6.1 Supervised fine-tuning (SFT)

**In one line:** SFT trains the model to produce the target output for each input using next-token cross-entropy loss, usually only on the output tokens.

**Analogy:** Learning by example: here is the input, here is the exact answer.

**How it works:**
1. Format examples with the chat template.
2. Mask loss on prompt tokens; compute loss on assistant tokens.
3. Train 1-3 epochs typically; watch validation loss and task metrics.
4. Pick the checkpoint with the best validation task metric, not just the lowest loss.

**Example:** 5,000 (ticket, JSON triage) pairs, 2 epochs, LoRA r = 16, learning rate 2e-4, effective batch 32.

**In production:** SFT is the first and often only step. Preference tuning comes after, if you have preference data and a reason.

### 6.2 Preference tuning: DPO, ORPO, KTO

**In one line:** Preference tuning teaches the model to prefer better outputs over worse ones using comparison or good/bad labels, typically after SFT.

**Analogy:** SFT is "here is the right answer"; preference tuning is code review: "this version is better than that one".

**How it works:**
1. **DPO (Direct Preference Optimization):** `(prompt, chosen, rejected)` triples; a frozen reference model (the SFT model); `beta` controls how far the model may move. No reward model, no RL sampling ([Module 04](04-large-language-models.md)).
2. **ORPO (Odds Ratio Preference Optimization, Hong et al., 2024):** combines SFT and preference learning in one stage with an odds-ratio penalty on rejected answers; no reference model, so less memory.
3. **KTO (Kahneman-Tversky Optimization, Ethayarajh et al., 2024):** needs only individual outputs labelled desirable or undesirable, not pairs. Fits thumbs-up/thumbs-down feedback data.
4. Others: IPO, SimPO. TRL implements several of these; check current docs.

**Example:**

```json
{"prompt": "Summarise incident INC-881 for executives.",
 "chosen": "Impact: checkout down 23 min for EU. Cause: expired TLS cert. Fix: auto-renewal + alert.",
 "rejected": "So basically there was an issue with some certificates and things went down for a while..."}
```

**In production:**
- Use when SFT gets the format right but quality/tone varies, or you need to suppress specific bad behaviours (verbosity, hedging).
- Preference data sources: human reviewers, user feedback, or a judge model with human spot checks.
- Watch for over-optimisation: the model can become terse or weird; check general quality evals.

### 6.3 RL fine-tuning (concept)

**In one line:** RL fine-tuning has the model generate outputs, scores them with a reward function or grader, and updates the model to increase reward.

**Analogy:** Instead of showing correct answers, you give the model a CI pipeline and let it learn whatever makes the checks pass.

**How it works:**
1. Define a reward: unit tests pass, the extracted JSON matches ground truth fields, a rubric-based grader score.
2. Sample several outputs per prompt; score them.
3. Update with an RL algorithm (PPO, or GRPO, which compares samples within a group).
4. Guard against **reward hacking**: the model finds loopholes in the grader.

**Example:** For text-to-SQL, reward = 1 if the generated query's result set equals the reference query's result set. The model learns from execution feedback, not from copying reference SQL.

**In production:**
- Hosted "reinforcement fine-tuning" offerings exist from some providers, and TRL offers trainers such as GRPO. Check current docs for availability.
- Most useful for tasks with verifiable outcomes; more complex and costly than SFT. Start with SFT.

## 7. Distillation

### 7.1 Teacher-student distillation

**In one line:** Distillation trains a small "student" model to imitate a large "teacher" model, capturing much of its quality on a target task at a fraction of the inference cost.

**Analogy:** A senior engineer documents how they handle 10,000 real cases; a junior learns from those worked examples and handles the routine work cheaply.

**How it works:**
1. **Sequence-level distillation (most common with LLM APIs):** run the teacher on many real inputs, collect its outputs (optionally including reasoning), filter for quality, and SFT the student on them.
2. **Logit distillation (Hinton et al., 2015):** train the student to match the teacher's full probability distributions ("soft labels"), which carry more information than the top answer. Requires access to teacher logits, so usually only with open models.
3. Evaluate student vs teacher on the same held-out set.

**Example:**

```text
Teacher: frontier model, 94% accuracy on invoice extraction, ~2.5 s, high cost per call
Student: 3B model fine-tuned on 20,000 teacher-labelled invoices (filtered by validation rules)
Result:  92% accuracy, ~200 ms on one GPU, a small fraction of the cost per call (illustrative)
Route:   student handles all; low-confidence or failed-validation cases go to the teacher
```

**In production:**
- This is one of the highest-ROI uses of fine-tuning: prototype with a big model, then distil for scale.
- Check the teacher provider's terms of use for training on outputs.
- The student inherits teacher errors; filter outputs with validation rules and human review.

## 8. Catastrophic forgetting and evaluation

### 8.1 Catastrophic forgetting

**In one line:** Catastrophic forgetting is when fine-tuning on a narrow task degrades the model's general abilities or earlier skills.

**Analogy:** Over-optimising a service for one endpoint's traffic pattern and slowing every other endpoint.

**How it works:**
1. Gradient updates that minimise loss on your data can overwrite weights that encoded other skills.
2. Higher learning rates, more epochs, full fine-tuning and narrow data increase forgetting.
3. LoRA tends to forget less than full fine-tuning (and also learns less); the 2024 paper "LoRA Learns Less and Forgets Less" (Biderman et al.) studied this trade-off.

**Example:** A model fine-tuned only on JSON extraction starts answering every user message, even "hi", with JSON, and its safety refusals weaken.

**Mitigations:**
- Use PEFT, a low learning rate, and few epochs; early-stop on validation metrics.
- Mix in some general instruction data (e.g. 5-20% of the dataset) to retain broad behaviour.
- Keep the system prompt for the task, so behaviour is conditional.
- Evaluate general capability and safety, not just the target task.

**In production:** if the fine-tuned model is used only for one narrow task behind an API, some forgetting is acceptable. If users chat with it freely, it is not.

### 8.2 Evaluating before and after

**In one line:** Compare the fine-tuned model against the strongest non-fine-tuned baseline on the same held-out real data, plus regression checks for general capability, safety and latency.

**Analogy:** A performance regression test: same benchmark, before and after the change, on production-like data.

**How it works:**
1. **Baselines:** the base model zero-shot, the base with your best few-shot prompt, and a frontier model with your best prompt.
2. **Task metrics:** accuracy/F1 per class, exact-match per field for extraction, format validity rate.
3. **General checks:** a small set of general prompts, safety/refusal prompts, and a few public benchmark samples if relevant.
4. **Operational metrics:** latency, throughput, cost per 1,000 requests.
5. **Error analysis:** confusion matrix, per-class performance, failures by input length or source.

**Example (report table):**

| Model | Accuracy | JSON valid | p95 latency | Cost / 1k (relative) |
|---|---|---|---|---|
| Small base, 5-shot | 84% | 97% | 300 ms | 1.0x |
| Small base + QLoRA | 93% | 100% | 250 ms | 0.6x |
| Frontier, 5-shot | 94% | 99.8% | 2.1 s | 15x |

**In production:**
- Decide the ship criteria before training ("at least 92% and no class below 85%").
- Shadow-deploy the fine-tuned model on live traffic and compare with the current system before switching.

## 9. Tooling: hosted vs self-hosted

### 9.1 Hosted fine-tuning APIs

**In one line:** Model providers and cloud platforms offer managed fine-tuning: upload data, start a job, get a model ID to call through their API.

**Analogy:** Managed Kafka vs running your own brokers: less control, much less ops.

**How it works:**
1. Upload a JSONL dataset in the provider's format.
2. Create a job with a base model and a few hyperparameters (epochs, learning rate multiplier).
3. The provider trains and hosts the fine-tuned model; you call it like any model.
4. Offerings exist from OpenAI, Google (Vertex AI), AWS (Bedrock), Azure, and inference platforms for open models (e.g. Together AI, Fireworks). Supported methods (SFT, DPO, RL) and base models vary. Check current docs.

**Example:** A team fine-tunes a provider's small model on 2,000 extraction examples in a few hours of wall-clock time and gets a model ID to use in their existing client code.

**In production:**
- Pros: no GPUs, fast iteration, managed serving and scaling.
- Cons: limited base models and hyperparameters, data leaves your environment (check data usage terms), vendor lock-in (you usually cannot download the weights), per-token pricing for training and sometimes higher per-token inference prices than the base model.

### 9.2 Self-hosted: TRL, PEFT, Unsloth, Axolotl

**In one line:** With open-weight models you fine-tune yourself using open-source libraries, keeping full control of data and weights.

**Analogy:** Running your own Kafka cluster: full control and portability, but you own the operations.

**How it works:**
1. **Hugging Face Transformers:** model loading, tokenizers, training loop.
2. **PEFT:** LoRA, QLoRA (with bitsandbytes), prompt tuning, adapters.
3. **TRL:** trainers for SFT, DPO, ORPO, KTO, GRPO and more.
4. **Unsloth:** optimised kernels for faster, lower-memory LoRA/QLoRA on supported models.
5. **Axolotl:** YAML-configured fine-tuning that wraps the Hugging Face stack, good for reproducible runs. LLaMA-Factory is a similar option.
6. **Infrastructure:** a single cloud GPU (e.g. 24-80 GB) for QLoRA on 7-14B models; multi-GPU with DeepSpeed or FSDP for larger or full fine-tuning; experiment tracking with Weights & Biases or MLflow.

**Example (Axolotl-style config, abridged):**

```yaml
base_model: Qwen/Qwen2.5-7B-Instruct
load_in_4bit: true
adapter: qlora
lora_r: 16
lora_alpha: 32
lora_dropout: 0.05
lora_target_linear: true
datasets:
  - path: data/train.jsonl
    type: chat_template
sequence_len: 1024
micro_batch_size: 4
gradient_accumulation_steps: 8
num_epochs: 2
learning_rate: 0.0002
output_dir: ./out/triage-qlora-v3
```

Config keys change between versions; check the Axolotl docs.

**In production:**
- Pin library versions; fine-tuning stacks change fast and small version changes alter results.
- Track every run: dataset version, base model revision (commit hash), config, metrics, artefact location.

## 10. Serving fine-tuned models

### 10.1 Merging adapters

**In one line:** Merging adds the LoRA update into the base weights (`W' = W + (alpha/r) B A`), producing a standalone model with no adapter overhead.

**Analogy:** Squashing a feature branch into main: one clean artefact, but you lose the ability to toggle the change.

**How it works:**
1. Load the base model in 16-bit (not 4-bit) and the adapter.
2. Call PEFT's `merge_and_unload()`; save the merged model.
3. Optionally quantize the merged model for serving (e.g. GPTQ, AWQ, GGUF), then re-evaluate.

**Example:**

```python
from peft import PeftModel
from transformers import AutoModelForCausalLM
base = AutoModelForCausalLM.from_pretrained(BASE_ID, torch_dtype="bfloat16")
model = PeftModel.from_pretrained(base, "out/triage-qlora-v3")
merged = model.merge_and_unload()
merged.save_pretrained("out/triage-merged-v3")
```

**In production:** merging is simplest for one fine-tuned model serving high traffic. Evaluate the merged (and quantized) artefact; merging a QLoRA adapter into a 16-bit base can shift results slightly compared with the 4-bit training setup.

### 10.2 Multi-LoRA serving

**In one line:** Multi-LoRA serving keeps one base model in GPU memory and applies different small adapters per request, so many fine-tuned variants share the same GPUs.

**Analogy:** Multi-tenant SaaS: one shared application server, per-tenant configuration loaded per request.

**How it works:**
1. The server loads the base model once.
2. Adapters (tens of MB each) are loaded into GPU or CPU memory and swapped as needed.
3. Each request names the adapter (e.g. as the model name); batches can mix requests for different adapters, using specialised kernels (research systems like S-LoRA and Punica pioneered this).
4. Implementations: vLLM (`--enable-lora`, `--lora-modules name=path`), LoRAX, and some managed platforms. Check current docs for flags and limits (max adapters, max rank).

**Example:**

```bash
vllm serve Qwen/Qwen2.5-7B-Instruct \
  --enable-lora \
  --lora-modules triage=./adapters/triage-v3 extract=./adapters/invoice-v5 \
  --max-loras 4 --max-lora-rank 16
# Clients call the OpenAI-compatible API with "model": "triage" or "model": "extract"
```

**In production:**
- Ideal for per-customer or per-task adapters (hundreds of variants) without hundreds of GPUs.
- Small throughput overhead versus merged models; adapters with higher rank cost more.
- Version adapters like any artefact (`triage-v3`), and route by config so rollback is instant.

## 11. Fine-tuning embedding models for retrieval

### 11.1 Why and how

**In one line:** Fine-tuning an embedding model on your own (query, relevant document) pairs can significantly improve retrieval for domain-specific vocabulary and intent.

**Analogy:** Tuning a search engine's relevance model with your own click logs instead of using a generic ranking.

**How it works:**
1. **Data:** pairs of (query, positive passage), ideally from real search logs, support tickets linked to KB articles, or synthetic questions generated per chunk by an LLM.
2. **Hard negatives:** passages that look similar but are wrong (retrieved by the current model but not relevant). They teach fine distinctions.
3. **Loss:** contrastive, e.g. Multiple Negatives Ranking Loss in the sentence-transformers library: each query should be closer to its positive than to all other passages in the batch.
4. **Evaluate:** recall@k, MRR, NDCG on a held-out set of real queries, compared with the base embedding model.
5. **Re-index:** a new embedding model means re-embedding the whole corpus (vectors from different models are not compatible).

**Example:**

```python
from sentence_transformers import SentenceTransformer, losses, InputExample
from torch.utils.data import DataLoader

model = SentenceTransformer("BAAI/bge-small-en-v1.5")
train = [InputExample(texts=[q, pos]) for q, pos in pairs]          # e.g. 5,000 pairs
loader = DataLoader(train, shuffle=True, batch_size=64)
loss = losses.MultipleNegativesRankingLoss(model)
model.fit(train_objectives=[(loader, loss)], epochs=1, warmup_steps=100)
model.save("out/kb-embed-v1")
```

Newer sentence-transformers versions also offer a trainer-based API; check current docs.

**In production:**
- Often cheaper and more impactful for RAG quality than fine-tuning the generator.
- Also consider fine-tuning a reranker (cross-encoder) on the same data.
- Plan the re-indexing job and a dual-index migration (old and new index side by side, switch traffic after eval). See [Module 06](06-embeddings-and-vector-databases.md).

## 12. Cost, time and governance

### 12.1 Cost and time estimates

**In one line:** For most PEFT projects, GPU training cost is small; data preparation, evaluation and maintenance dominate the real cost.

**Analogy:** Like a database migration: running the migration script takes an hour; planning, testing and validating it takes weeks.

**How it works (rough planning, verify with a trial run):**
1. **Training tokens** = examples x average tokens per example x epochs. 5,000 examples x 400 tokens x 2 epochs = 4M tokens.
2. **Throughput** depends on model size, GPU, sequence length and library (Unsloth and packing help). Measure tokens per second on a short run, then extrapolate.
3. **GPU time** = training tokens / throughput. For QLoRA on a 7-8B model with a few million tokens on one modern data-centre GPU, expect on the order of tens of minutes to a few hours.
4. **GPU cost** = GPU hours x hourly price (check current cloud prices). Several runs for hyperparameter search multiply this.
5. **Hosted APIs** usually charge per training token; check current pricing.
6. **People cost:** data collection, labelling, review, eval building, MLOps. Usually much larger.

**Example:**

```text
Trial run: 200 steps at 3,500 tokens/s measured
Full run:  4M tokens / 3,500 tokens/s ~ 19 minutes
5 runs for tuning ~ 1.6 GPU hours
Data labelling: 3,000 examples x 1 min review = 50 person-hours  <- the real cost
```

**In production:** include retraining cadence in the estimate (e.g. quarterly, or when the base model is deprecated).

### 12.2 Governance: licensing, versioning, rollback

**In one line:** Treat datasets, adapters and fine-tuned models as regulated, versioned artefacts with lineage, approval and fast rollback.

**Analogy:** Same as database schema migrations and release management: versioned, reviewed, reversible, audited.

**How it works:**
1. **Data licensing and consent:** confirm you may use the data for training (customer contracts, privacy law, third-party content licenses, provider terms on model outputs).
2. **Base model license:** check the open-weight license for commercial use, attribution, and restrictions on derivatives.
3. **Lineage:** record dataset version (hash), base model ID and revision, code commit, config, metrics, approver. A model registry (MLflow, Hugging Face Hub private repos, cloud registries) stores this.
4. **Versioning:** semantic names like `triage-qlora-v3`; never overwrite artefacts.
5. **Release:** eval gate, shadow, canary, then full rollout; keep the previous version deployed or warm.
6. **Rollback:** switch the route/model name in the gateway config; with multi-LoRA this takes seconds.
7. **Data deletion requests:** if a user asks for their data to be deleted, you may need to retrain without it; keep the data lineage to make this possible.
8. **Safety review:** fine-tuning can weaken a model's safety behaviour; run red-team and refusal tests before release ([Module 14](14-ai-security-guardrails-and-responsible-ai.md)).

**Example:** A model card for `invoice-extract-v5`: base model and revision, LoRA r = 16, dataset `invoices-2026-10` (18,240 examples, PII-scrubbed, legal approval ticket LEG-412), eval results vs v4, known limitations (handwritten invoices), owner, rollback target v4.

**In production:** connect this to LLMOps ([Module 15](15-llmops-and-production-architecture.md)): CI for training configs, automatic evals, and a registry-driven deployment.

## How it works in production

A realistic setup: an insurance company extracts 25 fields from 400,000 claim documents per month. The prototype used a frontier model with a long few-shot prompt; the production system distils that into a fine-tuned small open model served in its own VPC.

```mermaid
flowchart LR
    subgraph Data["Data pipeline (weekly)"]
        L["Production traces<br/>+ human corrections"] --> C["Clean, dedup,<br/>PII scrub"]
        C --> DS["Versioned dataset<br/>(train/val/test)"]
    end
    subgraph Train["Training (on demand)"]
        DS --> T["QLoRA job<br/>(TRL on 1 GPU)"]
        T --> EV["Eval gate<br/>(task, general, safety)"]
        EV --> REG["Model registry<br/>(adapter vN + card)"]
    end
    subgraph Serve["Serving"]
        REG --> V["vLLM multi-LoRA<br/>(base + adapters)"]
        V --> GW["LLM gateway<br/>(route by model name)"]
        GW --> APP["Claims service"]
        APP -->|"low confidence or<br/>validation fail"| FB["Frontier model fallback"]
        APP -->|"still failing"| HQ["Human review queue"]
    end
    HQ --> L
```

- **Flow:** the claims service calls the gateway with model `claims-extract`; the gateway routes to the current adapter version on vLLM; outputs are validated (schema, totals add up, dates parse, policy number exists); failures go to the frontier model, then to humans; human corrections flow back into the dataset.
- **Numbers (illustrative):** about 2,000 input tokens and 300 output tokens per document; the fine-tuned 7B model reaches 95% field-level exact match vs 96% for the frontier model; 6% of documents go to fallback; p95 latency drops from several seconds to under one second; inference cost per document falls by a large factor (measure yours).
- **Retraining:** monthly or when field-level accuracy on the weekly sample drops 2 points; each run is about 1-2 GPU hours; a release needs the eval gate (no field below 90%, general and safety checks pass) and a 10% canary.
- **Failure modes:**
  - **New document layout from a partner:** accuracy drops for that partner. Fallback catches it; add examples; retrain.
  - **Base model deprecation or a new better base:** re-run the pipeline on the new base, compare, migrate.
  - **Template mismatch after a library upgrade:** outputs never stop or break format. Pinned versions plus a smoke-test eval in CI catch it.
  - **PII leakage:** an adapter trained on unscrubbed data regurgitates a claimant name. PII scrubbing plus memorisation tests (prompt with partial records) before release.
  - **Silent drift:** the label distribution changes. Weekly sampled human review and dashboards.
- **Rollback:** the gateway maps `claims-extract` to `adapter-v7`; switching back to `v6` is a config change, effective in seconds.

## Common mistakes and anti-patterns

- **Fine-tuning to add knowledge.** The model memorises unreliably, cannot cite, and goes stale. Instead: RAG for facts; fine-tune for behaviour.
- **Skipping the prompt baseline.** You cannot prove fine-tuning helped. Instead: always compare against the best few-shot prompt on the same test set.
- **Lots of noisy data.** Noise teaches noise. Instead: fewer, expert-reviewed, consistent examples.
- **Evaluating on training-like data.** Duplicates across splits inflate scores. Instead: dedup, then split by entity or time; freeze the test set.
- **Chat template mismatch.** The model rambles or never stops. Instead: use `apply_chat_template` in both training and inference, with the same system prompt.
- **Only measuring the target task.** Forgetting and safety regressions go unnoticed. Instead: add general and safety eval sets.
- **Too many epochs or too high a learning rate.** Overfitting and forgetting. Instead: 1-3 epochs, early stopping on the validation task metric.
- **Training only on synthetic data.** It fails on messy real inputs. Instead: anchor with real data; evaluate only on real data.
- **No lineage.** You cannot reproduce or delete data. Instead: version datasets, configs, base revisions and artefacts in a registry.
- **Ignoring licenses and terms.** Legal risk. Instead: review base model licenses, data rights and provider terms on outputs.
- **One giant fine-tuned model per customer.** GPU waste. Instead: multi-LoRA serving on a shared base.
- **Forgetting re-indexing after fine-tuning an embedding model.** Old and new vectors are incompatible. Instead: plan a full re-embed and a dual-index cutover.

## Tech lead lens

- **Decisions you own:**
  - Whether to fine-tune at all (documented against the prompt and RAG baselines).
  - Hosted vs self-hosted fine-tuning.
  - Base model choice and license.
  - Data sources and consent; ship criteria; retraining cadence; serving strategy (merged vs multi-LoRA).
- **Trade-offs:**
  - Hosted API: fast and no ops, but less control, weights not portable, data leaves your environment.
  - Self-hosted: control, privacy and portability, but GPU and MLOps burden.
  - LoRA vs full fine-tuning: cheap, mergeable and less forgetting vs maximum capacity.
  - Fine-tuned small model vs prompted large model: lower cost and latency at volume vs flexibility and faster iteration.
- **Build vs buy:** start with a hosted fine-tune or a single-GPU QLoRA run to prove value; invest in a training pipeline only when you have repeated needs (several tasks, regular retraining).
- **Explaining to stakeholders:** "We are not teaching the model new facts; those come from our documents. We are teaching it our format and task, so a small model can do the job faster and cheaper. We keep the old version ready and can switch back in seconds."
- **What to measure:** task metrics vs baseline, per-class/field metrics, general and safety regression scores, latency and cost per 1,000 requests, fallback rate, drift in production samples, time from data change to deployed model.
- **Team skills:** data curation and labelling guidelines, eval design, basic PyTorch/Transformers, GPU ops (or a platform team). The hard part is data and evals, not the training code.

## Hands-on lab

**Goal:** QLoRA fine-tune a small open model on a classification dataset with TRL, then compare with zero-shot and few-shot baselines on the same test set.

**Setup:**
- A GPU with at least 12-16 GB is comfortable (a free or low-cost cloud notebook GPU works for a 0.5B model). On an older GPU without bf16 support (e.g. T4), use `torch.float16` and `fp16=True` instead of bf16.
- Dataset: AG News (4 classes: World, Sports, Business, Sci/Tech). Swap in your own tickets later with the same format.
- Model: `Qwen/Qwen2.5-0.5B-Instruct` (small and fast); try a 1.5B-3B model after it works.

```bash
pip install "transformers" "datasets" "peft" "trl" "bitsandbytes" "accelerate"
```

TRL and PEFT argument names change between versions (e.g. `max_seq_length` became `max_length` in newer TRL). If a keyword fails, check the docs for your installed version.

**Step 1: data**

```python
import torch
from datasets import load_dataset

MODEL_ID = "Qwen/Qwen2.5-0.5B-Instruct"
LABELS = ["World", "Sports", "Business", "SciTech"]
SYSTEM = ("Classify the news text into exactly one of: World, Sports, Business, SciTech. "
          "Reply with the label only.")

ds = load_dataset("fancyzhx/ag_news")
train_raw = ds["train"].shuffle(seed=42).select(range(2200))
test_raw = ds["test"].shuffle(seed=42).select(range(500))

def to_chat(ex):
    return {"messages": [
        {"role": "system", "content": SYSTEM},
        {"role": "user", "content": ex["text"]},
        {"role": "assistant", "content": LABELS[ex["label"]]},
    ]}

chat = train_raw.map(to_chat, remove_columns=train_raw.column_names)
train, val = chat.select(range(2000)), chat.select(range(2000, 2200))
```

**Step 2: baseline (zero-shot and few-shot) with the same small model**

```python
from transformers import AutoTokenizer, AutoModelForCausalLM

tok = AutoTokenizer.from_pretrained(MODEL_ID)
base = AutoModelForCausalLM.from_pretrained(MODEL_ID, torch_dtype=torch.bfloat16, device_map="auto")

FEW_SHOT = [(train_raw[i]["text"], LABELS[train_raw[i]["label"]]) for i in range(8)]

@torch.no_grad()
def predict(model, text, few_shot=None):
    msgs = [{"role": "system", "content": SYSTEM}]
    for t, l in (few_shot or []):
        msgs += [{"role": "user", "content": t}, {"role": "assistant", "content": l}]
    msgs.append({"role": "user", "content": text})
    ids = tok.apply_chat_template(msgs, add_generation_prompt=True, return_tensors="pt").to(model.device)
    out = model.generate(ids, max_new_tokens=5, do_sample=False)
    ans = tok.decode(out[0, ids.shape[1]:], skip_special_tokens=True).strip().lower()
    return next((l for l in LABELS if ans.startswith(l.lower())), "INVALID")

def evaluate(model, few_shot=None):
    preds = [predict(model, ex["text"], few_shot) for ex in test_raw]
    gold = [LABELS[ex["label"]] for ex in test_raw]
    acc = sum(p == g for p, g in zip(preds, gold)) / len(gold)
    invalid = preds.count("INVALID") / len(preds)
    return acc, invalid

print("zero-shot:", evaluate(base))
print("few-shot :", evaluate(base, FEW_SHOT))
del base; torch.cuda.empty_cache()
```

**Step 3: QLoRA fine-tune with TRL**

```python
from transformers import BitsAndBytesConfig
from peft import LoraConfig
from trl import SFTTrainer, SFTConfig

bnb = BitsAndBytesConfig(
    load_in_4bit=True, bnb_4bit_quant_type="nf4",
    bnb_4bit_compute_dtype=torch.bfloat16, bnb_4bit_use_double_quant=True)
model = AutoModelForCausalLM.from_pretrained(MODEL_ID, quantization_config=bnb, device_map="auto")

peft_config = LoraConfig(
    r=16, lora_alpha=32, lora_dropout=0.05,
    target_modules="all-linear", task_type="CAUSAL_LM")

args = SFTConfig(
    output_dir="out/agnews-qlora",
    num_train_epochs=2,
    per_device_train_batch_size=8,
    gradient_accumulation_steps=2,          # effective batch 16 -> 250 steps for 2,000 x 2 epochs
    learning_rate=2e-4,
    lr_scheduler_type="cosine",
    warmup_ratio=0.03,
    logging_steps=20,
    eval_strategy="steps", eval_steps=50,
    save_strategy="epoch",
    bf16=True,
    max_length=256,
    gradient_checkpointing=True,
    report_to="none",
)
# Newer TRL versions can restrict the loss to assistant tokens (completion-only loss); check the SFTConfig docs.

trainer = SFTTrainer(model=model, args=args, train_dataset=train, eval_dataset=val,
                     peft_config=peft_config, processing_class=tok)
trainer.model.print_trainable_parameters()
trainer.train()
trainer.save_model("out/agnews-qlora/adapter")
print("peak GPU memory GB:", torch.cuda.max_memory_allocated() / 1e9)
```

**Step 4: evaluate the fine-tuned model on the same test set**

```python
ft = trainer.model
ft.eval()
ft.config.use_cache = True
print("fine-tuned zero-shot:", evaluate(ft))
```

**Step 5: record results**

```text
| Setup                         | Accuracy | Invalid outputs | Prompt tokens/call |
| 0.5B zero-shot                |          |                 | ~80                |
| 0.5B 8-shot                   |          |                 | ~700               |
| 0.5B QLoRA (no examples)      |          |                 | ~80                |
| (optional) API model 8-shot   |          |                 | ~700               |
```

**Stretch goals:**
1. Train on 250, 500, 1,000 and 2,000 examples and plot accuracy vs data size.
2. Try r = 4, 16 and 64. Does a higher rank help on this task?
3. Check forgetting: ask both the base and the fine-tuned model three general questions ("Explain idempotency"). Does the fine-tuned model reply with a news label?
4. Merge the adapter (Section 10.1) and serve it with vLLM; call it from Spring AI using the OpenAI-compatible endpoint.

**Expected result:**
- Trainable parameters printed are a small fraction of the model (on the order of 1-2% for a 0.5B model with all-linear targets at r = 16).
- Validation loss falls quickly in the first 100 steps then flattens.
- The fine-tuned model has near-zero invalid outputs and clearly higher accuracy than the zero-shot baseline of the same model; few-shot sits in between. Exact numbers vary by model, seed and library version; what matters is the comparison on the same test set.
- Peak memory for the 0.5B QLoRA run is a few GB, so it fits on small GPUs.
- Stretch 3 often shows some forgetting: the narrow model tends to answer everything with a label.

## Interview questions and answers

### Basic

**Q1. What is fine-tuning and how is it different from prompting and RAG?** `Basic`

<details><summary>Answer</summary>

- Fine-tuning updates model weights on your examples; prompting changes only the input; RAG adds retrieved knowledge to the input at query time.
- Fine-tuning: behaviour, format, style, narrow task skill, cost/latency at volume.
- RAG: facts, freshness, citations, access control.
- Prompting: fastest to iterate; the baseline for everything.
- Example: incident-summary format is a fine-tuning (or prompting) problem; "what is our refund policy?" is a RAG problem.

**What the interviewer looks for:** a clear knowledge-vs-behaviour split.
**Likely follow-up:** Can you combine them? Yes; a fine-tuned model can use RAG, e.g. fine-tuned to cite sources in your format.

</details>

**Q2. What is PEFT and why is it popular?** `Basic`

<details><summary>Answer</summary>

- Parameter-efficient fine-tuning freezes the base model and trains a small number of parameters (LoRA, QLoRA, adapters, prompt tuning).
- Much less GPU memory (no gradients or optimizer states for frozen weights), faster, and tiny artefacts (MBs vs GBs).
- Many adapters can share one base model at serving time.
- Quality is usually close to full fine-tuning on narrow tasks.

**What the interviewer looks for:** knowing why memory drops (optimizer states).
**Likely follow-up:** When would you do full fine-tuning? Large datasets and big domain shifts, with the budget and GPUs.

</details>

**Q3. Explain LoRA in simple terms.** `Basic`

<details><summary>Answer</summary>

- Keep the original weight matrix W frozen; learn a small low-rank update `B x A` with rank r (e.g. 16).
- Output: `W x + (alpha/r) B A x`; B starts at zero so training starts from the base behaviour.
- Example: a 4096 x 4096 matrix has 16.8M parameters; LoRA r = 16 adds 131k (0.78%).
- It can be merged into W after training, so there is no inference overhead.

**What the interviewer looks for:** the low-rank idea, the zero initialisation, mergeability.
**Likely follow-up:** What do r and alpha control? r is the capacity of the update; alpha/r scales its magnitude, similar to a learning-rate multiplier.

</details>

**Q4. What is QLoRA?** `Basic`

<details><summary>Answer</summary>

- LoRA on a frozen base model quantized to 4-bit (NF4), with double quantization and paged optimizers.
- Weights are dequantized to bf16 for computation; only the adapters train.
- Lets a 7B model fine-tune on a 16-24 GB GPU; the paper fine-tuned 65B on one 48 GB GPU.
- Trade-off: slower than 16-bit LoRA due to dequantization.

**What the interviewer looks for:** knowing what is quantized (the base) and what is not (the adapters).
**Likely follow-up:** Is the served model 4-bit? Your choice: serve 4-bit base plus adapter, or merge into a 16-bit base; evaluate the deployed artefact.

</details>

**Q5. How much data do you need to fine-tune?** `Basic`

<details><summary>Answer</summary>

- It depends on the task; quality matters more than quantity.
- Rules of thumb: hundreds for format/style; about 1,000-10,000 for narrow classification/extraction; tens of thousands or more for broad behaviour or distillation.
- Find out empirically: train on 25/50/100% and plot the eval; stop when it plateaus.
- Clean, consistent, expert-reviewed examples beat large noisy sets.

**What the interviewer looks for:** an empirical approach rather than a magic number.
**Likely follow-up:** What if you have only 100 examples? Prompting with few-shot, synthetic augmentation with careful filtering, or KTO/DPO on feedback later.

</details>

**Q6. What is catastrophic forgetting?** `Basic`

<details><summary>Answer</summary>

- Losing general abilities or earlier skills after fine-tuning on narrow data.
- Example: a JSON-extraction fine-tune answers "hi" with JSON and its refusals weaken.
- Mitigate: LoRA, low learning rate, few epochs, mix in general data, keep the task system prompt, evaluate general and safety sets.

**What the interviewer looks for:** causes and concrete mitigations.
**Likely follow-up:** Does LoRA prevent forgetting? It reduces it but does not eliminate it; measure.

</details>

### Intermediate

**Q7. How do you decide between RAG and fine-tuning for a new use case?** `Intermediate`

<details><summary>Answer</summary>

- Is the gap knowledge (facts, freshness, citations, permissions)? Use RAG.
- Is the gap behaviour (format, tone, narrow skill) or economics (volume, latency)? Consider fine-tuning after prompting fails or costs too much.
- Check data availability and maintenance capacity (retraining when the base changes).
- Prove it: a baseline prompt (plus RAG) eval vs a fine-tuned eval on the same held-out set.
- Often both: RAG for facts plus a fine-tuned small model for format and cost.

**What the interviewer looks for:** a structured framework with eval evidence.
**Likely follow-up:** Why not fine-tune on the company wiki? Unreliable recall, no citations, stale on every change, and hallucinations persist.

</details>

**Q8. Estimate GPU memory to fine-tune a 7B model: full, LoRA and QLoRA.** `Intermediate`

<details><summary>Answer</summary>

- Full mixed-precision AdamW: about 16 bytes/param (2 weights + 2 grads + 4 fp32 master + 8 Adam) = about 112 GB plus activations, so multiple 80 GB GPUs with sharding.
- LoRA with bf16 base: 14 GB weights + small adapter states (~0.3 GB for ~17M params) + activations, so a 24-40 GB GPU.
- QLoRA: about 3.5-4 GB base + adapters + activations, so a 16-24 GB GPU.
- Activations grow with batch size x sequence length; use gradient checkpointing, smaller micro-batches and accumulation.

**What the interviewer looks for:** bytes-per-parameter reasoning and the role of activations.
**Likely follow-up:** And inference for 70B in bf16? About 140 GB of weights plus KV cache, so at least two 80 GB GPUs, or quantize to 4-bit (~35 GB).

</details>

**Q9. Which layers do you apply LoRA to and how do you pick r and alpha?** `Intermediate`

<details><summary>Answer</summary>

- The original paper used attention query and value projections; today all linear layers (q, k, v, o, gate, up, down) are common and often better.
- Start with r = 16, alpha = 16-32, dropout 0.05, learning rate about 1e-4 to 2e-4.
- Higher r for harder or broader tasks; lower r for simple format tasks. Sweep r in {8, 16, 64} on the validation set.
- Remember the effective scale is alpha/r; changing r without alpha changes the update magnitude.

**What the interviewer looks for:** practical defaults and an eval-driven sweep.
**Likely follow-up:** Why is the LoRA learning rate higher than for full fine-tuning? Few parameters start at zero and need larger steps; the frozen base limits damage.

</details>

**Q10. How do you prepare a fine-tuning dataset from production data?** `Intermediate`

<details><summary>Answer</summary>

1. Collect real inputs and verified outputs (human corrections are gold).
2. Clean: remove empty, garbled and irrelevant examples.
3. Dedup exact and near-duplicates.
4. Scrub PII with Presidio, regex and NER.
5. Check label consistency (double-label a sample, measure agreement).
6. Format with the chat template and the same system prompt as at inference.
7. Split by entity or time; freeze the test set.
8. Write a data card and get legal/privacy approval.

**What the interviewer looks for:** leakage prevention, PII handling, template consistency.
**Likely follow-up:** Why split by customer? Otherwise near-identical tickets from one customer appear in both train and test and inflate scores.

</details>

**Q11. What are the risks of synthetic training data and how do you mitigate them?** `Intermediate`

<details><summary>Answer</summary>

- Risks:
  - Low diversity (repetitive patterns).
  - Teacher errors becoming labels.
  - Bias amplification and unrealistic style.
  - Model collapse with recursive training.
  - Provider terms restricting training on outputs.
- Mitigations: diverse generation prompts (personas, lengths, edge cases), validation rules and judge filtering, human review of samples, mixing with real data, and evaluating only on real held-out data.

**What the interviewer looks for:** knowing synthetic data is a tool with failure modes.
**Likely follow-up:** How do you measure diversity? Embedding-space coverage and clustering, n-gram overlap, and comparing distributions with real data.

</details>

**Q12. Compare DPO, ORPO and KTO.** `Intermediate`

<details><summary>Answer</summary>

- DPO: chosen/rejected pairs, frozen reference model, `beta` limits drift; usually after SFT.
- ORPO: one stage combining SFT and preference (odds-ratio penalty); no reference model, so less memory.
- KTO: single outputs labelled desirable or undesirable; no pairs needed, fits thumbs-up/down logs.
- Choose based on the data you have (pairs vs binary feedback) and compute budget; evaluate all against the SFT baseline.

**What the interviewer looks for:** matching the method to the data shape.
**Likely follow-up:** Why do preference tuning at all after SFT? SFT teaches what to say; preferences teach which of several plausible answers is better (tone, conciseness, avoiding failure modes).

</details>

**Q13. What is distillation and when would you use it?** `Intermediate`

<details><summary>Answer</summary>

- Train a small student to imitate a large teacher.
- Sequence-level: generate teacher outputs on real inputs, filter, SFT the student. Logit-level: match teacher probability distributions (needs logits).
- Use when a large model works but is too slow or expensive at volume; the classic path is prototype with a frontier model, then distil.
- Route uncertain cases back to the teacher.
- Check the teacher provider's terms on training with outputs.

**What the interviewer looks for:** a cost/latency motivation and the fallback design.
**Likely follow-up:** Why are soft labels better than hard labels? They carry information about similar classes ("dark knowledge"), giving a richer training signal.

</details>

**Q14. How do you serve many fine-tuned variants efficiently?** `Intermediate`

<details><summary>Answer</summary>

- Multi-LoRA serving: one base model in GPU memory, adapters loaded per request; batches mix adapters.
- Tools: vLLM (`--enable-lora`, `--lora-modules`), LoRAX; research systems S-LoRA and Punica.
- Request selects the adapter by model name; the gateway maps logical names to versions.
- Trade-offs: some overhead vs merged models; limits on the number of active adapters and max rank.
- For one high-traffic model, merge the adapter for maximum throughput.

**What the interviewer looks for:** knowing merged vs multi-LoRA trade-offs.
**Likely follow-up:** How do you roll back? Point the logical model name back to the previous adapter version in gateway config.

</details>

### Advanced

**Q15. Why does LoRA work? What does "low intrinsic rank" mean?** `Advanced`

<details><summary>Answer</summary>

- Pretrained models already contain most capabilities; adaptation needs a change in a few directions of weight space.
- The update matrix `delta W` can be approximated by a low-rank product `B A` without much loss; the LoRA paper showed small r works well.
- Low rank acts as a regulariser: less capacity to memorise noise, less forgetting.
- Limits: for large distribution shifts (new language, new domain vocabulary) low rank may be insufficient, so use higher r, more layers, full fine-tuning or continued pretraining.

**What the interviewer looks for:** a conceptual grasp beyond the formula.
**Likely follow-up:** What is DoRA? A LoRA variant that decomposes weights into magnitude and direction and adapts them separately, often improving quality at similar cost.

</details>

**Q16. Design an evaluation to decide whether to ship a fine-tuned model.** `Advanced`

<details><summary>Answer</summary>

- **Baselines:** base zero-shot, base few-shot (best prompt), frontier few-shot, the current production system.
- **Held-out real test set**, split by entity or time, frozen.
- **Metrics:** task (accuracy/F1 per class, field exact-match), format validity, calibration/confidence, latency, cost.
- **Regression sets:** general instructions, safety/refusals, memorisation probes (PII).
- **Ship criteria** set in advance (e.g. at least 2 points over the baseline, no class below 85%, no safety regressions).
- **Then:** shadow traffic, canary, monitoring.

**What the interviewer looks for:** pre-registered criteria and regression coverage.
**Likely follow-up:** How do you test memorisation? Prompt with partial training records and check whether the model completes the private parts.

</details>

**Q17. How would you fine-tune an embedding model for a RAG system?** `Advanced`

<details><summary>Answer</summary>

- Data: (query, relevant passage) pairs from search logs, ticket-to-KB links, or LLM-generated questions per chunk; mine hard negatives with the current model.
- Train with a contrastive loss (e.g. Multiple Negatives Ranking Loss in sentence-transformers); larger batches give more in-batch negatives.
- Evaluate recall@k, MRR and NDCG on real held-out queries vs the base model.
- Re-embed the entire corpus; dual-index cutover; version the index with the model.
- Consider fine-tuning a reranker too; often a cheaper win than tuning the generator.

**What the interviewer looks for:** hard negatives, retrieval metrics, re-indexing operations.
**Likely follow-up:** Why are hard negatives important? Random negatives are too easy; hard ones teach the fine distinctions your users care about.

</details>

**Q18. Hosted fine-tuning API vs self-hosted open model: how do you choose?** `Advanced`

<details><summary>Answer</summary>

- Hosted: fastest start, no GPUs, managed serving; limited bases and knobs, data leaves your environment, usually no weight download (lock-in), possible inference price premium.
- Self-hosted: full control, privacy, portability, multi-LoRA economics, any method (DPO, GRPO); you own GPUs, MLOps, safety and upgrades.
- Decide on: data sensitivity and residency, volume and cost model, required methods, team skills, exit strategy.
- Common path: prove value hosted (or with a single-GPU QLoRA), then move high-volume workloads to self-hosted.

**What the interviewer looks for:** TCO and lock-in thinking.
**Likely follow-up:** What is the exit risk of hosted fine-tuning? If the provider deprecates the base model, you must retrain on a new base; keep your dataset and evals portable.

</details>

**Q19. How do you handle base model upgrades for a fine-tuned system?** `Advanced`

<details><summary>Answer</summary>

- Adapters are tied to one base model revision; they do not transfer to a new base.
- Keep the pipeline reproducible: versioned dataset, configs, eval suite.
- On a new base: first evaluate the new base with prompting (it may no longer need fine-tuning), then retrain the adapter, compare against the current production model, shadow, canary.
- Track provider deprecation dates; budget periodic retraining.

**What the interviewer looks for:** treating fine-tuning as a maintained pipeline, not a one-off.
**Likely follow-up:** What is the most valuable artefact? The curated dataset and eval suite; models are reproducible from them.

</details>

**Q20. When would you use RL fine-tuning instead of SFT?** `Advanced`

<details><summary>Answer</summary>

- When outcomes are verifiable but exact target outputs are not unique or are expensive to write: code passing tests, SQL result-set match, extraction matching ground-truth fields, maths answers.
- RL lets the model discover strategies that maximise reward; SFT only imitates.
- Costs: sampling many outputs, reward design, instability, reward hacking (e.g. gaming a weak grader).
- Typical path: SFT first for format, then RL (e.g. GRPO) for task success.

**What the interviewer looks for:** knowing the verifiable-reward condition and the risks.
**Likely follow-up:** Example of reward hacking? A test-based reward where the model special-cases the test inputs; mitigate with hidden tests and diverse graders.

</details>

### Scenario and system-design

**Q21. A team fine-tuned a model on 50,000 internal wiki pages so it can answer employee questions, but it still hallucinates and gives outdated answers. What do you recommend?** `Scenario`

<details><summary>Answer</summary>

- **Diagnosis:** they used fine-tuning for knowledge. Recall of specific facts from weights is unreliable, there are no citations, and every wiki change needs retraining.
- **Recommend:** RAG over the wiki with access-controlled retrieval, citations, "I don't know" handling, and a freshness pipeline (re-index on page change).
- **Keep fine-tuning only for behaviour,** if needed: answer format, tone, citation style.
- **Prove it:** a golden Q&A set from real employee questions; compare fine-tuned-only vs RAG on correctness and groundedness.

**What the interviewer looks for:** recognising the classic misuse and redirecting.
**Likely follow-up:** Any case where fine-tuning on documents helps? Continued pretraining for deep domain language or jargon, combined with RAG for facts.

</details>

**Q22. Your fine-tuned classifier scored 97% offline but 84% in production. What happened?** `Scenario`

<details><summary>Answer</summary>

- **Likely causes:**
  - Leakage: duplicates or the same customers in train and test.
  - Distribution shift: new products, languages, longer inputs.
  - Template or system-prompt mismatch between training and serving.
  - Different preprocessing (truncation, PII placeholders).
  - Serving a different artefact (merged and quantized) than the one evaluated.
- **Steps:**
  1. Label 300 recent production samples and measure.
  2. Diff the training vs serving prompts token by token.
  3. Check dedup and splits.
  4. Evaluate the exact serving artefact.
- **Fix:** re-split by entity or time, add the new data, align templates, add a CI smoke-eval against the serving endpoint, add drift monitoring.

**What the interviewer looks for:** a systematic leakage, skew and drift checklist.
**Likely follow-up:** How do you catch this before launch? Shadow deployment on live traffic with sampled human labels.

</details>

**Q23. You are paying a lot for a frontier model doing invoice extraction at 2M documents a month. Leadership wants costs cut by 70% without losing quality. Plan it.** `Scenario`

<details><summary>Answer</summary>

1. **Baseline:** current accuracy per field on a 1,000-document golden set, cost per document, latency.
2. **Quick wins:** shorter prompt, prompt caching, structured output, smaller frontier tier; re-measure.
3. **Distillation:** collect teacher outputs on about 20k real documents, filter with validation rules (totals sum, dates valid), human-review a sample, QLoRA-fine-tune a 7-8B open model.
4. **Evaluate:** field-level accuracy vs the teacher; ship criteria agreed in advance.
5. **Serve:** vLLM in your VPC or a managed open-model endpoint, plus a cascade (student first; validation failure or low confidence goes to the teacher).
6. **Measure:** the fallback rate determines the real savings (e.g. 8% fallback still cuts most of the cost).
7. **Operate:** monthly retraining from corrections, a registry, and rollback.

**What the interviewer looks for:** a cascade design, measured savings, a quality guard.
**Likely follow-up:** How do you get confidence for routing? Validation rules, token logprobs on key fields, and agreement between two cheap passes.

</details>

**Q24. Fifty enterprise customers each want the assistant to write in their own brand voice. How do you design this?** `Scenario`

<details><summary>Answer</summary>

- **Start cheap:** a per-customer style guide plus examples in the prompt (cached prefix). It may be enough; eval with each customer's samples.
- **If not enough:** one LoRA adapter per customer on a shared base, trained on that customer's approved content (a few hundred examples each).
- **Serve** with multi-LoRA (vLLM/LoRAX); route by tenant ID; version adapters per tenant.
- **Isolation:** strictly separate training data per tenant; contract terms for data use; per-tenant evals; no cross-tenant leakage tests.
- **Ops:** automated training pipeline, per-tenant rollback, retraining when the base changes.

**What the interviewer looks for:** a prompt-first approach, multi-tenant adapter economics, data isolation.
**Likely follow-up:** Cost of 50 adapters? Storage is trivial (tens of MB each); serving shares one base, so GPU cost is close to a single model plus modest overhead.

</details>

**Q25. After DPO training on user feedback, your support model became very short and sometimes refuses valid requests. Diagnose and fix.** `Scenario`

<details><summary>Answer</summary>

- **Diagnosis:** preference data bias (users up-voted short answers; refusals were rarely down-voted), `beta` too low (the model drifted far from the reference), or too many epochs.
- **Check:**
  - Length distribution of chosen vs rejected examples.
  - Refusal rate on a benign-request eval.
  - The KL/divergence from the reference model.
- **Fix:**
  - Rebalance the data (pairs where the longer, complete answer wins).
  - Add pairs penalising unnecessary refusals.
  - Increase `beta` and reduce epochs.
  - Mix in SFT data.
  - Add length and refusal metrics to the eval gate.

**What the interviewer looks for:** understanding that preference tuning optimises whatever the data rewards.
**Likely follow-up:** How do you prevent it next time? Pre-defined regression metrics (length, refusal, helpfulness rubric) in the ship criteria.

</details>

**Q26. Legal asks whether you can delete a specific customer's data from your fine-tuned model. How do you answer and what do you build?** `Scenario`

<details><summary>Answer</summary>

- **Honest answer:** you cannot reliably remove specific data from trained weights; "machine unlearning" is still a research area. The reliable method is to retrain without that data.
- **Build:**
  1. Data lineage (which dataset versions contain which customer's records).
  2. A reproducible training pipeline so retraining is routine.
  3. PII scrubbing before training to minimise exposure.
  4. Per-tenant adapters where possible, so deletion means deleting or retraining one small adapter.
  5. Memorisation tests.
- **Policy:** define the SLA for deletion requests with legal, and prefer RAG for customer-specific data (deleting from an index is immediate).

**What the interviewer looks for:** accuracy about unlearning limits and architecture that makes compliance feasible.
**Likely follow-up:** Why does RAG help compliance? The data lives in a store you can delete from, filter by permission and audit, not in model weights.

</details>

## Cheat sheet

- Ladder: prompting -> RAG -> fine-tuning -> (continued) pretraining. Use the cheapest rung that passes the eval.
- Fine-tune for behaviour, format, style, narrow skill, cost and latency. RAG for knowledge.
- Always beat a strong few-shot baseline on the same held-out real test set.
- LoRA: `W x + (alpha/r) B A x`, B initialised to 0, r 8-64, alpha about r to 2r, target all linear layers, learning rate about 1e-4 to 2e-4.
- LoRA r = 16 on a 4096 x 4096 matrix: 131k params vs 16.8M (0.78%).
- QLoRA: 4-bit NF4 frozen base + bf16 LoRA + double quantization + paged optimizers; 65B on one 48 GB GPU (paper).
- Memory per param: bf16 2 B, int8 1 B, 4-bit 0.5 B; full AdamW mixed-precision training about 16 B/param.
- 7B: inference about 14 GB; full fine-tune about 112 GB + activations; LoRA about 14 GB + activations; QLoRA about 4 GB + activations.
- Effective batch = micro-batch x gradient accumulation x GPUs; gradient checkpointing trades compute for memory.
- Data: quality > quantity; hundreds (format) to thousands (narrow task) to tens of thousands (broad); dedup, PII scrub, split by entity or time.
- Same chat template and system prompt in training and inference.
- Synthetic data: useful but risks low diversity, propagated errors, collapse and licence terms; evaluate on real data only.
- SFT first; then DPO (pairs + reference), ORPO (one stage, no reference), KTO (binary labels); RL (GRPO/PPO) for verifiable rewards.
- Distillation: teacher outputs -> student SFT; cascade with teacher fallback; check terms of use.
- Forgetting: LoRA, low learning rate, 1-3 epochs, mix general data, general and safety evals.
- Serving: merge (`merge_and_unload`) for one hot model; multi-LoRA (vLLM `--enable-lora`, LoRAX) for many variants.
- Embedding fine-tune: (query, positive) pairs + hard negatives + MNRL; measure recall@k/NDCG; re-embed the whole corpus.
- Governance: data rights, base licence, lineage, registry, eval gate, canary, instant rollback; unlearning means retraining.

## Further reading

- "LoRA: Low-Rank Adaptation of Large Language Models" (Hu et al., 2021): https://arxiv.org/abs/2106.09685
- "QLoRA: Efficient Finetuning of Quantized LLMs" (Dettmers et al., 2023): https://arxiv.org/abs/2305.14314
- "Direct Preference Optimization" (Rafailov et al., 2023): https://arxiv.org/abs/2305.18290
- "Distilling the Knowledge in a Neural Network" (Hinton, Vinyals, Dean, 2015): https://arxiv.org/abs/1503.02531
- Hugging Face TRL documentation: https://huggingface.co/docs/trl
- Hugging Face PEFT documentation: https://huggingface.co/docs/peft

Next: [Module 09: AI agents fundamentals](09-ai-agents-fundamentals.md)
