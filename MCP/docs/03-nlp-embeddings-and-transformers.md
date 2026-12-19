# Module 03: NLP, embeddings and transformers

> **Why this matters for you:** Every LLM API bill, context-window limit, RAG search and agent prompt is shaped by three ideas from this module: tokens, embeddings and attention. Once you can explain how text becomes numbers and how a transformer mixes information between tokens, you can reason about cost, latency, long-context limits and retrieval quality instead of treating the model as a black box.
> **Time:** 7-9 hours | **Prerequisites:** [Module 01: AI and ML foundations](01-ai-ml-foundations.md), [Module 02: Neural networks and deep learning](02-neural-networks-and-deep-learning.md)

## Learning goals

- After this module you can explain how text becomes tokens and token IDs, and compare word, character and subword tokenization (BPE, WordPiece, SentencePiece).
- After this module you can estimate token counts and explain why tokens drive cost, latency and context limits, including multilingual token inflation.
- After this module you can explain one-hot vs dense embeddings, word2vec intuition, contextual embeddings and cosine similarity.
- After this module you can compute self-attention by hand on a tiny example (Q, K, V, scaled dot product, softmax) and explain multi-head attention.
- After this module you can describe positional encodings (sinusoidal, learned, RoPE) and the full transformer block.
- After this module you can compare encoder-only (BERT), decoder-only (GPT) and encoder-decoder (T5) models and pick one for a task.
- After this module you can explain the quadratic cost of attention and the main long-context techniques (FlashAttention, sliding window, GQA/MQA), plus Mixture of Experts.
- After this module you can avoid common production bugs: tokenizer mismatch, wrong token counts, and exceeding maximum sequence length.

## The big picture

```mermaid
flowchart LR
    T["Raw text"] --> TK["Tokenizer<br/>(BPE / WordPiece)"]
    TK --> IDS["Token IDs<br/>[464, 3797, 3332]"]
    IDS --> E["Embedding lookup<br/>+ position info"]
    E --> B["N x Transformer blocks<br/>(attention + feed-forward)"]
    B --> H["Contextual vectors<br/>(one per token)"]
    H --> O1["Encoder use:<br/>classify / embed"]
    H --> O2["Decoder use:<br/>next-token probabilities"]
```

- Models cannot read text; a **tokenizer** splits text into **tokens** and maps each to an integer **token ID**.
- Each ID is looked up in an **embedding table** to get a dense vector (for example 768 numbers).
- **Position information** is added so the model knows word order.
- A stack of **transformer blocks** lets every token look at other tokens through **attention** and refine its vector.
- The output is a **contextual vector per token**. Encoder models use them for classification and embeddings; decoder models use the last one to predict the next token.
- **Token count** drives cost, latency and whether input fits in the model's **context window**.
- Attention cost grows with the square of sequence length, which is why long context is hard and expensive.

## 1. From text to numbers: tokenization

### 1.1 Why tokenization exists

**In one line:** A tokenizer converts text into a sequence of integer IDs from a fixed vocabulary, because neural networks only process numbers.

**Analogy:** Like a serializer that turns a Java object into bytes with a fixed schema; both sides must use the same schema or the bytes are garbage.

**How it works:**
1. **Normalise** (optional): Unicode normalisation, sometimes lowercasing.
2. **Pre-tokenize:** split on whitespace and punctuation (depends on the tokenizer).
3. **Split into vocabulary units** using learned rules (subwords).
4. **Map to IDs** using the vocabulary table.
5. Add **special tokens** such as beginning-of-sequence, end-of-sequence, padding, `[CLS]`/`[SEP]` for BERT, or chat-role markers for chat models.

**Example:** "Kafka consumers are lagging" might become tokens like `["K", "afka", " consumers", " are", " lag", "ging"]` and IDs like `[42, 17183, 8261, 527, 22171, 3252]`. The exact split and IDs depend entirely on the tokenizer; these are illustrative.

**In production:**
- The tokenizer is part of the model. Using a different tokenizer than the one the model was trained with produces nonsense inputs.
- Decoding (IDs back to text) must also use the same tokenizer; streaming outputs can split multi-byte characters across tokens.

### 1.2 Word, character and subword tokenization

**In one line:** Word-level tokenizers have huge vocabularies and cannot handle new words, character-level makes sequences too long, and subword tokenization is the practical middle ground used by modern models.

**Analogy:** Like choosing a cache key granularity: per-user (word: too many keys, misses for new users), per-byte (character: tiny keyspace but many lookups), or per-segment (subword: balanced).

**How it works:**
1. **Word-level:** one token per word. Vocabulary must include every word; unknown words become `[UNK]`. "Kubernetes" in a 2015 vocabulary might be unknown.
2. **Character-level:** one token per character. No unknowns, small vocabulary, but sequences are several times longer and each token carries little meaning.
3. **Subword:** frequent words stay whole ("the", " consumer"), rare words split into pieces ("Kub" + "ernetes"). No unknowns if the base units include all bytes or characters.

**Example:** "unbelievably" might be split as `["un", "believ", "ably"]`. The model can reuse what it knows about "un-" and "-ably" from other words.

**In production:**
- Every mainstream LLM and embedding model uses subword tokenization.
- Vocabulary size trade-off: bigger vocabulary means shorter sequences (cheaper attention) but a larger embedding table and output layer. Known examples: GPT-2 has a vocabulary of 50,257 tokens; BERT-base about 30,522 WordPiece tokens. Newer models often use larger vocabularies; check the model card.

### 1.3 BPE, WordPiece and SentencePiece

**In one line:** BPE merges the most frequent adjacent symbol pairs, WordPiece merges pairs that most increase training-data likelihood, and SentencePiece is a library that tokenizes raw text (including spaces) without language-specific pre-splitting.

**Analogy:** BPE is like building a compression dictionary: repeatedly replace the most common pair of symbols with a new symbol.

**How it works (BPE training):**
1. Start with a base vocabulary of characters (or all 256 bytes in **byte-level BPE**, used by GPT-2 and later GPT models, so any input text is representable).
2. Count all adjacent pairs in the training corpus.
3. Merge the most frequent pair into a new token (for example "t" + "h" -> "th").
4. Repeat until the vocabulary reaches the target size (for example 50,000).
5. At tokenization time, apply the learned merges in order.

Other algorithms:
- **WordPiece** (BERT): similar merging, but picks merges that maximise likelihood of the training data; continuation pieces are marked with `##` ("play", "##ing").
- **Unigram LM** (often via SentencePiece): starts with a large vocabulary and prunes tokens that least reduce likelihood.
- **SentencePiece** (used by T5 and many multilingual models): treats input as a raw character stream, represents spaces with a special symbol (`▁`), and supports BPE or Unigram. Good for languages without spaces (Japanese, Chinese).

**Example (BPE merges on a tiny corpus "low lower lowest"):**
- Start: `l o w`, `l o w e r`, `l o w e s t`.
- Most frequent pair `l o` -> merge to `lo`. Then `lo w` -> `low`.
- Now "low" is one token, "lower" is `low e r`, "lowest" is `low e s t`. With more merges, `er` and `est` may also become tokens.

**In production:**
- You do not train tokenizers for LLM apps; you use the model's own tokenizer (`tiktoken` for OpenAI models, Hugging Face `AutoTokenizer` for open models, vendor token-counting endpoints for others).
- Different model families tokenize the same text into different counts. Never reuse one model's token count for another model's budget.

### 1.4 Tokens vs words, cost and limits

**In one line:** For typical English text, one token is roughly 4 characters or about three-quarters of a word, and every API price, rate limit and context window is measured in tokens.

**Analogy:** Tokens are like bytes on the wire for a metered API: your bill and your payload size limit are both counted in them.

**How it works:**
1. Rule of thumb for English (from OpenAI's guidance): 1 token is about 4 characters; 100 tokens is about 75 words.
2. **Input tokens:** system prompt + conversation history + retrieved documents + tool definitions + user message.
3. **Output tokens:** generated text. Usually priced higher than input tokens and slower to produce (generated one at a time).
4. **Context window:** maximum input + output tokens the model can handle in one request.
5. Code, JSON, numbers, URLs and non-English text often use more tokens per character than plain English prose.

**Example:** A RAG request with a 600-token system prompt, 5 retrieved chunks of 400 tokens, 200 tokens of history and a 50-token question = 600 + 2,000 + 200 + 50 = **2,850 input tokens**. If the answer is 300 tokens and you serve 100,000 requests per day, that is 285 million input tokens and 30 million output tokens per day. Multiply by the current per-token prices from your provider's pricing page.

**In production:**
- Cost levers are mostly token levers: shorter system prompts, fewer/shorter retrieved chunks, summarised history, prompt caching where supported, smaller models for easy requests.
- Latency also scales with tokens: input tokens affect time to first token; output tokens affect total generation time.
- Always count with the real tokenizer before sending; truncate deterministically (for example, drop the oldest history first), never by blind character slicing.

### 1.5 Multilingual token inflation

**In one line:** Tokenizers trained mostly on English often split other languages and scripts into many more tokens for the same meaning, which raises cost and latency and shrinks effective context.

**Analogy:** Like a compression codec tuned for one data type: it compresses that type well and others poorly.

**How it works:**
1. BPE merges are learned from training-corpus frequency. If English dominates, English words get whole-word tokens.
2. Less represented languages and scripts (for example Hindi, Tamil, Thai, Amharic) end up split into small pieces or even individual bytes.
3. The same sentence can cost several times more tokens than its English translation, depending on the tokenizer.
4. Newer tokenizers with bigger, more multilingual vocabularies reduce this gap but rarely remove it.

**Example:** Measure it yourself in the lab: tokenize "Where is the nearest railway station?" and its Hindi translation with the same tokenizer. Expect the Hindi version to need noticeably more tokens; the exact ratio depends on the tokenizer.

**In production:**
- Budget per language: estimate token counts from real samples in each language, not from English averages.
- Effective context is smaller for inflated languages; chunk sizes for RAG should be defined in tokens, not characters.
- Fairness: users of some languages pay more and get slower responses; consider this in model selection.

## 2. Embeddings

### 2.1 One-hot vs dense embeddings

**In one line:** One-hot vectors represent each token as a huge sparse vector with a single 1 and carry no meaning; dense embeddings are short learned vectors where similar meanings have similar vectors.

**Analogy:** One-hot is like using a primary key: unique but meaningless. A dense embedding is like a rich feature profile where similar items end up close together.

**How it works:**
1. **One-hot:** vocabulary of 50,000 means each token is a 50,000-long vector with one 1. "cat" and "dog" are as different as "cat" and "carburettor" (all pairs are orthogonal).
2. **Dense embedding:** each token ID maps to a learned vector of, say, 768 floats. This is just a lookup table (matrix of shape `[vocab_size, d_model]`).
3. Multiplying a one-hot vector by the embedding matrix is the same as selecting one row; frameworks implement it as a fast lookup (`nn.Embedding`).
4. The embedding values are learned during training like any other weights.

**Example:** Vocabulary 50,000, dimension 768: embedding table has `50,000 * 768 = 38.4 million` parameters. In a 3D toy space, "cat" might be `[0.8, 0.1, 0.6]`, "dog" `[0.7, 0.2, 0.6]`, "car" `[-0.3, 0.9, 0.0]`: cat and dog are close; car is far.

**In production:**
- The embedding table and output layer can be a large share of parameters in small models with big vocabularies.
- "Embeddings" in RAG usually mean **sentence or document embeddings** (one vector per text), produced by a dedicated embedding model, not raw token embeddings.

### 2.2 word2vec intuition

**In one line:** word2vec learns word vectors by predicting words from their neighbours, so words used in similar contexts end up with similar vectors, and some relationships become vector arithmetic.

**Analogy:** "You shall know a word by the company it keeps": like inferring a microservice's role from which services it talks to.

**How it works:**
1. Slide a window over text, for example 2 words on each side.
2. **Skip-gram:** given a centre word, predict its neighbours. **CBOW (continuous bag of words):** given neighbours, predict the centre word.
3. Training adjusts vectors so words that share contexts ("coffee" and "tea" both appear near "cup", "drink", "hot") get similar vectors.
4. The result is one fixed vector per word.

**Example:** The famous result from Mikolov et al. (2013): `vector("king") - vector("man") + vector("woman")` is closest to `vector("queen")`. Similarly `Paris - France + Italy` is close to `Rome`. These analogies work approximately, not perfectly.

**In production:**
- word2vec and GloVe are largely historical for NLP, but the idea of learned dense vectors underpins everything: item2vec for recommendations, user embeddings, and modern sentence embeddings.
- Limitation: one vector per word regardless of meaning. "bank" (river) and "bank" (money) share a vector.

### 2.3 Contextual embeddings

**In one line:** Transformers produce a different vector for the same word depending on the surrounding sentence, so meaning is resolved by context.

**Analogy:** Like a request handler whose behaviour depends on headers and session, not just the URL path.

**How it works:**
1. Start with the static token embedding for "bank".
2. Pass it through transformer layers where attention mixes in information from other tokens.
3. In "I sat on the river bank", the output vector for "bank" moves toward nature/geography meanings. In "I deposited cash at the bank", it moves toward finance.
4. For a **sentence embedding**, pool the token vectors (mean pooling or a special `[CLS]` token) into one vector, usually with a model fine-tuned for similarity (for example Sentence-BERT style models).

**Example:** With a sentence-embedding model, "How do I reset my password?" and "I forgot my login credentials" get a high cosine similarity even though they share almost no words; "How do I reset my router?" scores lower.

**In production:**
- Sentence embeddings power semantic search, RAG retrieval, deduplication, clustering and classification features. See [Module 06](06-embeddings-and-vector-databases.md).
- Embedding models have their own max input length (often a few hundred to a few thousand tokens); longer text is silently truncated by many libraries. Chunk accordingly.
- Changing the embedding model means re-embedding your entire corpus; vectors from different models are not comparable.

### 2.4 Cosine similarity

**In one line:** Cosine similarity measures the angle between two vectors (1 = same direction, 0 = unrelated, -1 = opposite), and is the standard way to compare embeddings.

**Analogy:** Like comparing two users by the direction of their preferences, not by how much activity they have.

**How it works:**
1. `cos(a, b) = (a . b) / (|a| * |b|)`.
2. Dot product `a . b = sum(a_i * b_i)`; norm `|a| = sqrt(sum(a_i^2))`.
3. If vectors are **normalised** to length 1, cosine similarity equals the dot product, which is faster to compute.
4. Euclidean distance on normalised vectors gives the same ranking as cosine.

**Example:**
- `a = [1, 2, 3]`, `b = [2, 4, 6]`: same direction, cosine = 1.0 (b is just 2a).
- `a = [1, 2, 3]`, `c = [3, 0, -1]`: dot = 3 + 0 - 3 = 0, cosine = 0 (unrelated).
- `a = [1, 0]`, `d = [1, 1]`: dot = 1, norms 1 and 1.414, cosine = 0.707.

**In production:**
- Use the similarity metric the embedding model was trained for (most use cosine or dot product on normalised vectors; check the model card).
- Absolute cosine values are not comparable across models: 0.6 may be "very similar" for one model and "weak" for another. Calibrate thresholds on your own labelled pairs.

## 3. From RNNs to attention

### 3.1 Sequence model history and RNN limits

**In one line:** Before transformers, NLP used RNNs and LSTMs that read text one token at a time and squeezed everything into a fixed-size hidden state, which limited parallelism and long-range memory.

**Analogy:** Like summarising a whole conversation into a single fixed-size variable as you go: early details get overwritten.

**How it works:**
1. Bag-of-words and TF-IDF: ignore order; good for keyword search and simple classifiers.
2. RNN/LSTM encoders read a sentence step by step; an encoder-decoder (seq2seq) passes the final hidden state to a decoder for translation.
3. Bottleneck: one vector must hold the whole sentence. Long sentences lose information.
4. **Attention for seq2seq** (Bahdanau et al., 2014) let the decoder look back at all encoder states and weight them, fixing the bottleneck.
5. "Attention Is All You Need" (Vaswani et al., 2017) removed recurrence entirely: the **transformer**.

**Example:** Translating a 40-word sentence with a vanilla seq2seq LSTM: quality drops sharply for long sentences because the final hidden state cannot hold everything. Adding attention largely fixes this.

**In production:**
- TF-IDF/BM25 keyword search is still very useful alongside embeddings (hybrid search, see [Module 07](07-rag-retrieval-augmented-generation.md)).
- See [Module 02](02-neural-networks-and-deep-learning.md) for why sequential processing limits GPU training.

### 3.2 Attention intuition

**In one line:** Attention lets each token decide how much to look at every other token and build its new representation as a weighted mix of them.

**Analogy:** Like a smart lookup: each token sends a **query**, every token advertises a **key**, and the matching strength decides how much of each token's **value** is copied in. It is a soft, weighted version of a hash map lookup.

**How it works:**
1. For the sentence "The animal didn't cross the street because it was too tired", the token "it" needs to know what "it" refers to.
2. "it" compares its query with every token's key. "animal" matches strongly, "street" weakly.
3. The new vector for "it" is mostly the value of "animal" plus a little of others.
4. Every token does this in parallel, in every layer.

**Example:** Attention weights for "it" might look like: animal 0.62, street 0.08, tired 0.12, others 0.18 in total. Change "tired" to "wide" and a well-trained model shifts weight toward "street".

**In production:**
- Attention is what makes LLMs use context: retrieved documents, conversation history and tool results all influence the output through attention.
- Attention weights are tempting to show as "explanations", but they are not reliable explanations of model decisions.

## 4. Self-attention step by step

### 4.1 Queries, keys and values

**In one line:** Each token's vector is projected by three learned matrices into a query (what I am looking for), a key (what I contain) and a value (what I will share).

**Analogy:** Query = the search request, key = the index entry, value = the stored document returned.

**How it works:**
1. Input matrix `X` of shape `[n_tokens, d_model]`.
2. Learned weights `W_Q`, `W_K`, `W_V` of shape `[d_model, d_k]`.
3. `Q = X W_Q`, `K = X W_K`, `V = X W_V`.
4. Each row of `Q`, `K`, `V` belongs to one token.

**Example:** `d_model = 512`, `d_k = 64`: each projection matrix has `512 * 64 = 32,768` parameters per head.

**In production:**
- At inference, the K and V of earlier tokens do not change, so decoders cache them (the **KV cache**), which saves recomputation but uses a lot of GPU memory. See [Module 12](12-llm-inference-serving-and-optimization.md).

### 4.2 Scaled dot-product attention

**In one line:** `Attention(Q, K, V) = softmax(Q K^T / sqrt(d_k)) V`.

**Analogy:** Score every (query, key) pair, convert scores to percentages, then take the percentage-weighted average of values.

**How it works:**
1. **Scores:** `S = Q K^T`, shape `[n, n]`. Entry `(i, j)` says how much token `i` should attend to token `j`.
2. **Scale:** divide by `sqrt(d_k)`. Without this, dot products grow with dimension, softmax becomes extremely peaked, and gradients vanish.
3. **Mask** (optional): set disallowed positions to minus infinity (padding, or future tokens in decoders).
4. **Softmax** each row so the weights sum to 1.
5. **Output:** `softmax(...) V`, shape `[n, d_k]`. Each token's output is a weighted average of value vectors.

**Example:** See the worked example below.

**In production:**
- The `[n, n]` score matrix is why attention cost and naive memory grow with the square of sequence length.

### 4.3 Worked example with real numbers

**In one line:** Three tokens, dimension 2, computed fully by hand.

**Analogy:** Like tracing one request through a system with pen and paper before trusting the dashboards.

**How it works:** Assume we already have (after projection):

```text
token   Q        K        V
the     [1, 0]   [1, 0]   [1, 0]
cat     [0, 1]   [0, 1]   [0, 2]
sat     [1, 1]   [1, 1]   [1, 1]
```

1. **Scores `Q K^T`:**
   - "the" (q = [1,0]) vs keys: [1, 0, 1].
   - "cat" (q = [0,1]): [0, 1, 1].
   - "sat" (q = [1,1]): [1, 1, 2].
2. **Scale by `sqrt(2) = 1.414`:**
   - the: [0.707, 0, 0.707]
   - cat: [0, 0.707, 0.707]
   - sat: [0.707, 0.707, 1.414]
3. **Softmax per row:**
   - the: `e^0.707 = 2.028`, `e^0 = 1`. Sum = 5.056. Weights = [0.401, 0.198, 0.401].
   - cat: [0.198, 0.401, 0.401].
   - sat: `e^1.414 = 4.113`. Sum = 2.028 + 2.028 + 4.113 = 8.169. Weights = [0.248, 0.248, 0.503].
4. **Weighted sum of values:**
   - the: `0.401*[1,0] + 0.198*[0,2] + 0.401*[1,1]` = **[0.802, 0.797]**.
   - cat: `0.198*[1,0] + 0.401*[0,2] + 0.401*[1,1]` = **[0.599, 1.203]**.
   - sat: `0.248*[1,0] + 0.248*[0,2] + 0.503*[1,1]` = **[0.752, 1.000]** (rounded).

**Example (with a causal mask):** In a decoder, "the" can only see itself, so its output is just `V_the = [1, 0]`. "cat" can see "the" and "cat": scores [0, 0.707], softmax [0.330, 0.670], output `0.330*[1,0] + 0.670*[0,2]` = [0.330, 1.340].

**In production:**
- Real models do this with `d_k = 64` or 128, many heads, dozens of layers, and thousands of tokens, all as batched matrix multiplications on GPUs.

### 4.4 Multi-head attention

**In one line:** Run several attention operations ("heads") in parallel with different projections, so different heads can focus on different relationships, then concatenate and project the results.

**Analogy:** Like running several specialised indexes over the same table (one by customer, one by date, one by product) and combining the results.

**How it works:**
1. Split `d_model` into `h` heads, each of size `d_k = d_model / h`.
2. Each head has its own `W_Q`, `W_K`, `W_V` and computes attention independently.
3. Concatenate the head outputs back to `d_model`.
4. Apply an output projection `W_O`.

**Example:** The original transformer used `d_model = 512` and `h = 8`, so `d_k = 64`. BERT-base uses `d_model = 768`, 12 heads, `d_k = 64`. Studies have found heads that track syntax (verb to its subject), nearby positions, or coreference, though many heads are hard to interpret.

**In production:**
- Total compute is similar to one big head of size `d_model`, but the representation is richer.
- The number of K/V heads drives KV cache size; **GQA/MQA** reduce it (section 7.3).

## 5. Position and the transformer block

### 5.1 Positional encoding: sinusoidal, learned and RoPE

**In one line:** Attention itself ignores order (it treats input as a set), so transformers inject position information into token representations.

**Analogy:** Like adding a sequence number to each Kafka message so a consumer can reconstruct order after parallel processing.

**How it works:**
1. **Sinusoidal (original transformer):** add fixed sine/cosine waves of different frequencies: `PE(pos, 2i) = sin(pos / 10000^(2i/d))`, `PE(pos, 2i+1) = cos(...)`. No learned parameters.
2. **Learned absolute positions (BERT, GPT-2):** a learned embedding per position up to a maximum (BERT: 512 positions; GPT-2: 1,024). Cannot go beyond the maximum without changes.
3. **RoPE (rotary position embedding, from the RoFormer paper):** rotate query and key vectors by an angle proportional to position. The dot product between `q` at position `m` and `k` at position `n` then depends on the relative distance `m - n`. Widely used in modern open LLMs.
4. **ALiBi:** add a distance-based penalty directly to attention scores; another relative scheme.
5. Context-extension tricks (for example RoPE scaling variants) adjust rotary frequencies so models can handle longer inputs than they were originally trained on, usually with some extra fine-tuning.

**Example:** Without positions, "dog bites man" and "man bites dog" produce the same set of token vectors and the model cannot tell them apart.

**In production:**
- The maximum sequence length is a hard limit tied to the positional scheme and training. Going beyond it causes errors or garbage output.
- "Supports 128k context" does not mean it uses all 128k equally well; test retrieval of facts placed at different depths in long inputs with your own evals.

### 5.2 The transformer block

**In one line:** A transformer block is multi-head self-attention followed by a position-wise feed-forward network, each wrapped with a residual connection and layer normalization.

**Analogy:** Attention is the "communication" step (tokens exchange information, like services calling each other); the feed-forward network is the "computation" step (each token processes its own state independently, like local business logic).

**How it works (pre-norm variant, common in modern LLMs):**
1. `h = x + MultiHeadAttention(LayerNorm(x))`.
2. `out = h + FeedForward(LayerNorm(h))`.
3. Feed-forward: `Linear(d_model -> d_ff)`, activation (GELU or a gated variant like SwiGLU), `Linear(d_ff -> d_model)`. Classic `d_ff = 4 * d_model`.
4. Stack N blocks (BERT-base: 12; GPT-2 small: 12; large LLMs: dozens).
5. The original paper used post-norm (`LayerNorm(x + sublayer(x))`); pre-norm is generally more stable for deep stacks.

**Example:** BERT-base: 12 blocks, `d_model = 768`, 12 heads, `d_ff = 3072`, about 110 million parameters. Per block, the feed-forward network has about `2 * 768 * 3072` = 4.7 million weights, roughly twice the attention projections (`4 * 768 * 768` = 2.4 million). Feed-forward layers hold most parameters in many transformers.

**In production:**
- Model size is mostly `N layers * (attention + feed-forward)` plus embeddings. Knowing this lets you sanity-check parameter counts and memory.
- Residual + layer norm are what make it possible to stack many blocks (see [Module 02](02-neural-networks-and-deep-learning.md)).

## 6. Transformer families

### 6.1 Encoder-only (BERT)

**In one line:** Encoder-only models see the whole input in both directions and produce rich contextual vectors, ideal for understanding tasks, not for open-ended generation.

**Analogy:** Like a read-only analytics engine: excellent at understanding and indexing data, not designed to write new documents.

**How it works:**
1. Bidirectional self-attention: every token sees every other token (no causal mask).
2. Pretrained with **masked language modelling (MLM):** hide about 15% of tokens and predict them from both sides.
3. Use the `[CLS]` vector or pooled token vectors for classification, or token vectors for tagging (named entity recognition).

**Example:** Fine-tune a BERT-style model on 20,000 labelled support tickets to classify into 30 categories. It runs on CPU in tens of milliseconds and is cheap compared with calling an LLM for every ticket.

**In production:**
- Common uses: classification, named entity recognition, sentence embeddings (many embedding models are encoder-based), and **cross-encoder rerankers** in RAG.
- Small, fast and cheap to serve; a strong choice when you have labelled data and a fixed label set.

### 6.2 Decoder-only (GPT)

**In one line:** Decoder-only models use causal (left-to-right) attention and are trained to predict the next token, which makes them natural text generators; almost all modern chat LLMs are decoder-only.

**Analogy:** Like an append-only log writer: each new entry is written based only on what came before.

**How it works:**
1. Causal mask: token `i` attends only to tokens `0..i`.
2. Pretrained with **next-token prediction** on huge text corpora.
3. Generation: predict a distribution over the vocabulary, pick a token (sampling), append it, repeat.
4. Instruction tuning and preference tuning turn a raw next-token predictor into a helpful assistant (see [Module 04](04-large-language-models.md)).

**Example:** Input "The capital of France is" -> the model's top next-token probabilities might be " Paris" 0.92, " a" 0.02, ... It appends " Paris" and continues.

**In production:**
- Generation is sequential per output token, so output length dominates latency. KV caching avoids recomputing earlier tokens.
- One architecture handles many tasks via prompting, which is why decoder-only became dominant.

### 6.3 Encoder-decoder (T5)

**In one line:** Encoder-decoder models encode the full input bidirectionally, then a decoder generates output while attending to the encoded input through cross-attention.

**Analogy:** Like a two-stage pipeline: a parser builds a full understanding of the request, then a renderer produces the response while consulting the parsed structure.

**How it works:**
1. Encoder: bidirectional self-attention over the input.
2. Decoder: causal self-attention over generated tokens plus **cross-attention** where queries come from the decoder and keys/values from the encoder output.
3. T5 framed every task as text-to-text ("translate English to German: ...", "summarize: ...") and was pretrained with a span-corruption objective (mask spans, generate them).

**Example:** Translation and summarisation: the input (an article) is fully read, then a summary is generated. The original 2017 transformer was an encoder-decoder for machine translation.

**In production:**
- Still used for translation, summarisation and some speech models (for example Whisper is an encoder-decoder for speech recognition).
- For general-purpose assistants, decoder-only models dominate.

### 6.4 When to use which

| Need | Family | Example models |
|------|--------|----------------|
| Classify, tag, rerank, embed | Encoder-only | BERT, RoBERTa, sentence-transformers models |
| Open-ended generation, chat, agents, code | Decoder-only | GPT family, Llama family, Mistral family |
| Input-to-output transformation (translate, summarise) | Encoder-decoder or decoder-only | T5, BART; modern decoder-only LLMs also do this well |

### 6.5 Causal masking

**In one line:** A causal mask prevents each position from attending to future positions, so a decoder cannot cheat by looking at the answer during training.

**Analogy:** Like a time-travel guard in a feature store: features for an event may only use data from before that event.

**How it works:**
1. Build an upper-triangular mask over the `[n, n]` score matrix.
2. Set future positions to minus infinity before softmax, so their weights become 0.
3. During training, all positions are predicted in parallel with one forward pass (teacher forcing): position `i` predicts token `i+1` using tokens `0..i`.

**Example:**

```text
scores mask (1 = allowed)
        the  cat  sat
the      1    0    0
cat      1    1    0
sat      1    1    1
```

**In production:**
- This parallel training is a key reason transformers train faster than RNNs: one forward pass gives a training signal at every position.
- Padding masks are separate: they stop real tokens from attending to padding in batched inputs. Wrong padding side or missing attention masks are common batching bugs.

### 6.6 Pretraining objectives: masked LM vs next-token prediction

**In one line:** Masked language modelling predicts hidden tokens using both sides of the context (good for understanding); next-token prediction predicts the following token using only the left side (good for generation).

**Analogy:** MLM is a fill-in-the-blanks exam; next-token prediction is autocomplete.

**How it works:**
1. **MLM (BERT):** mask about 15% of tokens; loss only on masked positions; bidirectional.
2. **Next-token prediction (GPT):** loss on every position; causal.
3. **Span corruption (T5):** mask contiguous spans and generate them.
4. All are **self-supervised**: labels come from the text itself (see [Module 01](01-ai-ml-foundations.md)).

**Example:** "The [MASK] sat on the mat" -> predict "cat" (MLM). "The cat sat on the" -> predict "mat" (next token).

**In production:**
- Next-token prediction uses every token as a training signal and directly supports generation, one reason decoder-only models scaled so well.
- MLM-pretrained encoders remain the backbone of many embedding models and rerankers.

## 7. Scaling attention: cost and long context

### 7.1 Quadratic attention cost

**In one line:** Self-attention compares every token with every other token, so compute and naive memory grow with `n^2` for sequence length `n`.

**Analogy:** Like an all-pairs join without an index: doubling the rows quadruples the work.

**How it works:**
1. Score matrix per head per layer: `n * n` entries.
2. Compute is about `O(n^2 * d)` for attention, plus `O(n * d^2)` for projections and feed-forward.
3. For short inputs the feed-forward part dominates; for long inputs the attention part grows fastest.

**Example:**
- `n = 1,024`: about 1.05 million scores per head per layer.
- `n = 8,192`: about 67 million (64x more for 8x longer).
- `n = 131,072` (128k): about 17.2 billion scores per head per layer. Materialising that naively would be impossible; real systems use the techniques below.

**In production:**
- Long prompts raise time-to-first-token and cost. Sending a 100-page document "just in case" is expensive and often less accurate than retrieving the right 5 chunks.
- During generation, each new token attends to all previous tokens through the KV cache, so per-token cost grows linearly with context length, and KV cache memory grows linearly too.

### 7.2 FlashAttention and sliding-window attention

**In one line:** FlashAttention computes exact attention faster and with far less memory by processing it in tiles inside fast on-chip GPU memory; sliding-window attention limits each token to a nearby window to cut cost.

**Analogy:** FlashAttention is like streaming a join in blocks that fit in L1 cache instead of materialising the full result table in RAM. Sliding window is like each service only talking to its neighbours.

**How it works:**
1. **FlashAttention (Dao et al., 2022):** never materialises the full `n x n` matrix in GPU main memory (HBM). It loads blocks of Q, K, V into on-chip SRAM, computes partial softmax with a running max and sum (online softmax), and writes only the output. Same math, exact result, memory linear in `n`, and faster because it is memory-bandwidth bound. Later versions improved speed further.
2. **Sliding-window attention:** token `i` attends only to the last `w` tokens (for example `w = 4,096`). Cost is `O(n * w)`. Stacking layers lets information travel further than `w` indirectly. Used in Longformer (with some global tokens) and in some open LLMs such as Mistral 7B.
3. **Sparse attention patterns:** combinations of local windows, strided patterns and a few global tokens.

**Example:** With a 32k context and a 4k window, each token computes 4k scores instead of up to 32k: about 8x less attention work in the later positions.

**In production:**
- FlashAttention-style kernels are standard in modern training and serving stacks (PyTorch's `scaled_dot_product_attention` can dispatch to efficient kernels; vLLM and others use optimised attention). You get the benefit by using up-to-date libraries.
- Sliding-window models may lose exact recall of very distant tokens; evaluate on your long-document tasks.

### 7.3 GQA and MQA

**In one line:** Multi-query attention (MQA) shares one set of keys and values across all query heads, and grouped-query attention (GQA) shares each K/V set across a group of query heads, shrinking the KV cache and speeding up inference.

**Analogy:** Like many readers sharing one replica (MQA) or a few replicas (GQA) instead of each reader getting a private copy.

**How it works:**
1. Standard multi-head attention (MHA): `h` query heads, `h` key heads, `h` value heads.
2. **MQA (Shazeer, 2019):** `h` query heads, 1 key head, 1 value head.
3. **GQA (Ainslie et al., 2023):** `h` query heads, `g` K/V heads (for example 32 query heads, 8 K/V groups).
4. KV cache size per token per layer = `2 * num_kv_heads * head_dim * bytes`.

**Example:** 32 query heads, head dim 128, BF16 (2 bytes), 32 layers.
- MHA (32 K/V heads): `2 * 32 * 128 * 2 = 16,384` bytes per token per layer; times 32 layers = 524,288 bytes, about **0.5 MB per token**. A 32k-token context needs about 16 GB of KV cache per sequence.
- GQA with 8 K/V heads: 4x smaller, about 0.125 MB per token, about 4 GB for 32k tokens.

**In production:**
- Many modern open LLMs use GQA. Smaller KV cache means more concurrent requests per GPU and longer contexts. See [Module 12](12-llm-inference-serving-and-optimization.md).
- MQA saves the most memory but can cost some quality; GQA is the common compromise.

### 7.4 Mixture of Experts (MoE)

**In one line:** A Mixture of Experts layer replaces one big feed-forward network with many smaller "expert" networks plus a router that sends each token to only a few of them, so total parameters grow without growing compute per token.

**Analogy:** Like an API gateway routing each request to 2 of 8 specialised microservices instead of every request hitting one giant monolith.

**How it works:**
1. In each MoE layer, there are `E` expert feed-forward networks (for example 8).
2. A small **router** (gating network) scores the experts for each token and picks the top `k` (for example 2).
3. The token's output is the weighted sum of the chosen experts' outputs.
4. Training adds a **load-balancing** loss so tokens spread across experts instead of overloading a few.
5. **Total parameters** are large, but **active parameters** per token are much smaller.

**Example:** Mixtral 8x7B (Mistral AI) has 8 experts per layer and routes each token to 2. Its total parameter count is about 47B, but only about 13B parameters are active per token, so per-token compute is closer to a 13B dense model.

**In production:**
- MoE gives better quality per unit of compute, but **all experts must be in memory**, so GPU memory needs follow total parameters, not active parameters.
- Serving is more complex: expert parallelism across GPUs, uneven expert load, all-to-all communication.
- Several frontier models are reported or confirmed to use MoE; check vendor documentation for specifics.

### 7.5 Vision transformers and multimodal models (briefly)

**In one line:** Vision transformers (ViT) split an image into patches and treat each patch like a token; multimodal models map images, audio and text into token sequences that a single transformer can process together.

**Analogy:** Like converting different payload formats (JSON, Protobuf, CSV) into one canonical event schema so one stream processor can handle all of them.

**How it works:**
1. **ViT ("An Image is Worth 16x16 Words", Dosovitskiy et al., 2020):** a 224x224 image split into 16x16 patches gives `14 * 14 = 196` patches. Each patch is flattened and linearly projected to an embedding, positions are added, and a standard transformer encoder processes them.
2. **CLIP (OpenAI):** trains an image encoder and a text encoder so matching image-caption pairs have similar embeddings (contrastive learning). Enables zero-shot image classification and text-to-image search.
3. **Vision-language models:** an image encoder produces visual tokens that are projected into the LLM's embedding space and placed in the sequence next to text tokens.
4. **Audio:** speech models convert audio to spectrogram frames processed by transformers (for example Whisper).

**Example:** Ask a vision-language model "What is the total on this invoice?" with an image attached. The image becomes a few hundred to a few thousand visual tokens (depending on the model and resolution), then attention connects your question tokens with the relevant image patches.

**In production:**
- Images consume tokens (and cost) like text; resolution settings change the token count. Check the provider's docs for image token accounting.
- Multimodal embeddings (CLIP-style) allow searching images with text queries in the same vector index.

## 8. Mapping to production

### 8.1 Tokenizer mismatch bugs

**In one line:** Using the wrong tokenizer, wrong special tokens, or wrong chat template silently degrades model quality without throwing errors.

**Analogy:** Like deploying a consumer with a different Avro schema version than the producer: it may deserialise without crashing but read garbage fields.

**How it works (typical failures):**
1. Loading model weights from one checkpoint and the tokenizer from another (different vocabulary or merges).
2. Missing or duplicated special tokens (BOS/EOS), so the model never sees an end-of-sequence or sees two starts.
3. Wrong **chat template** for instruction-tuned open models; each model family expects specific role markers.
4. Lowercasing input for a cased model, or vice versa.
5. Counting tokens with one model's tokenizer and sending to another model.

**Example:** A team serves an open instruction-tuned model but formats prompts as plain text instead of using the tokenizer's `apply_chat_template`. Answers become rambling and ignore instructions. Fixing the template restores quality with no other change.

**In production:**
- Always load tokenizer and model from the same identifier and revision; pin both.
- Add a regression test: tokenize a fixed set of strings and compare IDs with a golden file.
- For embeddings, store the embedding model name and version with each vector.

### 8.2 Counting tokens and max sequence limits

**In one line:** Count tokens with the model's own tokenizer before every request, and enforce a budget so input plus expected output stays within the context window.

**Analogy:** Like validating payload size against an API gateway limit before sending, instead of waiting for a 413 error.

**How it works:**
1. Use `tiktoken` for OpenAI models (`tiktoken.encoding_for_model(...)`), Hugging Face `AutoTokenizer` for open models, or the provider's token-counting API where offered.
2. Budget: `system + tools + history + retrieved context + user message + max_output_tokens <= context_window`, with a safety margin (chat formatting adds a few tokens per message).
3. If over budget, apply a deterministic policy: drop or summarise oldest history, reduce retrieved chunks, truncate documents at chunk boundaries.
4. Encoder models (BERT-style, many embedding models) have their own max length (BERT: 512 tokens). Libraries often truncate silently.

**Example:** Context window 128k tokens, `max_output_tokens = 4,000`, safety margin 1,000. The input budget is 123k tokens. A user pastes a 150k-token log file: reject with a helpful message, or chunk, retrieve the relevant parts, and summarise.

**In production:**
- Log input and output token counts per request with model name; build cost dashboards by feature and tenant.
- Rate limits are often in tokens per minute as well as requests per minute; plan throttling accordingly.
- Long context is not free accuracy: models can miss information buried in the middle of long inputs ("lost in the middle", Liu et al., 2023). Retrieval plus a shorter context often works better.

## How it works in production

A realistic setup: a support platform that classifies tickets, searches a knowledge base semantically, and calls an LLM to draft replies. Tokens, embeddings and transformer families each play a role.

```mermaid
flowchart LR
    U["Ticket text"] --> TC["Token counter<br/>(model tokenizer)"]
    TC -->|"within budget"| CL["Encoder classifier<br/>(fine-tuned BERT-style)"]
    U --> EM["Embedding model<br/>(sentence-transformers)"]
    EM --> VS["Vector index<br/>(cosine similarity)"]
    VS --> RR["Cross-encoder reranker"]
    RR --> PB["Prompt builder<br/>(token budget)"]
    CL --> PB
    PB --> LLM["Decoder-only LLM"]
    LLM --> R["Draft reply + token usage log"]
```

- **Classification:** a small encoder model fine-tuned on labelled tickets assigns category and priority in tens of milliseconds on CPU. Cheap per ticket, high throughput.
- **Embeddings:** each knowledge-base article is chunked by tokens (for example 300-500 tokens with overlap) and embedded once; the ticket is embedded at request time. Vectors are normalised so cosine similarity is a dot product.
- **Retrieval and reranking:** top 50 by cosine similarity from the vector index, then a cross-encoder (encoder-only model that reads query and chunk together) reranks to the best 5. See [Module 07](07-rag-retrieval-augmented-generation.md).
- **Prompt building with a token budget:** system prompt (about 500 tokens) + 5 chunks (about 2,000) + ticket (up to 1,000, truncated with a policy) + output cap (500). Counted with the target model's tokenizer.
- **Generation:** a decoder-only LLM drafts the reply. Latency is dominated by output tokens; streaming improves perceived speed.
- **Observability:** log per request: model name and version, input tokens, output tokens, latency (time to first token and total), retrieved chunk IDs and similarity scores.
- **Failure modes and handling:**
  - Ticket in a language with token inflation exceeds budget: language-aware budgets and truncation.
  - Embedding model upgraded but old vectors kept: similarity scores become meaningless. Fix by versioning the index and re-embedding everything before switching.
  - Long tickets silently truncated by the embedding model's max length: chunk long inputs, or embed a summary.
  - Wrong chat template after switching open models: regression tests on a fixed eval set catch it.
  - Cost spikes: a dashboard of tokens per feature shows that a new feature appends full conversation history every turn; fix with summarisation.

## Common mistakes and anti-patterns

- **Estimating tokens by word count or characters in production code.** Fine for a back-of-envelope, wrong for limits and billing. Use the real tokenizer.
- **Reusing one model's tokenizer for another model.** Counts and IDs differ; budgets break and inputs become garbage.
- **Ignoring multilingual inflation.** Budgets and chunk sizes tuned on English overflow for other languages.
- **Mixing embeddings from different models or versions in one index.** Similarities become meaningless. Version the index.
- **Treating cosine similarity thresholds as universal.** Calibrate per embedding model on labelled pairs.
- **Stuffing the whole context window because it is available.** Higher cost and latency, and often worse answers. Retrieve and rank instead.
- **Using an LLM where a fine-tuned encoder would do.** For fixed-label classification at scale, an encoder is cheaper, faster and often more accurate.
- **Forgetting attention and padding masks when batching.** Outputs change with batch composition.
- **Wrong or missing chat template for open models.** Quality drops silently.
- **Assuming MoE models need little memory because few parameters are active.** All experts must be loaded.
- **Showing attention weights as explanations to users or auditors.** They are not reliable explanations.

## Tech lead lens

- **Token economics is your cost model.** Build a per-feature estimate: requests per day * (input tokens + output tokens) * current prices. Revisit it when prompts, retrieval settings or models change.
- **Pick the right family:** encoders for classify/embed/rerank, decoder LLMs for generation and reasoning, encoder-decoder for some translation/speech tasks. Mixing them is normal and cost-effective.
- **Long context vs retrieval:** long context is simpler to build; retrieval is usually cheaper and more accurate for large corpora. Decide with evals, not vendor marketing.
- **Embedding model choice is a long-term commitment:** switching means re-embedding everything. Evaluate on your data, and consider dimension, max input length, languages, licence and hosting.
- **Multilingual products:** test tokenizer efficiency and quality per language; it affects cost, latency and fairness.
- **What to measure:** tokens per request (p50/p95), cost per feature and per tenant, time to first token, truncation rate, retrieval hit rate, classification accuracy per category.
- **How to explain to stakeholders:** "We pay per token, both in and out. Longer prompts are slower and more expensive, and do not always improve answers. We control cost by sending only what the model needs."

## Hands-on lab

**Goal:** Count tokens with two tokenizers, see multilingual inflation, compute sentence embeddings and cosine similarity, and implement self-attention in about 20 lines of NumPy.

**Step 1: set up**

```bash
python -m venv .venv && source .venv/bin/activate
pip install tiktoken transformers sentence-transformers numpy
```

**Step 2: tokenization (`tokens.py`)**

```python
import tiktoken
from transformers import AutoTokenizer

texts = {
    "english": "Where is the nearest railway station?",
    "hindi": "सबसे नज़दीकी रेलवे स्टेशन कहाँ है?",
    "code": "public static void main(String[] args) { System.out.println(\"hi\"); }",
    "json": '{"orderId": 12345, "status": "SHIPPED", "items": [{"sku": "A-1", "qty": 2}]}',
}

enc = tiktoken.get_encoding("cl100k_base")          # tokenizer used by several OpenAI models
bert = AutoTokenizer.from_pretrained("bert-base-uncased")

for name, text in texts.items():
    ids = enc.encode(text)
    print(f"{name:8s} chars={len(text):3d} tiktoken={len(ids):3d} "
          f"bert={len(bert.tokenize(text)):3d} chars/token={len(text)/len(ids):.2f}")

ids = enc.encode("Kafka consumers are lagging")
print([enc.decode([i]) for i in ids])               # see the actual subword pieces
print(bert.tokenize("Kafka consumers are lagging")) # WordPiece pieces with ##
```

**Expected result:**
- English prose shows roughly 4 characters per token with `cl100k_base`.
- The Hindi sentence needs noticeably more tokens than the English sentence of the same meaning (exact ratio depends on the tokenizer).
- BERT and tiktoken give different counts for the same text, proving counts are tokenizer-specific.
- You can see subword pieces and WordPiece `##` continuations.

Try also `tiktoken.get_encoding("o200k_base")` (a newer, larger-vocabulary encoding) and compare the Hindi count.

**Step 3: sentence embeddings and cosine similarity (`embed.py`)**

```python
import numpy as np
from sentence_transformers import SentenceTransformer

model = SentenceTransformer("sentence-transformers/all-MiniLM-L6-v2")   # 384-dim embeddings
sentences = [
    "How do I reset my password?",
    "I forgot my login credentials",
    "How do I reset my router?",
    "Kafka consumer lag is increasing",
]
emb = model.encode(sentences, normalize_embeddings=True)   # unit-length vectors
print("shape:", emb.shape)                                 # (4, 384)

sim = emb @ emb.T                                          # cosine similarity (normalised)
for i, s in enumerate(sentences):
    best = np.argsort(-sim[i])[1]                          # most similar other sentence
    print(f"{s!r:40s} -> {sentences[best]!r} ({sim[i, best]:.3f})")
```

**Expected result:**
- Shape `(4, 384)`.
- "How do I reset my password?" is most similar to "I forgot my login credentials" even with few shared words; the router sentence scores lower; the Kafka sentence is far from all of them. Exact scores vary by model version.

**Step 4: self-attention in NumPy (`attention.py`)**

```python
import numpy as np

def softmax(x, axis=-1):
    x = x - x.max(axis=axis, keepdims=True)        # numerical stability
    e = np.exp(x)
    return e / e.sum(axis=axis, keepdims=True)

def self_attention(X, W_q, W_k, W_v, causal=False):
    Q, K, V = X @ W_q, X @ W_k, X @ W_v            # [n, d_k] each
    scores = Q @ K.T / np.sqrt(K.shape[-1])        # [n, n]
    if causal:
        mask = np.triu(np.ones_like(scores), k=1).astype(bool)
        scores = np.where(mask, -1e9, scores)      # hide future tokens
    weights = softmax(scores, axis=-1)             # rows sum to 1
    return weights @ V, weights                    # [n, d_k], [n, n]

# 1. Check against the hand calculation in section 4.3 (Q, K, V given directly)
Q = K = np.array([[1, 0], [0, 1], [1, 1]], dtype=float)
V = np.array([[1, 0], [0, 2], [1, 1]], dtype=float)
w = softmax(Q @ K.T / np.sqrt(2))
print(np.round(w, 3))       # [[0.401 0.198 0.401] [0.198 0.401 0.401] [0.248 0.248 0.503]]
print(np.round(w @ V, 3))   # [[0.802 0.797] [0.599 1.203] [0.752 1.0]]

# 2. Full layer with random projections: 5 tokens, d_model = 8, d_k = 4
rng = np.random.default_rng(0)
X = rng.normal(size=(5, 8))
W_q, W_k, W_v = (rng.normal(size=(8, 4)) for _ in range(3))
out, weights = self_attention(X, W_q, W_k, W_v)
print(out.shape, weights.shape, weights.sum(axis=1))   # (5, 4) (5, 5) [1. 1. 1. 1. 1.]

# 3. Causal version: upper triangle of weights must be zero
_, cw = self_attention(X, W_q, W_k, W_v, causal=True)
print(np.round(cw, 3))      # first row is [1, 0, 0, 0, 0]
```

**Expected result:** the weights and outputs in part 1 match section 4.3 exactly, every row of attention weights sums to 1, and in the causal version the first token attends only to itself (first row `[1, 0, 0, 0, 0]`) with zeros above the diagonal.

**Stretch goals:**
- Add multi-head attention: split `d_model` into heads, run `self_attention` per head, concatenate.
- Use Hugging Face `AutoModel.from_pretrained("bert-base-uncased", output_attentions=True)` and inspect attention shapes `[batch, heads, n, n]`.
- **Java note:** for token counting in Java, libraries such as JTokkit implement tiktoken-compatible encodings; for embeddings, LangChain4j and Spring AI provide embedding model clients, and ONNX Runtime/DJL can run sentence-transformer models exported to ONNX in-process.

## Interview questions and answers

### Basic

**Q1. What is a token, and why do LLM providers charge by tokens?** `Basic`

<details><summary>Answer</summary>

- A token is a unit of text from the model's vocabulary, often a subword; the model reads and writes token IDs.
- For English, roughly 4 characters or three-quarters of a word per token.
- Compute and memory scale with the number of tokens processed and generated, so tokens are the natural billing unit.
- Example: a 2,850-token prompt plus a 300-token answer is billed as input and output tokens separately, typically at different prices.

**What the interviewer looks for:** Understanding of tokens as the unit of cost, latency and limits.
**Likely follow-up:** "Why are output tokens usually more expensive?" They are generated one at a time, each needing a forward pass, while input tokens are processed in parallel.

</details>

**Q2. Why do modern models use subword tokenization instead of words or characters?** `Basic`

<details><summary>Answer</summary>

- Word-level: huge vocabularies and unknown words (`[UNK]`) for new terms.
- Character-level: no unknowns but very long sequences and weak per-token meaning.
- Subword: common words stay whole, rare words split into reusable pieces; no unknowns with byte-level fallback.
- Example: "unbelievably" -> "un", "believ", "ably".

**What the interviewer looks for:** The trade-off between vocabulary size and sequence length.
**Likely follow-up:** "What does byte-level BPE add?" Every possible byte is in the base vocabulary, so any string (emoji, any script) can be encoded.

</details>

**Q3. What is an embedding?** `Basic`

<details><summary>Answer</summary>

- A dense vector of numbers representing a token, sentence, image or item, learned so that similar things are close together.
- Token embeddings are rows of a lookup table inside the model; sentence embeddings come from embedding models that pool contextual vectors.
- Typical sizes: a few hundred to a few thousand dimensions (for example all-MiniLM-L6-v2 produces 384).
- Used for semantic search, clustering, deduplication, recommendations and as features.

**What the interviewer looks for:** Dense vs one-hot, and practical uses.
**Likely follow-up:** "Can you compare embeddings from two different models?" No; each model has its own vector space.

</details>

**Q4. What is cosine similarity and why is it used for embeddings?** `Basic`

<details><summary>Answer</summary>

- `cos(a, b) = a . b / (|a| |b|)`: measures direction, ignoring length.
- 1 means same direction, 0 unrelated, -1 opposite.
- Embedding meaning is mostly in direction; length can vary with text length or frequency.
- With unit-normalised vectors it equals the dot product, which is fast.
- Example: `[1, 2, 3]` and `[2, 4, 6]` have cosine 1.0.

**What the interviewer looks for:** Formula, normalisation trick, and why direction matters.
**Likely follow-up:** "Is a cosine of 0.8 always 'similar'?" No; thresholds are model-specific and must be calibrated.

</details>

**Q5. What is the difference between BERT and GPT?** `Basic`

<details><summary>Answer</summary>

- BERT: encoder-only, bidirectional attention, pretrained with masked language modelling. Good for classification, tagging, embeddings, reranking.
- GPT: decoder-only, causal attention, pretrained with next-token prediction. Good for generation, chat, code, agents.
- BERT cannot naturally generate long text; GPT sees only left context per position.
- Example: BERT-style model classifies tickets; GPT-style model drafts the reply.

**What the interviewer looks for:** Architecture, objective and use cases tied together.
**Likely follow-up:** "Which family are most embedding models?" Mostly encoder-based, though some recent embedding models are built from decoder LLMs.

</details>

**Q6. Why do transformers need positional encoding?** `Basic`

<details><summary>Answer</summary>

- Self-attention is permutation-invariant: shuffling input tokens shuffles outputs the same way, so order is lost.
- Positional information is injected so "dog bites man" differs from "man bites dog".
- Options: sinusoidal (fixed), learned absolute (BERT, GPT-2), relative schemes like RoPE and ALiBi.

**What the interviewer looks for:** The permutation-invariance argument.
**Likely follow-up:** "Why is RoPE popular?" It encodes relative distance directly in the query-key dot product and adapts better to context extension.

</details>

### Intermediate

**Q7. Explain self-attention step by step.** `Intermediate`

<details><summary>Answer</summary>

- Project each token vector into query, key and value: `Q = XW_Q`, `K = XW_K`, `V = XW_V`.
- Scores `Q K^T` measure how much each token should attend to each other token.
- Divide by `sqrt(d_k)`, apply masks if needed, softmax each row.
- Output = weights times `V`: each token becomes a weighted mix of value vectors.
- Example: with Q = K = `[[1,0],[0,1],[1,1]]`, the first token's weights are [0.401, 0.198, 0.401].

**What the interviewer looks for:** The formula `softmax(QK^T / sqrt(d_k)) V` and intuition for Q, K, V.
**Likely follow-up:** "What is the shape of the attention matrix?" `[n, n]` per head, which is the source of quadratic cost.

</details>

**Q8. Why divide by sqrt(d_k) in scaled dot-product attention?** `Intermediate`

<details><summary>Answer</summary>

- Dot products of random vectors with `d_k` dimensions have variance that grows with `d_k`.
- Large scores push softmax into saturation: one weight near 1, others near 0, with tiny gradients.
- Dividing by `sqrt(d_k)` keeps the variance around 1, so softmax stays in a useful range and training is stable.

**What the interviewer looks for:** The variance argument and the link to vanishing gradients.
**Likely follow-up:** "What would happen without scaling for d_k = 128?" Scores would typically be about 11x larger in magnitude, making attention extremely peaked early in training.

</details>

**Q9. What is multi-head attention and why use it?** `Intermediate`

<details><summary>Answer</summary>

- Run `h` attention heads in parallel, each with its own Q/K/V projections of size `d_model / h`.
- Concatenate outputs and apply an output projection.
- Different heads can capture different relationships (syntax, position, coreference).
- Compute is similar to one full-size head.
- Example: BERT-base has 12 heads of size 64 for `d_model = 768`.

**What the interviewer looks for:** Parallel subspaces and the cost argument.
**Likely follow-up:** "How do GQA and MQA change this?" They share key/value heads across query heads to shrink the KV cache.

</details>

**Q10. Describe a transformer block.** `Intermediate`

<details><summary>Answer</summary>

- Multi-head self-attention (tokens exchange information).
- Position-wise feed-forward network (two linear layers with GELU/SwiGLU; often `d_ff` about 4x `d_model`).
- Residual connection around each sub-layer; layer norm (pre-norm in most modern LLMs).
- Stack N blocks; decoders add a causal mask; encoder-decoders add cross-attention in the decoder.
- Feed-forward layers usually hold most of the parameters.

**What the interviewer looks for:** All four components and their roles.
**Likely follow-up:** "Pre-norm vs post-norm?" Pre-norm normalises before each sub-layer and trains more stably in deep stacks.

</details>

**Q11. How does BPE tokenization work?** `Intermediate`

<details><summary>Answer</summary>

- Start with characters or bytes as the base vocabulary.
- Repeatedly count adjacent pairs in the corpus and merge the most frequent pair into a new token.
- Stop at a target vocabulary size; save the merge rules.
- To tokenize, apply merges in learned order.
- Example: "l o w" -> "lo w" -> "low" after two merges on a corpus with many "low..." words.

**What the interviewer looks for:** The merge loop and why frequent strings become single tokens.
**Likely follow-up:** "How is WordPiece different?" It chooses merges that maximise training-data likelihood rather than raw frequency and marks continuations with `##`.

</details>

**Q12. What are contextual embeddings and how do they differ from word2vec?** `Intermediate`

<details><summary>Answer</summary>

- word2vec gives one static vector per word, learned from neighbouring words.
- Transformers produce a vector per token occurrence that depends on the whole sentence via attention.
- "bank" in "river bank" vs "bank account" gets different contextual vectors, but the same word2vec vector.
- Sentence embeddings pool contextual vectors (mean or `[CLS]`), often with contrastive fine-tuning for similarity.

**What the interviewer looks for:** Static vs context-dependent, with the polysemy example.
**Likely follow-up:** "Why fine-tune specifically for sentence similarity?" Raw pooled BERT vectors are not well tuned for cosine similarity; contrastive training (Sentence-BERT style) aligns the space for retrieval.

</details>

**Q13. What is causal masking and why is it needed?** `Intermediate`

<details><summary>Answer</summary>

- A mask that sets attention scores for future positions to minus infinity before softmax.
- Prevents a decoder from seeing tokens it is supposed to predict.
- Enables parallel training: one forward pass predicts every next token with only left context.
- At inference, generation is naturally left-to-right; the mask keeps training and inference consistent.

**What the interviewer looks for:** Both the "no cheating" reason and the training parallelism benefit.
**Likely follow-up:** "How is a padding mask different?" It hides pad tokens in batched inputs regardless of position.

</details>

**Q14. Why does multilingual text often cost more tokens, and what do you do about it?** `Intermediate`

<details><summary>Answer</summary>

- Tokenizer merges are learned from training data frequency; if English dominates, other languages split into more, smaller pieces.
- Same meaning can need several times more tokens in some languages and scripts.
- Impact: higher cost, higher latency, less effective context, potential fairness issues.
- Actions: measure per language with the real tokenizer, set language-aware budgets and chunk sizes, compare models whose tokenizers handle your languages efficiently.

**What the interviewer looks for:** Root cause and concrete mitigations.
**Likely follow-up:** "Would you translate to English first?" Sometimes, but it adds latency, cost and translation errors; evaluate end-to-end quality.

</details>

### Advanced

**Q15. Why is attention quadratic, and what techniques address long context?** `Advanced`

<details><summary>Answer</summary>

- Each of `n` tokens scores against all `n` tokens: `n^2` scores per head per layer. 8x longer input means 64x more scores.
- FlashAttention: exact attention computed in on-chip tiles with online softmax; memory linear in `n`, faster, but compute is still quadratic.
- Sliding-window and sparse attention: limit which tokens attend to which; `O(n * w)`.
- GQA/MQA: shrink KV cache so long contexts fit in memory during inference.
- RoPE scaling and continued training extend the usable context.
- Alternatives: retrieval instead of long context, state-space models and hybrids.

**What the interviewer looks for:** Distinguishing memory fixes (FlashAttention) from compute fixes (sparse/sliding) and inference memory fixes (GQA).
**Likely follow-up:** "Does FlashAttention change model outputs?" No, it computes the same exact attention (up to floating-point differences).

</details>

**Q16. Calculate the KV cache size for a model and explain how GQA helps.** `Advanced`

<details><summary>Answer</summary>

- Per token per layer: `2 (K and V) * num_kv_heads * head_dim * bytes_per_value`.
- Example: 32 layers, 32 KV heads, head dim 128, BF16: `2 * 32 * 128 * 2 * 32 = 524,288` bytes, about 0.5 MB per token. 32k tokens: about 16 GB per sequence.
- GQA with 8 KV heads cuts this by 4x to about 4 GB.
- Smaller cache means more concurrent sequences per GPU and longer contexts.
- Further levers: KV cache quantization, paged allocation (vLLM), prefix caching.

**What the interviewer looks for:** Correct formula and a worked number.
**Likely follow-up:** "Why not always use MQA?" Sharing a single K/V head can reduce quality; GQA is a quality/memory compromise.

</details>

**Q17. Explain Mixture of Experts and its production trade-offs.** `Advanced`

<details><summary>Answer</summary>

- Replace a dense feed-forward layer with many experts; a router picks top-k experts per token.
- Total parameters grow, but active parameters (and compute) per token stay small.
- Example: Mixtral 8x7B routes each token to 2 of 8 experts; about 47B total, about 13B active.
- Training needs load balancing so experts are used evenly.
- Serving: memory follows total parameters; expert parallelism and all-to-all communication add complexity; batching efficiency can drop with uneven routing.

**What the interviewer looks for:** Total vs active parameters, and memory vs compute implications.
**Likely follow-up:** "Is an MoE model cheaper to serve than a dense model of the same total size?" Compute per token is lower, but memory is similar; cost depends on whether you are compute or memory bound.

</details>

**Q18. Compare sinusoidal, learned and rotary positional encodings.** `Advanced`

<details><summary>Answer</summary>

- Sinusoidal: fixed sine/cosine functions added to embeddings; no parameters; in principle extends to any length but quality beyond training length is not guaranteed.
- Learned absolute: one trainable vector per position up to a max (BERT 512, GPT-2 1,024); simple but hard limit.
- RoPE: rotates Q and K by position-dependent angles so the dot product depends on relative distance; used widely in modern LLMs; supports context extension via frequency scaling plus fine-tuning.
- ALiBi: linear distance penalty on attention scores; good length extrapolation.

**What the interviewer looks for:** Absolute vs relative, and how each affects context length.
**Likely follow-up:** "Why does relative position matter?" Language relationships depend more on distance between words than on absolute index.

</details>

**Q19. When would you choose an encoder-only model over a decoder LLM in production?** `Advanced`

<details><summary>Answer</summary>

- Fixed-label classification, tagging, embeddings or reranking with labelled data.
- High volume and tight latency: encoders are small, run on CPU, and process input in one pass.
- Need for stable, calibrated outputs and easy evaluation.
- Example: 1 million tickets per day classified by a fine-tuned encoder in tens of milliseconds, versus an LLM call per ticket with much higher cost and latency.
- Use the decoder LLM for open-ended generation, reasoning, or when you have no labels (zero-shot), possibly to bootstrap labels for the encoder.

**What the interviewer looks for:** Cost, latency and data-shape reasoning, plus the hybrid pattern.
**Likely follow-up:** "How do you get labels quickly?" Use an LLM to label a sample, have humans verify a subset, then fine-tune the encoder.

</details>

**Q20. How does a vision transformer turn an image into tokens?** `Advanced`

<details><summary>Answer</summary>

- Split the image into fixed-size patches (for example 16x16 pixels); a 224x224 image gives 196 patches.
- Flatten each patch and linearly project it to the model dimension: a "patch embedding".
- Add positional embeddings and (often) a classification token.
- Process with a standard transformer encoder.
- In multimodal LLMs, an image encoder's outputs are projected into the LLM's embedding space and placed in the sequence with text tokens.

**What the interviewer looks for:** Patches as tokens and the link to multimodal models.
**Likely follow-up:** "Why does image resolution affect cost?" More pixels means more patches, so more tokens and quadratic attention cost.

</details>

### Scenario and system-design

**Q21. Your LLM bill doubled after a release, but traffic is flat. How do you investigate?** `Scenario`

<details><summary>Answer</summary>

- **Measure:** per-request input and output tokens by feature, endpoint, tenant and model, before vs after the release.
- **Common causes:** longer system prompt, more retrieved chunks or larger chunk size, full conversation history appended every turn, verbose tool definitions, retries on errors, higher `max_tokens` leading to longer outputs, switching to a more expensive model, new language mix with token inflation.
- **Fixes:** trim prompts, cap retrieved context by tokens, summarise history, prompt caching where supported, route easy requests to a smaller model, set output length limits.
- **Prevent:** token budgets enforced in code, cost dashboards with alerts, cost review in the release checklist.

**What the interviewer looks for:** Data-driven diagnosis using token telemetry, and both quick and structural fixes.
**Likely follow-up:** "How do you attribute cost per tenant?" Log tenant ID with token counts per request and aggregate.

</details>

**Q22. After switching to a new open-source LLM, answer quality dropped sharply even though benchmarks say it is better. What do you check?** `Scenario`

<details><summary>Answer</summary>

- **Chat template:** are prompts formatted with the new model's template (`apply_chat_template`), with the right role markers and special tokens?
- **Tokenizer:** loaded from the same model ID and revision as the weights? BOS/EOS duplicated or missing?
- **Generation settings:** temperature, top-p, stop sequences, max tokens tuned for the old model.
- **Context length:** new model may have a shorter max length; inputs truncated silently.
- **Prompt assumptions:** prompts tuned to the old model's quirks; rerun your eval set and adjust.
- **Fix and prevent:** golden tokenization tests, an eval set gating model changes, pinned versions.

**What the interviewer looks for:** Tokenizer and template awareness before blaming the model.
**Likely follow-up:** "How would you detect this automatically?" Run a fixed eval set in CI for every model or prompt change and compare scores.

</details>

**Q23. Semantic search returns irrelevant results after the team "upgraded the embedding model". What happened and how do you fix it?** `Scenario`

<details><summary>Answer</summary>

- **Likely cause:** queries are embedded with the new model while documents still have old-model vectors; the spaces are incompatible.
- **Other causes:** different normalisation or similarity metric, different max input length truncating documents, dimension mismatch handled by padding or slicing.
- **Fix:** re-embed the full corpus with the new model into a new index version; switch traffic atomically (blue-green index); keep the old index for rollback.
- **Validate:** retrieval eval set (recall@k, MRR) before and after.
- **Prevent:** store model name and version with every vector and index; block mixed versions at query time.

**What the interviewer looks for:** Understanding that embedding spaces are model-specific, and a migration plan that mirrors database migrations.
**Likely follow-up:** "How do you re-embed 50 million documents safely?" Batch job with checkpoints and rate limits, write to a new index, compare metrics, then switch.

</details>

**Q24. Users paste very long documents (200 pages) into your assistant and expect accurate answers. How do you design for this?** `Scenario`

<details><summary>Answer</summary>

- **Measure size:** count tokens; 200 pages may be far above or near the context window, and very expensive per request.
- **Option 1, long context:** if it fits, send it, but test accuracy for facts at different positions; cost and time to first token are high; consider prompt caching for repeated questions on the same document.
- **Option 2, retrieval:** chunk by tokens, embed, retrieve and rerank the relevant chunks per question; cheaper and often more accurate.
- **Option 3, map-reduce summarisation:** summarise sections, then answer from summaries for global questions ("what are the main risks?").
- **Hybrid:** route question types: specific facts via retrieval, global questions via summaries.
- **Guardrails:** token budget checks, clear errors when limits are exceeded, citations to source pages.

**What the interviewer looks for:** Knowing that long context is possible but not automatically best, and evaluating trade-offs.
**Likely follow-up:** "What is 'lost in the middle'?" Models tend to use information at the start and end of long inputs better than in the middle.

</details>

**Q25. Design a ticket triage service for 1 million tickets per day in 10 languages with a small budget.** `Scenario`

<details><summary>Answer</summary>

- **Classification:** fine-tuned multilingual encoder model for category and priority; runs on CPU or a small GPU; tens of milliseconds per ticket.
- **Labels:** bootstrap with an LLM labelling a sample per language, human-verify a subset, then fine-tune the encoder; retrain monthly.
- **Similar-ticket search:** multilingual embedding model plus a vector index for duplicate detection and suggested answers.
- **LLM only where needed:** draft replies for complex or low-confidence tickets; token budgets per language.
- **Evaluation:** per-language accuracy and macro-F1; drift monitoring on category distribution.
- **Cost:** most tickets never hit the LLM; estimate LLM cost from the share of escalated tickets times tokens per request times current prices.
- **Operations:** version tokenizer, model and index together; regression tests per language.

**What the interviewer looks for:** Right model for each sub-task, multilingual awareness and cost control.
**Likely follow-up:** "How do you handle a new language?" Measure tokenizer efficiency and encoder accuracy on a labelled sample first; fall back to the LLM path until accuracy is acceptable.

</details>

**Q26. Your RAG system's chunks are defined as 2,000 characters. Some chunks get truncated by the embedding model and some answers miss key facts. What do you change?** `Scenario`

<details><summary>Answer</summary>

- **Root cause:** character-based chunks map to variable token counts; code, tables and non-English text exceed the embedding model's max tokens and get silently truncated, so their tail is never indexed.
- **Fix:** define chunk size and overlap in tokens using the embedding model's tokenizer, below its max length (for example 300-500 tokens with 10-15% overlap, tuned by eval).
- **Respect structure:** split on headings, paragraphs and code blocks instead of fixed offsets.
- **Verify:** log truncation count during indexing (should be zero); measure retrieval recall@k on an eval set before and after.
- **Budget:** check that top-k chunks still fit the LLM's prompt token budget.

**What the interviewer looks for:** Linking tokenization limits to retrieval quality, and validating with metrics.
**Likely follow-up:** "Why add overlap?" So facts that span a boundary appear whole in at least one chunk.

</details>

## Cheat sheet

- Text -> tokenizer -> token IDs -> embeddings + positions -> transformer blocks -> contextual vectors.
- Subword tokenization (BPE, WordPiece, Unigram/SentencePiece) balances vocabulary size and sequence length.
- English rule of thumb: 1 token is about 4 characters; 100 tokens is about 75 words. Always count with the real tokenizer.
- Tokens drive cost, latency, rate limits and context limits. Output tokens are slower and usually pricier.
- Non-English languages and code often use more tokens per character (token inflation).
- One-hot is sparse and meaningless; embeddings are dense and learned. Embedding table = `vocab * d_model` parameters.
- word2vec: static vectors (king - man + woman is about queen). Transformers: contextual vectors.
- Cosine similarity = `a . b / (|a||b|)`; equals dot product on normalised vectors. Thresholds are model-specific.
- Attention = `softmax(QK^T / sqrt(d_k)) V`. Scaling keeps softmax from saturating.
- Multi-head: `h` heads of size `d_model / h`, concatenated and projected.
- Positions: sinusoidal, learned absolute, RoPE (relative, common in modern LLMs), ALiBi.
- Block = attention + feed-forward, each with residual + layer norm. Feed-forward holds most parameters.
- Encoder-only (BERT): understand, classify, embed, rerank. Decoder-only (GPT): generate. Encoder-decoder (T5): transform input to output.
- MLM = fill in the blank (bidirectional); next-token prediction = autocomplete (causal).
- Attention cost is `O(n^2)`; FlashAttention fixes memory and speed (exact), sliding window cuts compute, GQA/MQA shrink the KV cache.
- KV cache per token = `2 * layers * kv_heads * head_dim * bytes`.
- MoE: router picks top-k experts; total parameters in memory, active parameters in compute.
- ViT: 16x16 patches as tokens; 224x224 image = 196 patches.
- Always pin tokenizer + model together; use the correct chat template; version embedding indexes.

## Further reading

- "Attention Is All You Need", Vaswani et al., 2017: https://arxiv.org/abs/1706.03762
- "BERT: Pre-training of Deep Bidirectional Transformers for Language Understanding", Devlin et al., 2018.
- "Efficient Estimation of Word Representations in Vector Space" (word2vec), Mikolov et al., 2013.
- "FlashAttention: Fast and Memory-Efficient Exact Attention with IO-Awareness", Dao et al., 2022.
- "The Illustrated Transformer" by Jay Alammar: https://jalammar.github.io/illustrated-transformer/
- Hugging Face LLM/NLP Course: https://huggingface.co/learn

Next: [Module 04: Large language models](04-large-language-models.md)
