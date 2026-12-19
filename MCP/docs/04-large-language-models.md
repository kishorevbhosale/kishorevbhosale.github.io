# Module 04: Large language models

> **Why this matters for you:** Every GenAI feature you build or review is a remote call to a large language model (LLM). If you understand how the model was trained, how it picks each token, and how it is billed and rate-limited, you can design features that are fast, cheap and reliable, and you can explain them to stakeholders and interviewers with confidence.
> **Time:** 6-8 hours | **Prerequisites:** [Module 01](01-ai-ml-foundations.md), [Module 02](02-neural-networks-and-deep-learning.md), [Module 03](03-nlp-embeddings-and-transformers.md)

## Learning goals

- After this module you can explain an LLM as a next-token predictor trained at scale, and why that simple objective produces useful behaviour.
- After this module you can walk through the full training pipeline: pretraining, supervised fine-tuning, preference alignment (RLHF, DPO, RLAIF) and reasoning training with reinforcement learning on verifiable rewards.
- After this module you can explain scaling laws, the Chinchilla result and the debate around emergent abilities.
- After this module you can control generation with temperature, top-k, top-p, min-p, penalties, stop sequences and max tokens, and explain why "temperature 0" is still not fully deterministic.
- After this module you can estimate the token cost and latency (TTFT, tokens per second) of a feature, and use prompt caching to cut both.
- After this module you can implement streaming responses (SSE) end to end in a Spring backend.
- After this module you can explain why LLMs hallucinate and list concrete mitigations.
- After this module you can choose between open-weight and closed models, small and large models, reasoning and non-reasoning models, using quality, cost, latency, privacy, license and data residency.

## The big picture

```mermaid
flowchart LR
    A["Web-scale text<br/>(trillions of tokens)"] --> B["Pretraining<br/>(next-token prediction)"]
    B --> C["Base model"]
    C --> D["SFT / instruction tuning"]
    D --> E["Preference alignment<br/>(RLHF, DPO, RLAIF)"]
    E --> F["Reasoning RL<br/>(verifiable rewards)"]
    F --> G["Chat / reasoning model"]
    G --> H["Inference API<br/>(sampling, streaming)"]
    H --> I["Your backend<br/>(Spring AI, LangChain4j)"]
```

- **Pretraining** teaches the model language and world knowledge by predicting the next token on huge amounts of text. This is about 90%+ of the compute.
- **The base model** is a strong autocompleter, not an assistant. Ask it a question and it may continue with more questions.
- **SFT (supervised fine-tuning)** teaches the assistant format: follow instructions, answer in turns.
- **Preference alignment** teaches which of several answers humans (or an AI judge) prefer: helpful, honest, harmless.
- **Reasoning RL** teaches the model to think longer before answering on problems with checkable answers (maths, code).
- **Inference** turns the model into a service: each output token is sampled from a probability distribution that you control with parameters.
- **Your backend** sees an HTTP API billed per token, with rate limits, latency and failure modes like any other dependency.

## 1. What an LLM is

### 1.1 A next-token predictor at scale

**In one line:** An LLM is a transformer neural network trained to predict the next token in a sequence, made large enough (billions of parameters) and trained on enough text (trillions of tokens) that predicting well requires learning grammar, facts and reasoning patterns.

**Analogy:** Think of the autocomplete in your IDE. It suggests the next word from what you typed. An LLM is the same idea, but it has read a large part of the public internet, books and code, so its "autocomplete" can finish a SQL query, a legal clause or a Java class.

**How it works:**
1. Your text is split into tokens (sub-word pieces, see [Module 03](03-nlp-embeddings-and-transformers.md)). "Spring Boot" might be 2-3 tokens.
2. Each token becomes an embedding vector. The transformer layers mix information across positions using attention.
3. The final layer outputs one score (a **logit**) for every token in the vocabulary (often 32k to 200k+ tokens).
4. Softmax turns logits into probabilities. A decoding strategy picks one token.
5. The chosen token is appended to the input, and the loop repeats until a stop condition. This is called **autoregressive** generation.

**Example:**

```text
Input:  "The capital of France is"
Model probabilities for next token:
  " Paris"   0.92
  " a"       0.03
  " the"     0.02
  " located" 0.01
  ...        (rest of vocabulary shares 0.02)
Picked: " Paris"  -> new input "The capital of France is Paris" -> next step
```

**In production:**
- Every output token is one forward pass through the network. That is why output tokens are slower and pricier than input tokens (input tokens are processed in parallel in one pass).
- The model has no database lookup. "Knowledge" is compressed into weights, which is why it can be wrong with confidence (Section 7).
- Parameter count drives memory and cost: a 7B model in 16-bit needs about 14 GB just for weights (7B x 2 bytes). See [Module 12](12-llm-inference-serving-and-optimization.md) for serving.

### 1.2 Why "just predicting the next token" is powerful

**In one line:** To predict the next token of real text well, the model must implicitly learn the structure that produced the text: syntax, facts, logic, code semantics and even some theory of what the writer intends.

**Analogy:** To predict the next log line of a service perfectly, you would have to understand the service's code paths. Prediction forces understanding of the generator.

**How it works:**
1. The loss is cross-entropy: how surprised the model is by the true next token.
2. Lowering loss on billions of diverse examples rewards general patterns over memorising single lines.
3. Patterns that compress many documents (e.g. "how arithmetic works", "how a Java method is structured") become internal features.

**Example:** For the text `int total = price * qty; return total` the model learns that after `return` the next token is likely a variable already declared above. That is a small piece of program understanding learned only from prediction.

**In production:**
- The model is optimised for **plausible**, not **true**. Plausible and true overlap most of the time, which is why the model is useful, and diverge sometimes, which is why it hallucinates.
- Treat the LLM as a probabilistic component. Design the system (validation, retrieval, tests, human review) around it, the way you design around an unreliable network.

### 1.3 Base model vs instruct/chat model

**In one line:** A base model only continues text; an instruct (chat) model has been further trained to follow instructions and hold a conversation.

**Analogy:** A base model is a raw library with no API; an instruct model is that library wrapped behind a clean, documented REST endpoint.

**How it works:**
1. Base model: input "Write a haiku about Kafka" may produce "Write a haiku about RabbitMQ. Write a haiku about..." (continuing a list).
2. Instruct model: trained on (instruction, good answer) pairs and preferences, so it answers the request.
3. Chat models use a **chat template** with special tokens marking roles (system, user, assistant).

**Example:** Open-weight releases often ship both: e.g. a "Base" checkpoint and an "Instruct" checkpoint of the same family. Use Base only for further fine-tuning or pure completion tasks.

**In production:**
- Almost every API model you call is an instruct/chat model.
- If you self-host, using a base model with a chat prompt is a common bug: output rambles and never stops.

## 2. The training pipeline

### 2.1 Pretraining

**In one line:** Pretraining trains the model from random weights to predict the next token on a very large, cleaned corpus of web pages, books, code and other text.

**Analogy:** It is like the initial full data load into a data warehouse: expensive, done rarely, and everything later builds on it.

**How it works:**
1. **Collect** data: web crawls (e.g. Common Crawl), code repositories, books, papers, forums, multilingual text. Modern models report training on trillions to tens of trillions of tokens.
2. **Clean**: remove duplicates, spam, boilerplate, low-quality pages; filter for language and quality (often with a classifier); remove some personal data and unsafe content.
3. **Tokenize** everything and pack into fixed-length sequences (e.g. 4k or 8k tokens).
4. **Train** with next-token cross-entropy on thousands of GPUs for weeks to months, using data, tensor and pipeline parallelism.
5. Often a later stage **extends context length** (training on longer sequences) and **anneals** on high-quality data (maths, code).

**Example:** A rough rule from the scaling literature: training compute is about `6 x N x D` FLOPs, where N is parameters and D is training tokens. For N = 7B and D = 2T tokens: `6 x 7e9 x 2e12 = 8.4e22` FLOPs. That is far beyond a single GPU and is why pretraining is done by a few well-funded labs.

**In production:**
- You almost never pretrain. You pick a pretrained model and adapt it (prompting, RAG, fine-tuning; see [Module 08](08-fine-tuning-and-model-adaptation.md)).
- Data mix decides strengths: a model trained on more code is better at code. Read the model card for the data description and knowledge cutoff.

### 2.2 Supervised fine-tuning (SFT) and instruction tuning

**In one line:** SFT continues training the base model on curated examples of instructions paired with high-quality responses so it learns to behave like an assistant.

**Analogy:** Pretraining is a new hire reading the whole wiki; SFT is the onboarding where a senior engineer shows them 50,000 examples of "when a customer asks X, reply like Y".

**How it works:**
1. Build a dataset of conversations: system prompt, user message, ideal assistant reply. Sources: human writers, existing datasets, and increasingly synthetic data from stronger models.
2. Format each with the chat template.
3. Train with the same next-token loss, but usually **only on assistant tokens** (the loss on user/system tokens is masked).
4. Typical SFT sets are tens of thousands to a few million examples, tiny compared to pretraining.

**Example:**

```json
{"messages": [
  {"role": "system", "content": "You are a helpful assistant."},
  {"role": "user", "content": "Explain idempotency in one sentence."},
  {"role": "assistant", "content": "An operation is idempotent if doing it once or many times has the same effect, like PUT /users/42 with the same body."}
]}
```

**In production:**
- Quality beats quantity. The LIMA paper ("Less Is More for Alignment") showed a strong model with only about 1,000 carefully chosen examples could follow instructions well, suggesting most knowledge comes from pretraining and SFT mainly teaches format and style.
- This is the same technique you would use to fine-tune a model for your own format (Module 08).

### 2.3 Preference alignment with RLHF (reward model + PPO)

**In one line:** RLHF (reinforcement learning from human feedback) trains a reward model on human preferences between answers, then uses reinforcement learning (classically PPO) to push the LLM toward answers the reward model scores highly.

**Analogy:** SFT is "copy these good examples". RLHF is code review at scale: reviewers do not write the code, they just say "version A is better than version B", and the developer learns the team's taste.

**How it works:**
1. **Collect comparisons:** for a prompt, sample 2+ answers from the SFT model; humans pick which is better.
2. **Train a reward model (RM):** a copy of an LLM with a scalar output head, trained so `RM(prompt, preferred) > RM(prompt, rejected)` (a pairwise, Bradley-Terry style loss).
3. **RL with PPO (Proximal Policy Optimization):** the LLM (the "policy") generates answers; the RM scores them; PPO updates the policy to increase reward.
4. **KL penalty:** a term keeps the policy close to the SFT model so it does not drift into weird text that "hacks" the reward model.

**Example:** The InstructGPT paper (OpenAI, 2022) reported that human raters preferred outputs from a 1.3B-parameter RLHF model over the 175B GPT-3 base model on their prompt distribution. Alignment made a much smaller model more useful.

**In production:**
- RLHF is why chat models are polite, refuse some requests, and format answers nicely.
- Side effects you will see: **sycophancy** (agreeing with the user), verbosity (raters often prefer longer answers), and over-refusal. These are learned from the reward signal.
- **Reward hacking:** the policy finds outputs the RM likes but humans do not. The KL penalty and fresh human data limit this.

### 2.4 DPO and other direct preference methods

**In one line:** DPO (Direct Preference Optimization) learns from the same preferred/rejected pairs as RLHF but skips the separate reward model and the RL loop, using a simple classification-style loss directly on the LLM.

**Analogy:** RLHF is building a scoring microservice and then a feedback loop against it. DPO is computing the score inline in the training job: fewer moving parts, fewer failure modes.

**How it works:**
1. Data: `(prompt, chosen, rejected)` triples.
2. Keep a frozen **reference model** (usually the SFT model).
3. The loss increases the log-probability of `chosen` relative to `rejected`, measured relative to the reference model. A parameter `beta` controls how far the model may move from the reference.
4. Train with ordinary supervised training loops. No sampling during training, no reward model.

**Example:** 10,000 triples like `prompt: "Summarise this incident"`, `chosen: a 4-bullet summary with root cause`, `rejected: a vague paragraph`. After DPO the model prefers the bullet style.

**In production:**
- DPO (Rafailov et al., 2023) is popular for open-weight fine-tuning because it is stable and cheap compared with PPO.
- Variants exist (IPO, KTO, ORPO, SimPO); Module 08 covers when to use which.
- Frontier labs still use RL-based methods heavily, often mixed with DPO-like steps. Exact recipes are usually not public.

### 2.5 RLAIF and constitutional approaches

**In one line:** RLAIF (reinforcement learning from AI feedback) replaces some human preference labels with labels from an AI model, often guided by a written set of principles (a "constitution").

**Analogy:** Instead of paying humans to review every pull request, you write a style guide and let a linter-like reviewer (here, a strong LLM) apply it at scale, with humans auditing samples.

**How it works:**
1. Write principles, e.g. "Choose the response that is more honest about uncertainty".
2. A model critiques and revises its own answers using those principles (self-critique stage).
3. A model compares answer pairs against the principles to create preference labels.
4. Train with RLHF-style RL or DPO on these AI-generated labels.

**Example:** Anthropic's "Constitutional AI" paper (2022) described training a harmless assistant using AI feedback guided by a list of principles, reducing the need for human labels of harmful content.

**In production:**
- AI feedback is cheap and scalable but inherits the judge model's biases. Human spot checks remain essential.
- The same idea appears in your own work as **LLM-as-judge** evaluations ([Module 13](13-evaluation-and-observability.md)).

### 2.6 Reasoning training with RL on verifiable rewards

**In one line:** Reasoning models are trained with reinforcement learning on tasks where the answer can be checked automatically (maths results, unit tests passing), which teaches them to produce long, self-correcting chains of thought before answering.

**Analogy:** Instead of a human reviewer, the reward is your CI pipeline: green tests give reward, red tests give none. The model learns whatever thinking process makes the tests go green.

**How it works:**
1. Collect problems with checkable answers: maths with known numeric results, coding tasks with test suites, logic puzzles.
2. The model generates a reasoning trace plus a final answer.
3. A **verifier** (exact-match checker, test runner) gives reward: 1 if correct, 0 if not, sometimes plus format rewards.
4. An RL algorithm updates the model. DeepSeek described **GRPO** (Group Relative Policy Optimization): sample a group of answers per prompt and use each answer's reward relative to the group average, avoiding a separate value model.
5. Over training, traces get longer and show behaviours like checking work and backtracking.

**Example:** DeepSeek-R1 (2025) publicly documented this approach. Its "R1-Zero" variant was trained with RL directly from a base model and developed long reasoning traces without SFT examples of reasoning, although it had readability issues that later stages fixed.

**In production:**
- This is the training behind "thinking" models (Section 8). They are strongest on maths, code and multi-step logic, where rewards were verifiable.
- Benefits are smaller on open-ended writing where there is no verifier.
- The same "verifiable reward" idea is useful in your own evals: prefer checks you can run (SQL executes and returns the right rows) over subjective grading.

## 3. Scaling laws and emergent abilities

### 3.1 Scaling laws

**In one line:** Scaling laws are empirical power-law relationships showing that model loss falls predictably as you increase parameters, data and compute.

**Analogy:** Like capacity planning curves for a database: you measure throughput at a few cluster sizes and extrapolate to plan the next purchase. Labs train small models and extrapolate to decide how big to train the expensive one.

**How it works:**
1. Kaplan et al. (OpenAI, 2020) showed test loss follows a power law in parameters N, data D and compute C over many orders of magnitude.
2. Plotting loss vs compute on a log-log chart gives almost a straight line.
3. Labs fit these curves on small runs, then predict the loss of a large run before spending the money.

**Example:** If doubling compute lowers loss by a roughly constant fraction, then going from 1x to 1000x compute gives about 10 doublings of that improvement. Gains continue but each step costs exponentially more.

**In production:**
- Scaling laws predict **loss**, not your task accuracy. A small loss improvement can be a large or zero change on your use case.
- This is why newer, larger models usually beat older ones, and why the cost of frontier training keeps rising.

### 3.2 The Chinchilla idea (compute-optimal training)

**In one line:** For a fixed compute budget, the best results come from balancing model size and training tokens, roughly 20 tokens per parameter, rather than making the model as large as possible.

**Analogy:** A huge cluster with too little traffic to warm its caches is wasted money. A huge model trained on too little data is the same: under-trained capacity.

**How it works:**
1. Hoffmann et al. (DeepMind, 2022) trained many models of different sizes and token counts.
2. They found earlier large models were under-trained: too many parameters, too few tokens.
3. Their 70B "Chinchilla" model trained on about 1.4T tokens outperformed the 280B "Gopher" model trained with similar compute.

**Example:** Compute-optimal for a 7B model by the 20x rule is about 140B tokens. Many modern small open models are trained on trillions of tokens, far beyond "Chinchilla-optimal". This is deliberate: training cost is paid once, but inference cost is paid every request, so a smaller model trained longer is cheaper to serve.

**In production:**
- The "over-trained small model" trend is why 7B-30B open models today can rival much larger older models.
- For you: smaller, heavily trained models are often the best cost/quality point for narrow tasks.

### 3.3 Emergent abilities

**In one line:** Emergent abilities are capabilities that seem absent in small models and appear fairly suddenly in larger ones, such as multi-step arithmetic or following complex instructions.

**Analogy:** A system that fails every request until it has enough memory, then works: the capability looks like a step function even though resources grew smoothly.

**How it works:**
1. Wei et al. (2022) documented tasks where accuracy stayed near random until a scale threshold, then jumped.
2. Schaeffer et al. (2023, "Are Emergent Abilities of Large Language Models a Mirage?") argued much of this comes from the metric: with all-or-nothing metrics like exact match, smooth improvement looks like a jump; with continuous metrics the curve is smoother.
3. The practical consensus: capabilities improve with scale, and some look sudden on the metrics we care about.

**Example:** A 5-digit addition task scored by exact match: a model that gets 4 of 5 digits right scores 0. As per-digit accuracy improves smoothly from 80% to 98%, exact match goes from about 33% (0.8^5) to about 90% (0.98^5), which looks like an "emergence".

**In production:**
- Do not assume a smaller model "almost" handles your task. Test it on your own eval set; capability can drop sharply below some size.
- In interviews, show you know both views. That nuance signals seniority.

## 4. Inference: from logits to text

### 4.1 Logits and softmax

**In one line:** At each step the model outputs a logit (raw score) per vocabulary token; softmax converts them into probabilities that sum to 1.

**Analogy:** Logits are raw relevance scores from a search engine; softmax normalises them into a ranked probability list.

**How it works:**
1. `softmax(z_i) = e^(z_i) / sum_j e^(z_j)`.
2. With temperature T: `p_i = e^(z_i / T) / sum_j e^(z_j / T)`.
3. A decoding strategy picks a token from this distribution.

**Example:**

```text
Logits:        Paris 5.0   Lyon 3.0   Rome 1.0
T = 1.0  ->    0.867       0.117      0.016
T = 0.5  ->    0.982       0.018      0.0003   (sharper, almost greedy)
T = 2.0  ->    0.665       0.245      0.090    (flatter, more random)
```

**In production:**
- Some APIs return **logprobs** (log-probabilities) of chosen tokens and top alternatives. Useful for confidence scores in classification, e.g. reject if the top label's probability is below 0.8.
- Logprobs are not perfectly calibrated confidence, especially after RLHF, but they are a useful signal.

### 4.2 Decoding strategies: greedy and beam search

**In one line:** Greedy picks the single most likely token each step; beam search keeps the best k partial sequences and picks the best overall sequence.

**Analogy:** Greedy is a route planner that always takes the fastest next road; beam search keeps the top 4 partial routes and compares them later.

**How it works:**
1. **Greedy:** `argmax(p)` each step. Deterministic in theory, fast, but prone to repetitive, bland text.
2. **Beam search (width k):** at each step, expand every kept sequence by all tokens, keep the k highest total log-probability sequences.
3. Beam search was standard in machine translation; for open-ended chat it tends to produce generic, repetitive text and costs k times the compute.

**Example:** Greedy on "I love" might produce "I love you. I love you. I love you." Sampling avoids such loops.

**In production:**
- Chat APIs mostly use sampling and rarely expose beam search; temperature 0 approximates greedy.

### 4.3 Sampling controls: temperature, top-k, top-p, min-p

**In one line:** Sampling picks the next token randomly from the probability distribution, and these parameters reshape or truncate that distribution to trade creativity for reliability.

**Analogy:** Like a load balancer with weighted random routing: temperature changes how strongly you favour the best server, top-k/top-p remove servers that are too unhealthy to ever pick.

**How it works:**
1. **Temperature (T):** divide logits by T. T < 1 sharpens (safer), T > 1 flattens (more diverse). T = 0 means greedy.
2. **Top-k:** keep only the k most likely tokens, renormalise, sample. k = 40 is a common default in open-source tooling.
3. **Top-p (nucleus sampling):** keep the smallest set of tokens whose cumulative probability is at least p (e.g. 0.9). Adapts to the distribution: few tokens when the model is confident, many when it is not.
4. **Min-p:** keep tokens whose probability is at least `min_p x p_max`. With min_p = 0.1 and the top token at 0.6, keep tokens with p >= 0.06. Scales with the model's confidence; popular in open-source inference engines.
5. Order in most engines: apply penalties, then temperature, then truncation (top-k/top-p/min-p), then sample. Check your engine's docs.

**Example:**

```text
Probabilities: A 0.50, B 0.25, C 0.15, D 0.06, E 0.04
top-k = 2       -> keep A, B           -> renormalise: A 0.67, B 0.33
top-p = 0.9     -> A+B+C = 0.90        -> keep A, B, C
min-p = 0.2     -> threshold 0.2*0.50 = 0.10 -> keep A, B, C
```

**In production:**
- Extraction, classification, SQL generation, tool calls: temperature 0-0.2.
- Drafting emails, brainstorming: 0.7-1.0.
- Usually tune temperature **or** top-p, not both aggressively. Reasoning models may ignore or restrict sampling parameters; check current docs.

### 4.4 Repetition, frequency and presence penalties

**In one line:** Penalties lower the scores of tokens that have already appeared to reduce loops and repetition.

**Analogy:** Like a rate limiter per key: the more a token has been "used", the more it is throttled.

**How it works:**
1. **Frequency penalty (OpenAI-style):** subtract `penalty x count(token)` from the logit. More repeats, bigger penalty.
2. **Presence penalty:** subtract a fixed amount once a token has appeared at all. Encourages new topics.
3. **Repetition penalty (Hugging Face / many open engines):** divide positive logits (multiply negative ones) of already-seen tokens by a factor like 1.1-1.3.

**Example:** Frequency penalty 0.5, token "very" appeared 3 times: logit reduced by 1.5, making "very very very" less likely.

**In production:**
- Use small values. Strong penalties break code and JSON, where repeating tokens like `"`, `{` and variable names is required.
- If output loops, first check the prompt, the stop sequences and whether you are using a base model by mistake.

### 4.5 Seed and the limits of determinism

**In one line:** A seed fixes the random number generator, but LLM outputs can still vary between identical requests because of floating-point and batching effects on the server.

**Analogy:** Like a distributed system where the same query returns rows in a different order depending on which shard answered first, unless you add ORDER BY.

**How it works:**
1. Some APIs accept a `seed` parameter for best-effort reproducibility. OpenAI documented it as best effort and exposes a `system_fingerprint` that changes when the backend configuration changes.
2. GPUs compute floating-point sums in different orders depending on batch size and kernel choice. `(a + b) + c` is not always equal to `a + (b + c)` in floating point.
3. Your request shares a batch with other users' requests, so batch composition (and therefore numerics) changes. Tiny logit differences can flip an argmax, and the rest of the generation then diverges.
4. Mixture-of-experts routing and model updates behind the same alias add more variation.

**Example:** Send the same prompt 20 times at temperature 0. It is common to see a few distinct outputs, often identical for the first tokens and then diverging.

**In production:**
- Never rely on bit-exact repeatability. Design tests as **evals with tolerance**, not exact string assertions.
- Pin a dated model version (not a floating alias) for stability, and log model version, parameters and prompt version with every call.
- If you need exact repeatability (audits), store the output; do not plan to regenerate it.

### 4.6 Stop sequences and max tokens

**In one line:** Stop sequences end generation when a given string appears; max tokens caps the number of generated tokens.

**Analogy:** Stop sequences are a delimiter in a stream parser; max tokens is a response size limit on an API gateway.

**How it works:**
1. The engine checks generated text after each token; if it ends with a stop string, generation stops (the stop string is usually not returned).
2. Max tokens (`max_tokens`, `max_output_tokens`, `max_completion_tokens` depending on API) stops after N output tokens. The response reports a finish reason such as `stop`, `length`, or `tool_calls` (names vary by provider).
3. Context limit: `prompt tokens + max output tokens` must fit in the context window.

**Example:** For a classifier returning one label per line, use `stop=["\n"]` and `max_tokens=10`. If `finish_reason == "length"` on a JSON response, the JSON is truncated and will not parse.

**In production:**
- Always check the finish reason. Treat `length` as an error for structured output and retry with a higher limit or a shorter input.
- Set max tokens on every call. It caps cost and latency of runaway outputs.
- For reasoning models, the hidden thinking tokens usually count against the output limit and the bill. Leave enough budget.

## 5. Context window, tokens and cost

### 5.1 Context window

**In one line:** The context window is the maximum number of tokens (input plus output) the model can attend to in one request.

**Analogy:** It is the request body size limit plus working memory of a stateless service: everything the model "knows" about this conversation must be inside this one payload.

**How it works:**
1. The model is stateless. For chat, your backend resends the whole conversation history each turn.
2. Window sizes range from a few thousand tokens to hundreds of thousands or more for some current models. Check the current docs for exact numbers.
3. Attention cost grows with length (quadratically in naive attention), and the KV cache grows linearly, so long prompts are slower and more expensive.
4. A large window does not mean equal attention to all of it. Models often use information at the start and end of the context better than in the middle ("lost in the middle", see [Module 05](05-prompt-and-context-engineering.md)).

**Example:** A 20-turn support chat averaging 300 tokens per turn means turn 20 sends about 6,000 tokens of history. Turn 1 to 20 together send about `300 x (1+2+...+20) = 63,000` input tokens in total. Chat cost grows quadratically with turns if you resend everything.

**In production:**
- Trim, summarise or retrieve history instead of sending all of it (context engineering, Module 05).
- Measure tokens per request in your metrics, not just requests.

### 5.2 Prompt tokens vs completion tokens and pricing

**In one line:** Providers bill per token, separately for input (prompt) tokens and output (completion) tokens, and output tokens usually cost several times more than input tokens.

**Analogy:** Like cloud egress vs ingress pricing: the expensive direction is the one that costs the provider more work.

**How it works:**
1. Prices are quoted per million tokens (check the current pricing page; prices change often).
2. Input is processed in parallel in one pass ("prefill"); output is generated one token at a time ("decode"), which uses the GPU less efficiently. So output costs more.
3. Rough English conversion: 1 token is about 4 characters or 0.75 words. Code, non-English text and JSON often use more tokens per word.
4. Reasoning models also bill for internal thinking tokens, often as output tokens.

**Example (illustrative prices, not real ones):** Assume $1 per million input tokens and $4 per million output tokens.

```text
Ticket summariser: 2,000 input tokens + 200 output tokens per call
Cost per call  = 2,000 x $1/1M + 200 x $4/1M = $0.002 + $0.0008 = $0.0028
At 500,000 calls/month = $1,400/month
Doubling the summary to 400 tokens adds $400/month.
Cutting the prompt from 2,000 to 1,200 tokens saves $400/month.
```

**In production:**
- Build a cost model per feature: `calls x (input tokens x input price + output tokens x output price)`. Review it like you review cloud bills.
- Ask for concise outputs explicitly; output tokens are both the slowest and the priciest part.
- Batch APIs (offline, results within hours) are often offered at a discount. Check current docs.

### 5.3 Prompt caching

**In one line:** Prompt caching lets the provider reuse the computed state (KV cache) of a repeated prompt prefix, so repeated tokens are cheaper and faster.

**Analogy:** It is exactly an HTTP cache keyed on the request prefix: identical leading bytes hit the cache; one changed byte at the start causes a miss for everything after.

**How it works:**
1. The model computes keys and values for each prompt token during prefill. These can be stored.
2. If the next request starts with the **exact same prefix**, the provider reuses the stored KV cache for that prefix.
3. Cached input tokens are billed at a discount and reduce TTFT.
4. Providers differ: some cache automatically for prompts above a minimum length; others require you to mark cache breakpoints (e.g. Anthropic's `cache_control`). Cache lifetimes are typically minutes. Check current docs for minimum sizes, TTLs and prices.

**Example:**

```text
Prompt layout (good for caching):
[ system prompt 1,500 tok ][ tool definitions 2,000 tok ][ few-shot 1,000 tok ] | [ user question 100 tok ]
  ^---------------------- stable prefix: 4,500 tokens cacheable ------------^   ^-- varies per call

Bad layout: put "Current time: 10:42:13" at the top -> prefix changes every call -> 0% cache hits.
```

**In production:**
- Put stable content first (system prompt, tools, documents), variable content last.
- Do not put timestamps, request IDs or user names at the top of the prompt.
- Monitor cache hit rate (providers report cached tokens in usage fields).
- Self-hosted engines like vLLM have prefix caching too ([Module 12](12-llm-inference-serving-and-optimization.md)).

### 5.4 Latency: TTFT and tokens per second

**In one line:** TTFT (time to first token) measures how long until the first output token arrives; tokens per second (or time per output token) measures how fast the rest streams.

**Analogy:** TTFT is like time to first byte on a web page; tokens per second is the download bandwidth.

**How it works:**
1. **TTFT** = network + queueing + prefill. Grows with prompt length (and with thinking for reasoning models, unless thinking is streamed).
2. **Decode speed** (output tokens/sec) depends on model size, hardware, batch load and quantization.
3. **Total latency ≈ TTFT + output tokens / tokens per second.**

**Example:**

```text
TTFT = 0.6 s, decode = 50 tokens/s, output = 400 tokens
Total = 0.6 + 400/50 = 8.6 s
Same model, output limited to 100 tokens: 0.6 + 2 = 2.6 s
```

**In production:**
- Output length dominates total latency for most chat features. Shorter outputs are the biggest latency win.
- Track p50/p95/p99 TTFT and decode speed per model and per provider region. Providers' speeds vary over the day with load.
- Streaming does not reduce total time, but users perceive a 0.6 s TTFT as fast even if the full answer takes 8 s.

## 6. Streaming responses (SSE)

### 6.1 How streaming works

**In one line:** Streaming sends tokens to the client as they are generated, usually over Server-Sent Events (SSE), instead of waiting for the full response.

**Analogy:** Like Kafka consumers processing records as they arrive instead of waiting for a nightly batch file.

**How it works:**
1. Your backend calls the LLM API with `stream: true`.
2. The provider responds with `Content-Type: text/event-stream` and sends events like `data: {...delta...}\n\n`, one per chunk (a chunk is one or a few tokens).
3. The stream ends with a final event (OpenAI chat completions sends `data: [DONE]`; Anthropic sends a `message_stop` event).
4. Your backend forwards chunks to the browser, often as its own SSE stream, or over WebSocket.
5. Usage (token counts) arrives at the end of the stream (OpenAI requires `stream_options: {"include_usage": true}` for chat completions).

**Example (raw OpenAI-style chunks):**

```text
data: {"choices":[{"delta":{"role":"assistant"}}]}
data: {"choices":[{"delta":{"content":"Idem"}}]}
data: {"choices":[{"delta":{"content":"potency"}}]}
data: {"choices":[{"delta":{"content":" means"}}]}
data: {"choices":[{"delta":{},"finish_reason":"stop"}]}
data: [DONE]
```

**In production:**
- Disable proxy buffering (e.g. Nginx `proxy_buffering off;` or the `X-Accel-Buffering: no` header) or the user sees nothing until the end.
- Set idle timeouts on load balancers higher than the longest gap between tokens (reasoning models can pause for a long time before the first visible token).
- Send heartbeats (SSE comment lines `: ping`) to keep connections alive.
- Handle client disconnect: cancel the upstream call so you stop paying for tokens nobody reads.

### 6.2 Implementing streaming in Spring

**In one line:** In Spring, return a `Flux<String>` (WebFlux) or `SseEmitter` (MVC) from a controller and feed it from a streaming LLM client.

**Analogy:** It is the same as streaming a large DB result set to the client with reactive streams.

**How it works:**
1. Use Spring AI `ChatClient` with `.stream().content()`, which returns `Flux<String>`.
2. Return it from a controller with `produces = MediaType.TEXT_EVENT_STREAM_VALUE`.
3. On the frontend, use `EventSource` (GET) or `fetch` with a stream reader (POST).

**Example:**

```java
@RestController
@RequestMapping("/api/chat")
class ChatController {

    private final ChatClient chatClient;

    ChatController(ChatClient.Builder builder) {
        this.chatClient = builder
                .defaultSystem("You are a concise assistant for backend engineers.")
                .build();
    }

    @GetMapping(value = "/stream", produces = MediaType.TEXT_EVENT_STREAM_VALUE)
    Flux<String> stream(@RequestParam String q) {
        return chatClient.prompt()
                .user(q)
                .stream()
                .content()
                .timeout(Duration.ofSeconds(60));
    }
}
```

**In production:**
- With WebFlux, cancellation propagates: when the browser disconnects, the `Flux` is cancelled and the upstream HTTP call is closed.
- With Spring MVC and `SseEmitter`, register `onCompletion`/`onTimeout` callbacks and cancel the upstream subscription yourself.
- Moderation or guardrails on streamed text are harder: you may have already shown a bad token. Options: buffer a sentence before sending, or run output checks in parallel and cut the stream ([Module 14](14-ai-security-guardrails-and-responsible-ai.md)).
- Assemble the full text server-side too, for logging, evals and caching.

## 7. Hallucination and knowledge cutoff

### 7.1 What hallucination is and why it happens

**In one line:** A hallucination is fluent, confident output that is false or not supported by the provided sources.

**Analogy:** Like a cache that, on a miss, returns a plausible-looking made-up value instead of an error.

**How it works (causes):**
1. **Training objective:** the model is trained to produce plausible continuations, not to say "I don't know". It has no built-in signal for "this fact is missing".
2. **Compressed knowledge:** rare facts (a small library's API, a specific employee's name) are stored weakly and get blended with similar facts.
3. **Knowledge cutoff:** the model does not know events after its training data ends.
4. **Training incentives:** evaluations that score only accuracy reward guessing over abstaining, like a multiple-choice exam with no penalty for wrong answers.
5. **Sampling:** higher temperature picks less likely, often wrong tokens; one wrong token early can derail the rest (errors compound autoregressively).
6. **Prompt pressure:** a question that presumes a false fact ("Why did Java 9 remove generics?") pushes the model to justify it.

**Example:** Asked for the "Spring Boot property to enable Kafka exactly-once for consumers", a model may invent a realistic property name that does not exist. It looks exactly like the real naming scheme, which is why it is dangerous.

**In production:** hallucination rate depends heavily on task. Summarising a provided document hallucinates much less than open-ended recall of rare facts. Measure it on your task.

### 7.2 Mitigations

**In one line:** Reduce hallucinations by grounding the model in retrieved sources, constraining outputs, verifying them, and letting the model abstain.

**Analogy:** The same defence in depth you use for untrusted input: validate, constrain, verify, and fall back.

**How it works:**
1. **Grounding with RAG:** provide the relevant documents and instruct "answer only from the context; if not found, say so" ([Module 07](07-rag-retrieval-augmented-generation.md)).
2. **Citations:** require the answer to cite source IDs; check the cited passages exist and support the claim.
3. **Allow abstention:** explicitly tell the model "I don't know" is acceptable, and reward it in evals.
4. **Structured outputs and validation:** schema-validate, check IDs against your database, run generated SQL in a read-only sandbox.
5. **Tools for facts:** get prices, dates and account data from APIs (tool calling), not from the model's memory.
6. **Lower temperature** for factual tasks.
7. **Verification step:** a second pass (or a different model) checks claims against sources.
8. **Human in the loop** for high-stakes outputs.

**Example:** A support bot answering "What's your refund window?" from memory says "30 days" (actual: 14). With RAG over the policy doc plus a faithfulness check, it answers "14 days [policy-v3 section 2]".

**In production:**
- Track a faithfulness/groundedness metric on sampled traffic ([Module 13](13-evaluation-and-observability.md)).
- No mitigation reaches zero. Communicate residual risk to stakeholders and design UX that shows sources.

### 7.3 Knowledge cutoff

**In one line:** The knowledge cutoff is the date after which the model's training data has little or no information.

**Analogy:** Like a read replica that stopped replicating on a certain date: queries work, but anything newer is missing.

**How it works:**
1. Pretraining data is collected up to a date; the model is released months later.
2. Data close to the cutoff is sparse (the internet has not written much about recent events yet), so knowledge near the cutoff is weaker.
3. The model may not know its own cutoff reliably and may not know recent library versions, APIs, or its own newer siblings.

**Example:** A model with a cutoff before a framework's new major release will happily generate code using the old, deprecated APIs.

**In production:**
- Inject current facts: today's date in the prompt (at the end, to keep caching), retrieved docs, tool results.
- For coding assistants, retrieve current library docs instead of trusting the model's memory.

## 8. Reasoning ("thinking") models and test-time compute

### 8.1 What reasoning models are

**In one line:** Reasoning models generate a long internal chain of thought before the final answer, spending more compute at inference time to get better results on hard problems.

**Analogy:** A normal model answers like an engineer in a hallway conversation; a reasoning model is the same engineer allowed 20 minutes at a whiteboard before answering.

**How it works:**
1. Trained with RL on verifiable rewards (Section 2.6) to produce useful reasoning traces.
2. At inference, the model emits "thinking" tokens (sometimes hidden or summarised by the provider), then the answer.
3. **Test-time compute:** accuracy improves with more thinking tokens on many tasks. Some APIs expose a control such as a reasoning effort level or a thinking token budget (names differ by provider; check current docs).
4. Other test-time compute methods: sample several answers and majority vote (self-consistency), or best-of-N with a verifier.

**Example:**

```text
Task: "A cron runs every 7 minutes starting 00:00, another every 12 minutes. When do they first coincide after 00:00?"
Non-reasoning model, 20 output tokens, fast: sometimes answers 01:24 correctly, sometimes guesses.
Reasoning model: thinks ~300 tokens (LCM(7,12) = 84 minutes), answers 01:24 reliably, but takes longer and bills ~15x the output tokens.
```

**In production:**
- Use reasoning models for: complex code changes, multi-step planning in agents, maths/finance calculations, hard analysis.
- Do not use them for: simple classification, extraction, short chat replies. They add latency and cost with little gain.
- A common pattern is routing: cheap fast model by default, reasoning model for hard requests ([Module 15](15-llmops-and-production-architecture.md)).

### 8.2 Trade-offs of test-time compute

**In one line:** More thinking buys accuracy on hard tasks at the price of latency, cost and sometimes overthinking simple ones.

**Analogy:** Like increasing retries and timeouts: higher success rate, but worse tail latency and more resource usage.

**How it works:**
1. **Latency:** thinking can take seconds to minutes before the answer starts. TTFT for the visible answer grows a lot.
2. **Cost:** thinking tokens are billed, typically as output tokens.
3. **Unpredictability:** thinking length varies by request, so cost and latency variance is high.
4. **Overthinking:** on easy tasks extra reasoning can add errors or verbose answers.
5. **Opacity:** raw reasoning may be hidden; summaries may not reflect the true process, so do not treat them as audit logs.

**Example:** A feature that answers in 2 s with a standard model may take 20-40 s with high reasoning effort. Acceptable for a nightly report generator; not for an autocomplete.

**In production:**
- Set a reasoning budget/effort per use case and a hard timeout.
- Measure accuracy vs effort level on your eval set; often "low" or "medium" effort gives most of the gain.
- Stream something (status, progress) to the user while the model thinks.

## 9. Multimodal LLMs

### 9.1 Vision, audio and beyond

**In one line:** Multimodal LLMs accept (and some produce) images, audio or video in addition to text, by converting each modality into tokens or embeddings the transformer can process.

**Analogy:** Like adding new adapters to a message bus: each producer (image, audio) gets a serializer that converts it into the common message format the consumers understand.

**How it works:**
1. **Vision:** an image encoder (often a Vision Transformer) splits the image into patches and turns them into embeddings, which are projected into the LLM's token space. An image may cost hundreds to over a thousand tokens depending on resolution (check provider docs for their formula).
2. **Audio:** speech is either transcribed first (speech-to-text, then text LLM) or encoded directly into audio tokens for native speech models, which keep tone and allow low-latency voice conversation.
3. **Output modalities:** some models generate images or speech; others only produce text.

**Example:** An invoice-processing service sends a scanned PDF page as an image with the prompt "Extract vendor, invoice_number, total, currency as JSON". This replaces a traditional OCR plus regex pipeline for many layouts.

**In production:**
- Images are expensive in tokens; downscale to the minimum readable resolution. Validate extracted numbers (totals add up, dates parse); vision models can misread digits.
- For voice agents, latency budgets are tight (people notice pauses over about a second); native speech-to-speech models or streaming STT plus TTS pipelines are used.

## 10. Choosing a model

### 10.1 Open-weight vs closed models

**In one line:** Closed models are used only through the vendor's API; open-weight models publish their weights so you can download, self-host and fine-tune them, subject to their license.

**Analogy:** Closed models are a managed SaaS database; open-weight models are an open-source database you can run on your own servers.

**How it works:**
1. **Closed (API-only) families:** OpenAI GPT series, Anthropic Claude, Google Gemini. Usually the strongest at the frontier, with managed scaling, but your data goes to the vendor (with enterprise terms) and you depend on their roadmap.
2. **Open-weight families:** Meta Llama, Mistral, Alibaba Qwen, DeepSeek, Google Gemma, and others. You control deployment, data stays in your environment, and you can fine-tune deeply.
3. **"Open weight" is not always "open source":** licenses vary. Some use permissive licenses like Apache 2.0 or MIT; others use custom licenses with use restrictions or attribution requirements. Check the license of the exact version.
4. Open-weight models are also offered as managed APIs by cloud providers and inference platforms, giving a middle path.

**Example:** A bank with strict data residency runs an open-weight model on its own GPUs in-region for document classification, and uses a closed frontier model via a cloud provider's in-region endpoint for complex drafting with approved data only.

**In production:**
- Self-hosting is not free: GPU cost, MLOps staff, scaling, upgrades and safety tuning are now yours ([Module 12](12-llm-inference-serving-and-optimization.md)).
- At low or spiky volume, APIs are usually cheaper; at high steady volume or with strict privacy, self-hosting can win.

### 10.2 A decision framework

**In one line:** Choose a model by testing candidates on your own eval set and weighing quality, cost, latency, privacy, license and data residency against the use case.

**Analogy:** Same as choosing a database: you do not pick by benchmark headlines; you benchmark your workload and check operations, cost and compliance.

**How it works:**
1. **Define the task and eval set** (50-500 real examples with expected outputs).
2. **Shortlist** 3-5 models across sizes and vendors.
3. **Measure:** task accuracy, p95 latency, cost per 1,000 requests, failure rate (bad JSON, refusals).
4. **Check constraints:** data processing terms, region availability, retention policy, license, on-prem need, rate limits.
5. **Pick the smallest/cheapest model that meets the quality bar**, and keep an abstraction layer so you can switch.

**Example:**

| Criterion | Ticket classifier | Contract analysis |
|---|---|---|
| Quality need | 95% accuracy on 8 labels | Deep reasoning, long docs |
| Latency | < 1 s | Minutes OK |
| Volume | 1M/day | 200/day |
| Likely choice | Small model or fine-tuned SLM | Frontier or reasoning model |

**In production:**
- Re-run the eval when vendors release new versions; the best choice changes every few months. Use an LLM gateway so switching models is config, not a code change ([Module 15](15-llmops-and-production-architecture.md)).

### 10.3 Small language models (SLMs)

**In one line:** Small language models (roughly under ~10B parameters, though there is no fixed cutoff) trade breadth of knowledge for low cost, low latency and the ability to run on modest hardware or devices.

**Analogy:** An SLM is a specialised microservice; a frontier LLM is a monolith that does everything but costs more to run.

**How it works:**
1. Trained on many tokens and often distilled from larger models to pack capability into fewer parameters.
2. Can run on a single GPU, CPU, laptop or phone (especially quantized).
3. Excellent after fine-tuning on narrow tasks (classification, extraction, routing, PII detection).

**Example:** A 3B model fine-tuned on 5,000 labeled tickets can match a large general model's accuracy on that one task at a fraction of the cost and latency (verify on your eval).

**In production:**
- Great as routers, classifiers, guardrail models and on-device assistants; weak at broad knowledge and long multi-step reasoning, so test before using one as a general assistant.

### 10.4 Model cards and benchmarks

**In one line:** A model card documents a model's intended use, training data, evaluation results, limitations and license; benchmarks are standard test sets used to compare models.

**Analogy:** A model card is the datasheet of a hardware component; benchmarks are the synthetic load tests in the vendor's marketing deck.

**How it works (common benchmarks):**
1. **MMLU:** multiple-choice questions across 57 subjects (knowledge and reasoning). Top models now score very high, so it is largely saturated.
2. **GPQA:** graduate-level science questions written to be "Google-proof" (hard to look up). The "Diamond" subset is commonly reported.
3. **HumanEval:** 164 Python programming problems scored by unit tests (pass@k = chance at least one of k samples passes). Also largely saturated.
4. **SWE-bench:** real GitHub issues from Python repositories; the model must produce a patch that makes the tests pass. "SWE-bench Verified" is a human-validated subset. Closer to real agentic coding work.
5. **LMArena (formerly Chatbot Arena):** humans compare two anonymous models' answers; results are aggregated into a leaderboard rating. Measures human preference, including style.

**Why benchmarks mislead:**
1. **Contamination:** test questions leak into training data, inflating scores.
2. **Saturation:** when everyone scores 90%+, differences are noise.
3. **Mismatch:** your task (Java code review, German contracts) is not in the benchmark.
4. **Setup differences:** prompting, number of shots, tools and scaffolding change scores a lot; vendors report their best setup.
5. **Style bias:** preference leaderboards reward length and formatting, not only correctness.
6. **Goodhart's law:** once a benchmark is a target, models get optimised for it.

**Example:** Two models differ by 2 points on MMLU but by 15 points on your 200-example internal ticket-routing eval. The internal eval decides.

**In production:** use public benchmarks to shortlist, your own eval set to decide.

## 11. Chat format and APIs

### 11.1 Roles: system, user, assistant, tool

**In one line:** Chat APIs take a list of messages, each with a role, which the provider converts into the model's chat template.

**Analogy:** Like HTTP headers vs body: the system message is configuration with higher priority, user messages are requests, assistant messages are prior responses, tool messages are results from downstream calls.

**How it works:**
1. **System** (OpenAI also uses **developer** for some models): instructions, persona, rules. Highest priority in the instruction hierarchy.
2. **User:** the end user's input. Treat as untrusted.
3. **Assistant:** the model's previous replies (you send them back for multi-turn context). Can also contain tool call requests.
4. **Tool:** the result of a tool/function the model asked you to call, linked by a tool call ID.
5. Internally these become one token sequence with special role markers; the model was trained to treat them differently.

**Example:**

```json
[
  {"role": "system", "content": "You are an order-support assistant. Use tools for order data."},
  {"role": "user", "content": "Where is order 8812?"},
  {"role": "assistant", "tool_calls": [{"id": "call_1", "type": "function",
     "function": {"name": "get_order", "arguments": "{\"order_id\":\"8812\"}"}}]},
  {"role": "tool", "tool_call_id": "call_1", "content": "{\"status\":\"SHIPPED\",\"eta\":\"2026-12-03\"}"},
  {"role": "assistant", "content": "Order 8812 has shipped and should arrive on 3 December."}
]
```

**In production:**
- Never put untrusted text (user input, retrieved documents) in the system message. It weakens the instruction hierarchy and helps prompt injection ([Module 14](14-ai-security-guardrails-and-responsible-ai.md)).
- Tool calling is covered in depth in [Module 09](09-ai-agents-fundamentals.md).

### 11.2 The main API styles

**In one line:** Most providers expose an HTTP JSON API similar to OpenAI Chat Completions, OpenAI's newer Responses API, or Anthropic's Messages API; many open-source servers expose an "OpenAI-compatible" endpoint.

**Analogy:** Like JDBC: different databases, one roughly common interface, with vendor-specific extensions.

**How it works:**
1. **OpenAI Chat Completions** (`POST /v1/chat/completions`): `model`, `messages`, `temperature`, `max_tokens` (newer models use `max_completion_tokens`), `tools`, `response_format`, `stream`. Response has `choices[0].message` and `usage`.
2. **OpenAI Responses** (`POST /v1/responses`): newer API with `input`, built-in tools and optional server-side conversation state. Check current docs for which features are recommended.
3. **Anthropic Messages** (`POST /v1/messages`): `system` is a top-level field, not a message; `max_tokens` is required; response `content` is a list of blocks (text, tool_use, thinking).
4. **OpenAI-compatible servers:** vLLM, Ollama, LM Studio, many gateways and providers. You change the `base_url` and model name and reuse the same client.

**Example (Python, OpenAI-compatible):**

```python
from openai import OpenAI
client = OpenAI()  # reads OPENAI_API_KEY; pass base_url=... for compatible servers
resp = client.chat.completions.create(
    model="your-model-name",  # check current model list
    messages=[{"role": "system", "content": "Answer in one sentence."},
              {"role": "user", "content": "What is a Kafka consumer group?"}],
    temperature=0.2,
    max_tokens=100,
)
print(resp.choices[0].message.content, resp.usage)
```

**Example (Python, Anthropic):**

```python
import anthropic
client = anthropic.Anthropic()  # reads ANTHROPIC_API_KEY
msg = client.messages.create(
    model="your-claude-model",  # check current model list
    max_tokens=100,
    system="Answer in one sentence.",
    messages=[{"role": "user", "content": "What is a Kafka consumer group?"}],
)
print(msg.content[0].text, msg.usage.input_tokens, msg.usage.output_tokens)
```

**In production:**
- Wrap providers behind your own interface or a gateway. Different field names (`max_tokens` vs `max_output_tokens`, system placement) are a common source of bugs when switching.
- Log `usage` from every response for cost dashboards.

### 11.3 Rate limits, retries with backoff, and idempotency

**In one line:** LLM APIs enforce limits on requests and tokens per minute; your client must retry transient errors with exponential backoff and jitter, and protect downstream side effects with idempotency.

**Analogy:** Exactly like calling any rate-limited third-party API (payments, SMS): 429s, 5xx, timeouts, retries and idempotency keys.

**How it works:**
1. **Limits:** typically requests per minute (RPM) and tokens per minute (TPM), sometimes per day, per model and per organisation tier. TPM often binds first for LLMs.
2. **Errors to retry:** 429 (rate limited), 500/502/503, provider "overloaded" errors (Anthropic uses 529), timeouts and connection resets. Honour the `Retry-After` header when present.
3. **Errors not to retry:** 400 (bad request, context too long), 401/403 (auth), content-policy refusals. Fix the request instead.
4. **Backoff:** `delay = min(cap, base x 2^attempt) + random jitter`, e.g. 1s, 2s, 4s, 8s with a cap of 30s and max 4-5 attempts.
5. **Idempotency:** an LLM call itself usually has no side effects, but a retry produces a **different** output and is **billed again**. What must be idempotent is what you do with the output (create a ticket, send an email, execute a tool). Use an idempotency key per logical operation and store the result.

**Example (Java, Spring Retry style):**

```java
@Retryable(
    retryFor = {TransientAiException.class},   // map 429/5xx/timeouts to this
    maxAttempts = 4,
    backoff = @Backoff(delay = 1000, multiplier = 2, maxDelay = 30000, random = true))
public String summarize(String ticketId, String text) {
    return chatClient.prompt().user(text).call().content();
}
```

Spring AI has its own retry configuration (`spring.ai.retry.*` properties) for its model clients; check current docs.

**In production:**
- Put a **circuit breaker** (Resilience4j) and a **fallback model** in front of the provider. Provider outages happen.
- Client-side token budgeting: estimate tokens before sending and queue requests to stay under TPM, instead of hammering 429s.
- Retries multiply cost and latency; monitor retry rate per provider.
- For streaming, retries after partial output are tricky: decide whether to restart (and tell the UI to clear) or fail.
- Cache deterministic-ish requests (same prompt version + input hash) to avoid paying twice ([Module 15](15-llmops-and-production-architecture.md)).

## 12. Java integration: Spring AI and LangChain4j

### 12.1 Spring AI

**In one line:** Spring AI is the Spring project that provides portable abstractions (`ChatClient`, `ChatModel`, embedding models, vector stores, tool calling, structured output) over many LLM providers with Spring Boot auto-configuration.

**Analogy:** It is to LLMs what Spring Data is to databases: one programming model, provider-specific starters.

**How it works:**
1. Add the provider starter (OpenAI, Anthropic, Ollama, Azure OpenAI, Bedrock, Vertex AI and others; check current docs for artifact names).
2. Configure API key and default options in `application.yml`.
3. Inject `ChatClient.Builder`, build a `ChatClient`, and call `.prompt().user(...).call().content()` or `.stream().content()`.
4. Use `.entity(MyRecord.class)` to map output into a Java record (structured output, [Module 05](05-prompt-and-context-engineering.md)).
5. Advisors add cross-cutting behaviour (memory, RAG, logging), like servlet filters.

**Example:**

```yaml
spring:
  ai:
    openai:
      api-key: ${OPENAI_API_KEY}
      chat:
        options:
          model: your-model-name
          temperature: 0.2
```

```java
record TicketSummary(String title, String rootCause, List<String> actions) {}

TicketSummary summary = chatClient.prompt()
        .system("Summarise incidents for an on-call engineer.")
        .user(u -> u.text("Incident log:\n{log}").param("log", logText))
        .call()
        .entity(TicketSummary.class);
```

**In production:**
- Use options per call to override model and temperature per use case.
- Read token usage from `ChatResponse` metadata (`.call().chatResponse()`) for cost metrics; Spring AI also integrates with Micrometer observations.
- Spring AI moves quickly; pin versions and read the release notes before upgrading.

### 12.2 LangChain4j

**In one line:** LangChain4j is a Java library for LLM apps with model clients, "AI Services" (declarative interfaces backed by an LLM), memory, tools and RAG, usable with or without Spring.

**Analogy:** AI Services feel like Spring Data repositories or Feign clients: you declare an interface, the framework implements it.

**How it works:**
1. Build a model client, e.g. `OpenAiChatModel.builder().apiKey(...).modelName(...).build()`.
2. Define an interface with annotations like `@SystemMessage` and `@UserMessage`.
3. `AiServices.create(MyInterface.class, model)` returns an implementation that builds prompts, calls the model and parses the return type.
4. Streaming uses a streaming model client with a handler (partial response, complete response, error callbacks); check current docs for exact method names, which changed across versions.

**Example:**

```java
interface TicketTriage {
    @SystemMessage("Classify the support ticket into BILLING, OUTAGE, BUG or OTHER.")
    Category classify(@UserMessage String ticketText);
}
enum Category { BILLING, OUTAGE, BUG, OTHER }

ChatModel model = OpenAiChatModel.builder()
        .apiKey(System.getenv("OPENAI_API_KEY"))
        .modelName("your-model-name")
        .temperature(0.0)
        .build();

TicketTriage triage = AiServices.create(TicketTriage.class, model);
Category c = triage.classify("I was charged twice for my subscription");
```

**In production:**
- Choose Spring AI if you are all-in on Spring Boot and want auto-config and observability; LangChain4j if you want a framework-agnostic library or its AI Services style. Both are viable; the team's familiarity matters most.
- Keep the LLM call behind your own service interface so you can switch library or provider.

## How it works in production

A realistic setup: an internal "Incident Copilot" that summarises incidents and answers on-call questions for 2,000 engineers.

```mermaid
flowchart LR
    U["Browser"] -->|"SSE"| API["Spring Boot API<br/>(WebFlux)"]
    API --> GW["LLM gateway<br/>(auth, quotas, routing, logging)"]
    GW --> P1["Primary provider<br/>(closed model, in-region)"]
    GW --> P2["Fallback<br/>(other provider or self-hosted open model)"]
    API --> R["Retriever<br/>(runbooks, past incidents)"]
    API --> DB["Postgres<br/>(conversations, usage, prompt versions)"]
    GW --> OBS["Tracing + metrics<br/>(tokens, cost, TTFT, errors)"]
```

- **Request flow:** the API loads the last N turns plus a summary of older turns; the retriever fetches top runbook chunks (Module 07); the prompt is assembled cache-friendly (system prompt, tools, docs, history, question); the gateway picks the model (small for "summarise this log", larger or reasoning for "find root cause across these 5 services") and applies per-team token quotas; the response streams over SSE; full text and usage are stored asynchronously.
- **Typical numbers (illustrative; measure your own):** 3,000-6,000 input tokens and 200-500 output tokens per call; TTFT p95 < 1.5 s and total p95 < 10 s; prompt cache hit rate 60-80% after layout fixes; budget alerts at 80% of monthly spend per team.
- **Failure modes and handling:**
  - **429 / provider overload:** retry with backoff and jitter, then fall back to the secondary model; circuit breaker opens after repeated failures.
  - **Context too long (400):** trim history, reduce retrieved chunks, summarise; never just retry the same request.
  - **Truncated output (`finish_reason = length`):** raise max tokens or ask for shorter output; for JSON, retry.
  - **Hallucinated commands:** require citations to runbook IDs; UI shows sources; commands are never executed automatically.
  - **Model version change:** pinned model versions; new versions go through the eval suite before rollout ([Module 13](13-evaluation-and-observability.md)).
  - **Streaming through proxies:** buffering disabled, heartbeats every 15 s, idle timeouts raised.
  - **Runaway cost:** max tokens on every call, per-user rate limits, alerts on tokens per request anomalies.
- **What is logged per call:** trace ID, user/team, prompt template version, model and version, parameters, input/output/cached token counts, latency (TTFT, total), finish reason, retries, cost. Redact PII before logging.

## Common mistakes and anti-patterns

- **Trusting the model's memory for facts.** It hallucinates rare details. Instead: ground with RAG or tools and require citations.
- **Using benchmark headlines to choose a model.** Contaminated and saturated. Instead: build a 100-500 example eval on your task.
- **Not setting max tokens.** One runaway response costs and blocks. Instead: set it on every call and check the finish reason.
- **Sending full chat history forever.** Cost grows quadratically with turns. Instead: sliding window plus summary, or retrieval over history.
- **Putting dynamic content at the start of the prompt.** Kills prompt caching. Instead: stable prefix first, variable content last.
- **Expecting temperature 0 to be deterministic.** It is not, server-side. Instead: tolerant evals, store outputs you must reproduce.
- **Retrying on every error.** 400s and context-length errors will fail again and waste money. Instead: retry only transient errors with backoff and jitter.
- **Re-executing side effects on retry.** A retried agent step sends two emails. Instead: idempotency keys on downstream actions.
- **Using a reasoning model for everything.** 10x latency and cost for simple tasks. Instead: route by difficulty.
- **Using a floating model alias in production.** Behaviour changes silently when the vendor updates. Instead: pin a dated version and upgrade through evals.
- **Proxy buffering on streaming endpoints.** Users see nothing until the end. Instead: disable buffering, test through the real ingress.
- **Putting user input in the system prompt.** Weakens the instruction hierarchy. Instead: system for your rules, user role for user text, delimited.
- **Ignoring licenses for open-weight models.** Some have use restrictions. Instead: legal review of the exact model version's license.

## Tech lead lens

- **Decisions you own:** which models for which features (quality bar, latency SLO, cost per request); API vs self-hosted vs managed open-weight endpoints; single vendor vs multi-vendor behind a gateway (resilience and negotiating power vs complexity); what data may leave your network, retention settings and regions; default parameters per use case (temperature, max tokens, reasoning effort).
- **Trade-offs to articulate:**
  - Bigger model: better quality, higher cost and latency. Smaller model: cheap and fast, may need fine-tuning.
  - Reasoning model: better on hard multi-step tasks, much slower and less predictable cost.
  - Closed frontier: best quality and zero ops; vendor lock-in and data concerns. Open-weight: control and privacy; ops burden.
- **Build vs buy:** buy the model API at first; build your own thin abstraction, prompt registry, eval suite and cost dashboards early because those are your durable assets.
- **How to explain to stakeholders:** "The model is a very well-read autocomplete. It is usually right, sometimes confidently wrong, so we ground it in our documents and check its outputs. Cost scales with words in and words out, so shorter prompts and answers cut both cost and wait time."
- **What to measure:** task quality (eval scores), hallucination/groundedness rate, TTFT and total latency p95, tokens per request, cost per request and per feature, cache hit rate, error and retry rates, user feedback (thumbs up/down), refusal rate.

## Hands-on lab

**Goal:** call an LLM from Python and Spring AI, compare temperatures, stream tokens, count tokens and compute cost.

**Setup:**

```bash
python -m venv .venv && source .venv/bin/activate
pip install openai tiktoken
export OPENAI_API_KEY=sk-...           # or point base_url to an OpenAI-compatible server
export LLM_MODEL=your-model-name       # pick a small, cheap chat model from the current model list
```

No paid key? Install Ollama, pull a small open model, and use `base_url="http://localhost:11434/v1"` with `api_key="ollama"`. The code is the same.

**Step 1: basic call and usage**

```python
import os
from openai import OpenAI

client = OpenAI()  # OpenAI(base_url="http://localhost:11434/v1", api_key="ollama") for Ollama
MODEL = os.environ["LLM_MODEL"]

resp = client.chat.completions.create(
    model=MODEL,
    messages=[
        {"role": "system", "content": "You are a concise senior backend engineer."},
        {"role": "user", "content": "Explain the outbox pattern in 3 bullets."},
    ],
    temperature=0.2,
    max_tokens=200,
)
print(resp.choices[0].message.content)
print("finish_reason:", resp.choices[0].finish_reason)
print("usage:", resp.usage)
```

**Step 2: compare temperatures**

```python
prompt = "Suggest a name for an internal tool that summarises Kafka consumer lag. One name only."
for t in [0.0, 0.7, 1.2]:
    names = []
    for _ in range(5):
        r = client.chat.completions.create(
            model=MODEL, temperature=t, max_tokens=10,
            messages=[{"role": "user", "content": prompt}])
        names.append(r.choices[0].message.content.strip())
    print(f"T={t}: {names}  distinct={len(set(names))}")
```

**Step 3: stream tokens and measure TTFT and tokens per second**

```python
import time

start = time.perf_counter()
first = None
chunks = 0
stream = client.chat.completions.create(
    model=MODEL, temperature=0.3, max_tokens=300, stream=True,
    stream_options={"include_usage": True},  # may be unsupported on some compatible servers
    messages=[{"role": "user", "content": "Explain consumer rebalancing in Kafka in 150 words."}])
usage = None
for chunk in stream:
    if chunk.usage:
        usage = chunk.usage
    if chunk.choices and chunk.choices[0].delta.content:
        if first is None:
            first = time.perf_counter()
        chunks += 1
        print(chunk.choices[0].delta.content, end="", flush=True)
end = time.perf_counter()
print(f"\nTTFT={first - start:.2f}s total={end - start:.2f}s chunks={chunks}")
if usage:
    print(f"output tokens/sec ~ {usage.completion_tokens / (end - first):.1f}")
```

**Step 4: count tokens locally and compute cost**

```python
import tiktoken

enc = tiktoken.get_encoding("o200k_base")  # an OpenAI tokenizer; other vendors' tokenizers differ
text = open("README.md").read() if os.path.exists("README.md") else "Spring Boot " * 500
n = len(enc.encode(text))
print("tokens:", n, "chars:", len(text), "chars/token:", round(len(text) / n, 2))

# Fill in current prices from the provider's pricing page (per 1M tokens).
PRICE_IN, PRICE_OUT = 1.00, 4.00   # placeholders, NOT real prices
def cost(input_tokens, output_tokens):
    return input_tokens * PRICE_IN / 1e6 + output_tokens * PRICE_OUT / 1e6

print(f"per call: ${cost(2000, 300):.5f}  per 1M calls: ${cost(2000, 300) * 1e6:,.0f}")
```

**Step 5: the same in Spring AI**

```java
@SpringBootApplication
public class LlmLabApplication {
    public static void main(String[] args) { SpringApplication.run(LlmLabApplication.class, args); }

    @Bean
    CommandLineRunner run(ChatClient.Builder builder) {
        return args -> {
            ChatClient client = builder.build();
            for (double t : new double[]{0.0, 0.7, 1.2}) {
                ChatResponse r = client.prompt()
                        .user("Suggest one name for a Kafka lag dashboard.")
                        .options(OpenAiChatOptions.builder().temperature(t).maxTokens(10).build())
                        .call()
                        .chatResponse();
                System.out.printf("T=%.1f -> %s | usage=%s%n", t,
                        r.getResult().getOutput().getText(), r.getMetadata().getUsage());
            }
            client.prompt().user("Explain backpressure in 100 words.")
                  .stream().content()
                  .doOnNext(System.out::print)
                  .blockLast();
        };
    }
}
```

Use the `spring-ai-starter-model-openai` starter (or the Ollama starter) and the `application.yml` from Section 12.1. Builder and getter names have changed between Spring AI versions; check the docs for your version.

**Expected result:**
- T=0 gives the same or nearly the same name 5 times; T=1.2 gives 4-5 distinct names, some odd.
- Streaming shows TTFT well under total time; total time grows roughly linearly with output tokens.
- English prose comes out around 4 characters per token; code and JSON lower.
- You can state the monthly cost of a feature from tokens per call and call volume.

**Stretch:** run the same 20 prompts at temperature 0 twice and count how many outputs differ. Explain why.

## Interview questions and answers

### Basic

**Q1. What is a large language model, in one sentence, and how does it generate text?** `Basic`

<details><summary>Answer</summary>

- An LLM is a large transformer trained to predict the next token; it generates text by repeatedly predicting a token distribution, picking one token, appending it and repeating.
- Each step: tokens to embeddings, transformer layers, logits over the vocabulary, softmax, decoding strategy.
- Example: "The capital of France is" gives " Paris" with probability ~0.9; it is appended and the loop continues until a stop token or max tokens.
- Trade-off: generation is sequential, so output length drives latency and cost.

**What the interviewer looks for:** autoregressive loop, logits/softmax, tokens not words.
**Likely follow-up:** Why are output tokens more expensive than input tokens? Input is processed in parallel in one prefill pass; each output token needs its own sequential forward pass.

</details>

**Q2. What is the difference between a base model and an instruct/chat model?** `Basic`

<details><summary>Answer</summary>

- A base model only continues text; an instruct model is fine-tuned (SFT plus preference alignment) to follow instructions in a chat format.
- Base: "Write a haiku about Kafka" may continue with more list items.
- Instruct: answers the request, uses a chat template with role tokens, knows when to stop.
- Use base models for further fine-tuning or pure completion; use instruct models in products.

**What the interviewer looks for:** knowing post-training creates the assistant behaviour.
**Likely follow-up:** What is a chat template? The model-specific format with special tokens marking system/user/assistant turns; using the wrong one degrades output.

</details>

**Q3. What do temperature and top-p do? What values would you use for SQL generation vs marketing copy?** `Basic`

<details><summary>Answer</summary>

- Temperature divides logits before softmax: low values sharpen the distribution (safer), high values flatten it (more varied).
- Top-p keeps the smallest set of tokens whose cumulative probability reaches p, then samples from it.
- SQL generation: temperature 0-0.2, because there is usually one correct answer.
- Marketing copy: 0.7-1.0 for variety.
- Tune one of them mainly; extreme settings of both at once are hard to reason about.

**What the interviewer looks for:** mechanism (logits / T), task-based choice.
**Likely follow-up:** Is temperature 0 deterministic? Not fully; server-side batching and floating-point non-associativity can change outputs.

</details>

**Q4. What is a context window and what happens when you exceed it?** `Basic`

<details><summary>Answer</summary>

- The maximum tokens (prompt plus output) the model can process in one request.
- If exceeded, the API returns an error (or some frameworks silently truncate).
- The model is stateless: chat history must be resent each turn, so long conversations fill the window.
- Fixes: trim or summarise history, retrieve only relevant chunks, choose a longer-context model.

**What the interviewer looks for:** statelessness, input plus output budget.
**Likely follow-up:** Does a bigger window solve everything? No; cost and latency grow and models use the middle of long contexts less reliably.

</details>

**Q5. What is a hallucination and why do LLMs hallucinate?** `Basic`

<details><summary>Answer</summary>

- Fluent, confident output that is false or unsupported by the given sources.
- Causes: next-token training optimises plausibility; rare facts are weakly stored; knowledge cutoff; evals that reward guessing over abstaining; sampling randomness; leading questions.
- Example: inventing a realistic but non-existent Spring property name.
- Mitigation preview: RAG, citations, tools for facts, validation, allowing "I don't know".

**What the interviewer looks for:** root causes, not just "it makes things up".
**Likely follow-up:** Can RAG eliminate hallucination? No; it reduces it, but the model can still misread or ignore the context, so you also measure faithfulness.

</details>

**Q6. What are TTFT and tokens per second, and how do they relate to user-perceived latency?** `Basic`

<details><summary>Answer</summary>

- TTFT: time from request to the first output token (network, queueing, prefill).
- Tokens per second: decode speed after that.
- Total ≈ TTFT + output tokens / tokens per second. Example: 0.5 s + 300 / 60 = 5.5 s.
- Streaming makes a long answer feel fast because users see text after TTFT.

**What the interviewer looks for:** decomposition and the role of output length.
**Likely follow-up:** What increases TTFT? Longer prompts, queueing under load, reasoning before the first visible token, cold caches.

</details>

**Q7. What are the system, user, assistant and tool roles?** `Basic`

<details><summary>Answer</summary>

- System (or developer): your instructions and rules; highest priority.
- User: end-user input; untrusted.
- Assistant: previous model outputs, including tool call requests.
- Tool: results of tool calls, linked by a call ID.
- The provider turns these into one token sequence with role markers the model was trained on.

**What the interviewer looks for:** instruction hierarchy and trust boundaries.
**Likely follow-up:** Where do retrieved documents go? In a user (or tool) message, clearly delimited, not in the system prompt.

</details>

### Intermediate

**Q8. Walk me through the LLM training pipeline from raw data to a chat model.** `Intermediate`

<details><summary>Answer</summary>

- **Pretraining:** next-token prediction on trillions of cleaned, deduplicated tokens (web, code, books); most of the compute; produces a base model.
- **SFT:** train on curated instruction-response conversations, loss usually only on assistant tokens; teaches format.
- **Preference alignment:** RLHF (reward model plus PPO with KL penalty) or DPO on chosen/rejected pairs; RLAIF uses AI judges guided by principles.
- **Reasoning RL:** RL on verifiable tasks (maths, code tests) to learn long chains of thought.
- Plus safety tuning, long-context extension and evaluation at each stage.

**What the interviewer looks for:** correct order, purpose of each stage, rough scale differences.
**Likely follow-up:** Which stage gives knowledge and which gives behaviour? Pretraining mostly knowledge; post-training mostly behaviour and format.

</details>

**Q9. Explain RLHF. Why is a KL penalty used?** `Intermediate`

<details><summary>Answer</summary>

- Humans rank pairs of model answers; a reward model is trained so preferred answers score higher.
- The LLM is optimised with RL (classically PPO) to maximise reward on new prompts.
- The KL penalty keeps the policy close to the SFT model so it does not exploit reward-model blind spots (reward hacking) or drift into degenerate text.
- Example: without the penalty, the policy might learn the RM likes long answers and become very verbose.
- Side effects: sycophancy, verbosity, over-refusal.

**What the interviewer looks for:** three components (preferences, RM, RL) and reward hacking awareness.
**Likely follow-up:** Why is PPO hard in practice? Several models in memory (policy, reference, reward, value), sensitive hyperparameters, unstable training.

</details>

**Q10. How does DPO differ from RLHF with PPO? When would you use it?** `Intermediate`

<details><summary>Answer</summary>

- DPO uses the same preference pairs but no explicit reward model and no RL sampling loop.
- Its loss raises the likelihood of chosen vs rejected answers relative to a frozen reference model; `beta` controls drift.
- Pros: simpler, stable, cheaper, runs like supervised training.
- Cons: offline (learns only from the fixed dataset), can overfit; online RL can explore better.
- Use DPO when fine-tuning open models on your own style/preference data.

**What the interviewer looks for:** understanding that DPO implicitly optimises the same objective without a separate RM.
**Likely follow-up:** Where do you get preference pairs? Human reviewers, user thumbs up/down, or a stronger model judging pairs with human spot checks.

</details>

**Q11. What are scaling laws and what did Chinchilla show?** `Intermediate`

<details><summary>Answer</summary>

- Scaling laws: loss falls as a power law with parameters, data and compute; you can extrapolate from small runs.
- Chinchilla (DeepMind, 2022): for fixed compute, scale parameters and tokens together, about 20 tokens per parameter; a 70B model on ~1.4T tokens beat 280B Gopher at similar compute.
- Practice since then: train smaller models on far more tokens than compute-optimal, because inference cost dominates over the model's life.
- Caveat: scaling laws predict loss, not specific task accuracy.

**What the interviewer looks for:** compute-optimal vs inference-optimal distinction.
**Likely follow-up:** Why would you over-train a small model? Training is a one-off cost; a smaller model is cheaper and faster for every request served.

</details>

**Q12. Explain top-k, top-p and min-p. Why might min-p be preferred?** `Intermediate`

<details><summary>Answer</summary>

- Top-k: keep the k most likely tokens. Fixed size, ignores the shape of the distribution.
- Top-p: keep tokens until cumulative probability reaches p. Adaptive, but when the distribution is flat it can include many poor tokens.
- Min-p: keep tokens with probability at least `min_p x p_max`. When the model is confident, very few tokens pass; when uncertain, more pass.
- Example: p_max = 0.6, min_p = 0.1 gives threshold 0.06.
- Min-p is said to allow higher temperatures with less incoherence; mostly available in open-source engines.

**What the interviewer looks for:** precise definitions and adaptivity reasoning.
**Likely follow-up:** In what order are these applied? Typically penalties, temperature, then truncation, then sampling; it varies by engine.

</details>

**Q13. How is LLM API usage priced and how would you estimate the monthly cost of a feature?** `Intermediate`

<details><summary>Answer</summary>

- Billed per token, separately for input and output; output is usually several times pricier; cached input is discounted; reasoning tokens bill as output.
- Formula: `calls x (in_tokens x in_price + out_tokens x out_price)`.
- Example with illustrative prices $1/M in, $4/M out: 2,000 in + 200 out = $0.0028 per call; at 500k calls per month about $1,400.
- Add retries, eval traffic and growth; check the current pricing page.
- Levers: shorter prompts, caching, smaller models, shorter outputs, batch APIs.

**What the interviewer looks for:** a concrete calculation and awareness of output-cost asymmetry.
**Likely follow-up:** What is the cheapest lever usually? Reducing output tokens and routing simple requests to a smaller model.

</details>

**Q14. What is prompt caching and how do you design prompts to benefit from it?** `Intermediate`

<details><summary>Answer</summary>

- The provider stores the KV cache of a prompt prefix; a later request with the identical prefix reuses it, lowering cost and TTFT.
- Prefix match is exact: one changed token invalidates everything after it.
- Design: stable content first (system prompt, tool schemas, few-shot examples, long documents), variable content last (user question, timestamps).
- Some providers cache automatically above a minimum length; others need explicit cache markers. TTLs are short (minutes). Check current docs.
- Monitor cached token counts in usage.

**What the interviewer looks for:** prefix-exactness and layout discipline.
**Likely follow-up:** How is this different from response caching? Prompt caching reuses computation but still generates a fresh answer; response caching returns a stored answer and skips the model.

</details>

**Q15. How do you implement streaming LLM responses in a Spring backend, and what are the pitfalls?** `Intermediate`

<details><summary>Answer</summary>

- Call the provider with streaming (Spring AI `.stream().content()` returns `Flux<String>`) and return it with `text/event-stream` from a WebFlux controller (or use `SseEmitter` in MVC).
- Pitfalls: proxies buffering the stream (disable buffering); load balancer idle timeouts during long pauses (heartbeats); client disconnects not cancelling the upstream call (wasted tokens); usage only at the end of the stream; guardrails on partial text; retrying after partial output.
- Assemble the full response server-side for logging and evals.

**What the interviewer looks for:** practical end-to-end knowledge, not just "use SSE".
**Likely follow-up:** SSE or WebSocket? SSE for one-way token streams (simple, works over HTTP); WebSocket for bidirectional, e.g. voice or interrupting the model.

</details>

**Q16. How do you handle rate limits and transient failures from an LLM provider?** `Intermediate`

<details><summary>Answer</summary>

- Know the limits: RPM and TPM per model and tier; TPM often binds first.
- Retry only transient errors (429, 5xx, overloaded, timeouts) with exponential backoff plus jitter, honouring `Retry-After`; cap attempts (4-5).
- Do not retry 400/401/403 or context-length errors.
- Client-side token budgeting and queueing to smooth bursts.
- Circuit breaker plus fallback model/provider; gateway for shared quotas.
- Idempotency for side effects triggered by the output.

**What the interviewer looks for:** treating the LLM like any rate-limited dependency.
**Likely follow-up:** Why jitter? Without it, many clients retry at the same moment and cause another spike (thundering herd).

</details>

### Advanced

**Q17. Why are LLM outputs non-deterministic even with temperature 0 and a fixed seed?** `Advanced`

<details><summary>Answer</summary>

- Floating-point addition is not associative; GPU kernels may sum in different orders depending on batch size and kernel choice.
- Server-side dynamic batching means your request's batch composition changes between calls, changing numerics slightly.
- Near-ties in logits flip the argmax; once one token differs, the rest of the output diverges.
- Other causes: mixture-of-experts routing affected by batch, model or infrastructure updates behind an alias, provider seeds being best-effort.
- Implications: tolerant evals, pin model versions, log `system_fingerprint` where available, store outputs that must be reproducible.

**What the interviewer looks for:** systems-level explanation (batching, numerics), not "randomness".
**Likely follow-up:** Can you make self-hosted inference deterministic? Partly, with fixed batch size, deterministic kernels or batch-invariant implementations, at some throughput cost.

</details>

**Q18. How do reasoning models work and when would you not use one?** `Advanced`

<details><summary>Answer</summary>

- Trained with RL on verifiable rewards (maths answers, unit tests) to emit long chains of thought before answering; DeepSeek-R1 documented GRPO for this.
- At inference they spend more test-time compute; accuracy rises with thinking budget on hard tasks.
- Do not use them for: low-latency UX, simple classification/extraction, high-volume cheap tasks, or creative writing where gains are small.
- Costs: thinking tokens billed, high and variable latency, harder streaming UX, hidden reasoning not auditable.
- Pattern: route hard requests to reasoning models, the rest to fast models; tune effort level on your eval.

**What the interviewer looks for:** link from training method to strengths, and cost/latency judgement.
**Likely follow-up:** What else is test-time compute? Self-consistency (majority vote over samples) and best-of-N with a verifier.

</details>

**Q19. Are emergent abilities real?** `Advanced`

<details><summary>Answer</summary>

- Wei et al. (2022) reported tasks where performance jumped at certain scales.
- Schaeffer et al. (2023) showed many jumps come from discontinuous metrics like exact match; with continuous metrics improvement looks smooth.
- Example: per-digit accuracy rising from 0.8 to 0.98 moves 5-digit exact match from ~33% to ~90%.
- Practical view: capabilities improve with scale, and on all-or-nothing business metrics they can look sudden; test your task at each model size.

**What the interviewer looks for:** knowing both sides and the metric argument.
**Likely follow-up:** What does this mean for model selection? A smaller model can fail sharply on your task even if it seems "close"; evaluate, do not extrapolate.

</details>

**Q20. Why do benchmarks mislead, and how do you evaluate models for your use case?** `Advanced`

<details><summary>Answer</summary>

- Contamination (test data in training), saturation (MMLU, HumanEval near ceiling), different prompting/scaffolding, style bias in human-preference leaderboards, Goodhart's law.
- Benchmarks rarely match your domain, language or format.
- Process: build 100-500 real labeled examples, define metrics (accuracy, JSON validity, groundedness, latency, cost), run 3-5 candidate models with your actual prompts, compare, then shadow test on live traffic.
- Use public benchmarks (GPQA, SWE-bench Verified, LMArena) only to shortlist.

**What the interviewer looks for:** eval-driven selection, specific failure reasons.
**Likely follow-up:** How do you keep your eval from being contaminated? Keep it private, refresh it from recent production data, and do not paste it into vendor tools that may train on it.

</details>

**Q21. Compare open-weight and closed models for an enterprise. How do you decide?** `Advanced`

<details><summary>Answer</summary>

- Closed (GPT, Claude, Gemini families): usually top quality, managed scaling, fast feature releases; data leaves your boundary (under enterprise terms), vendor lock-in, deprecation schedules.
- Open-weight (Llama, Mistral, Qwen, DeepSeek, Gemma families): full control, data residency, deep fine-tuning, predictable versions; you own GPUs, serving, safety and upgrades; licenses vary.
- Decide on: quality on your eval, cost at your volume (API per-token vs GPU hours at expected utilisation), latency, privacy and residency rules, license terms, team skills.
- Common answer: hybrid behind a gateway; closed for hard tasks, open/self-hosted or managed open for high-volume narrow tasks and sensitive data.

**What the interviewer looks for:** structured trade-offs including total cost of ownership and licensing.
**Likely follow-up:** When does self-hosting become cheaper? At high, steady utilisation where GPUs stay busy; at low or spiky volume, pay-per-token APIs usually win.

</details>

**Q22. What causes hallucination at the training level and what does that imply for mitigations?** `Advanced`

<details><summary>Answer</summary>

- Pretraining rewards plausible continuation, with no explicit "unknown" signal; facts seen rarely are poorly memorised.
- Post-training and benchmarks scored on accuracy reward guessing over abstaining.
- RLHF can add sycophancy: agreeing with false premises because raters liked agreeable answers.
- Implications: supply facts at inference time (RAG, tools), explicitly permit and reward abstention in prompts and evals, verify outputs (citations, schema, DB lookups), lower temperature for factual tasks, avoid leading questions.

**What the interviewer looks for:** connecting the objective and incentives to concrete mitigations.
**Likely follow-up:** How do you measure hallucination? Groundedness/faithfulness checks against sources using LLM-as-judge plus human audits on a sample.

</details>

### Scenario and system-design

**Q23. Your chat assistant's monthly LLM bill tripled after launch, but traffic only doubled. How do you diagnose and fix it?** `Scenario`

<details><summary>Answer</summary>

- **Diagnose:** break cost down by feature, model, and input vs output vs cached tokens. Check tokens per request over time (growing chat history grows quadratically with turns; bigger RAG contexts; longer outputs), retry rate (429 storms double billing), cache hit rate (a timestamp added at the top of the prompt?), and whether traffic moved to a pricier model.
- **Fix:** sliding window plus summary for history; fewer, better chunks (reranking); stable prefix first for caching; concise output instructions plus max tokens; route simple requests to a smaller model; backoff with jitter and client-side token budgeting; per-user quotas.
- **Prevent:** cost dashboards per feature, alerts on tokens per request, a cost check in PR review for prompt changes.

**What the interviewer looks for:** data-driven breakdown and multiple levers.
**Likely follow-up:** How do you prove quality did not drop after cost cuts? Run the eval suite before and after, and A/B test on live traffic with user feedback.

</details>

**Q24. Users complain your streaming chat "freezes for 10 seconds then dumps the whole answer". What is wrong?** `Scenario`

<details><summary>Answer</summary>

- Likely buffering somewhere between the provider and the browser.
- Check each hop: is the backend actually streaming (Flux returned, not collected to a String)? Does the controller produce `text/event-stream`? Does Nginx/ingress/API gateway buffer (`proxy_buffering`, `X-Accel-Buffering: no`)? Is compression or a CDN buffering chunks?
- Also check: reasoning model thinking before visible tokens (show a "thinking" indicator), and the frontend reading the stream incrementally.
- Verify with `curl -N` at each hop.

**What the interviewer looks for:** systematic hop-by-hop debugging.
**Likely follow-up:** The connection drops after 60 s on long answers. Why? Load balancer idle timeout; raise it and send SSE heartbeats.

</details>

**Q25. Your extraction service occasionally returns invalid JSON and sometimes cut-off results. How do you make it reliable?** `Scenario`

<details><summary>Answer</summary>

- Cut-off results: check `finish_reason`; `length` means max tokens was too low or the input too long. Raise the limit, ask for compact output, split the input.
- Invalid JSON: use the provider's structured outputs / JSON schema mode or tool calling, low temperature, validate with a schema (Pydantic or Jackson plus bean validation).
- On validation failure: retry once with the error message, then fall back or route to a human queue.
- Watch for frequency penalties breaking JSON.
- Log failures by type, add failing cases to the eval set ([Module 05](05-prompt-and-context-engineering.md)).

**What the interviewer looks for:** finish-reason awareness and layered validation.
**Likely follow-up:** Does strict schema mode guarantee correct values? No; it guarantees shape, not truth, so still validate business rules.

</details>

**Q26. Legal says customer data cannot leave the EU, and the product team wants the best model. What do you propose?** `Scenario`

<details><summary>Answer</summary>

- Clarify requirements: which data counts (PII, contracts?), whether processing in-region with an EU-hosted endpoint is acceptable, retention and training-use terms.
- Options: closed models through a cloud provider's EU regions with data processing agreements and zero-retention settings, if available (check current offerings); managed open-weight models in an EU region; self-hosted open-weight models in your EU VPC.
- Add PII redaction before calls where possible, and route by data sensitivity: non-sensitive tasks to the best model, sensitive ones to the in-region option.
- Evaluate the options on your eval set, present a quality, cost and compliance matrix, and get legal sign-off.

**What the interviewer looks for:** turning a constraint into architecture options with trade-offs.
**Likely follow-up:** How do you enforce routing? At the LLM gateway, using data classification tags on requests plus audit logs.

</details>

**Q27. Your on-call assistant confidently suggested a Kubernetes command that does not exist. How do you reduce this?** `Scenario`

<details><summary>Answer</summary>

- Root cause: recalling rare, version-specific facts from memory; possibly knowledge cutoff.
- Fixes: RAG over your runbooks and current official docs with required citations; the instruction "if not in the sources, say you don't know"; low temperature; a validation step (check the command against an allowlist or `--help` output in a sandbox); UI showing sources and requiring human confirmation before execution.
- Measure: groundedness on a sampled eval set; track "unsupported command" incidents.

**What the interviewer looks for:** grounding plus verification plus human control for risky actions.
**Likely follow-up:** Would fine-tuning on your runbooks fix it? Not reliably; fine-tuning is poor at injecting facts. Use RAG for knowledge, fine-tuning for format or behaviour ([Module 08](08-fine-tuning-and-model-adaptation.md)).

</details>

## Cheat sheet

- LLM = transformer trained on next-token prediction; generates autoregressively, one forward pass per output token.
- Pipeline: pretraining (knowledge) -> SFT (format) -> RLHF/DPO/RLAIF (preferences) -> reasoning RL (verifiable rewards).
- RLHF = preference pairs -> reward model -> PPO with a KL penalty to avoid reward hacking.
- DPO = preference pairs, no reward model, no RL loop; `beta` limits drift from the reference model.
- GRPO = group-relative RL used for reasoning training (DeepSeek-R1).
- Training compute ≈ 6 x params x tokens. Chinchilla ≈ 20 tokens per parameter; modern small models are deliberately over-trained.
- Emergence: real at the metric level; partly an artefact of all-or-nothing metrics.
- `p_i = e^(z_i/T) / sum e^(z_j/T)`; low T is sharper, T = 0 is greedy.
- Top-k: fixed count. Top-p: cumulative mass. Min-p: relative to the top token.
- Temperature 0 plus seed is not deterministic (batching, floating point, MoE, version changes).
- Always set max tokens and check the finish reason (`length` means truncated).
- 1 token ≈ 4 English characters ≈ 0.75 words.
- Output tokens cost more than input; reasoning tokens bill as output; cached input is discounted.
- Cost = calls x (in x price_in + out x price_out). Check current prices.
- Prompt caching = exact prefix match; stable content first, dynamic content last.
- Total latency ≈ TTFT + output tokens / decode speed. Output length dominates.
- Streaming = SSE; disable proxy buffering, send heartbeats, cancel upstream on disconnect.
- Retry 429/5xx with exponential backoff plus jitter; never retry 400s blindly; make side effects idempotent.
- Hallucination mitigations: RAG, citations, tools, validation, abstention, low temperature, human review.
- Choose models with your own eval; benchmarks only shortlist (contamination, saturation).

## Further reading

- "Attention Is All You Need" (Vaswani et al., 2017): https://arxiv.org/abs/1706.03762
- "Training language models to follow instructions with human feedback" (InstructGPT, Ouyang et al., 2022): https://arxiv.org/abs/2203.02155
- "Direct Preference Optimization: Your Language Model is Secretly a Reward Model" (Rafailov et al., 2023): https://arxiv.org/abs/2305.18290
- "Training Compute-Optimal Large Language Models" (Chinchilla, Hoffmann et al., 2022): https://arxiv.org/abs/2203.15556
- "DeepSeek-R1: Incentivizing Reasoning Capability in LLMs via Reinforcement Learning" (DeepSeek-AI, 2025): https://arxiv.org/abs/2501.12948
- Spring AI reference documentation: https://docs.spring.io/spring-ai/reference/

Next: [Module 05: Prompt and context engineering](05-prompt-and-context-engineering.md)
