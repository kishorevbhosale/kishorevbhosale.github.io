# Module 06: Embeddings and vector databases

> **Why this matters for you:** Every RAG system, semantic search box, recommendation feature and agent memory sits on embeddings and a vector index. Choosing the model, the index and the store is a classic tech-lead decision with real cost, latency and migration consequences, exactly like choosing a database and its indexes.
> **Time:** 5-7 hours | **Prerequisites:** [Module 03: NLP, embeddings and transformers](03-nlp-embeddings-and-transformers.md), [Module 04: Large language models](04-large-language-models.md)

## Learning goals

- After this module you can explain what an embedding is, what a dimension means and why "close vectors = similar meaning".
- After this module you can pick a distance metric (cosine, dot product, Euclidean) and explain why normalization makes them equivalent.
- After this module you can choose an embedding model using MTEB, cost, dimensions, language and latency, and explain Matryoshka and asymmetric (query vs document) embeddings.
- After this module you can compare dense, sparse (BM25, SPLADE) and late-interaction (ColBERT) retrieval.
- After this module you can explain exact kNN vs ANN and the knobs of HNSW, IVF, quantization and DiskANN, and reason about recall vs latency.
- After this module you can choose a vector store (pgvector, Pinecone, Qdrant, Weaviate, Milvus, Elasticsearch/OpenSearch, Redis, MongoDB Atlas, Chroma) and defend the choice.
- After this module you can design filtering, multi-tenancy, hybrid search with RRF, re-embedding/versioning and storage sizing.
- After this module you can build a production embedding pipeline (CDC/Kafka -> chunk -> batch embed -> upsert) and run pgvector with an HNSW index.

## The big picture

```mermaid
flowchart LR
    S["Sources (DB, docs, tickets)"] --> C["CDC / Kafka"]
    C --> K["Chunk + clean"]
    K --> E["Embedding model (batch)"]
    E --> V["Vector store + ANN index (HNSW/IVF)"]
    K --> B["Keyword index (BM25)"]
    Q["User query"] --> QE["Embed query"]
    QE --> V
    Q --> B
    V --> F["Fusion (RRF) + metadata filter"]
    B --> F
    F --> R["Top-k results to app / RAG / LLM"]
```

- **Embedding model:** turns text (or images, code) into a fixed-length list of numbers, a vector. Similar meaning gives nearby vectors.
- **Vector store:** a database that stores vectors plus metadata (tenant, doc id, date, ACL) and answers "give me the k nearest vectors to this one".
- **ANN index:** the data structure (HNSW graph, IVF clusters, quantized codes) that makes nearest-neighbour search fast on millions of vectors. Think B-tree, but for "closeness" instead of "equality/range".
- **Keyword index:** BM25 full-text search still matters for exact terms (error codes, SKUs, names). Most production systems run both and fuse results (hybrid search).
- **Pipeline:** documents change, so you need an ingestion pipeline like any other derived data store: CDC, chunking, batch embedding, idempotent upserts, deletes and re-embedding when the model changes.
- **Query path:** embed the query with the same model, search with filters, fuse, then return top-k to the app or to the RAG step in [Module 07](07-rag-retrieval-augmented-generation.md).

## 1. Embeddings: the core idea

### 1.1 What an embedding is

**In one line:** An embedding is a fixed-length vector of floats produced by a model, where the position of the vector encodes meaning, so texts with similar meaning land close together.

**Analogy:** A hash function maps input to a fixed-size value, but similar inputs get totally different hashes. An embedding is the opposite: a "meaning-preserving hash" where similar inputs get similar outputs. Or think of GPS coordinates for meaning: "refund policy" and "how do I get my money back" have nearby coordinates even with zero shared words.

**How it works:**
1. Text is tokenized (see [Module 03](03-nlp-embeddings-and-transformers.md)).
2. A transformer encoder produces one vector per token.
3. The vectors are pooled into one vector (mean pooling, or the [CLS] token, or the last token for decoder-based embedders).
4. Often the vector is L2-normalized to length 1.
5. The model was trained with contrastive learning: pull (query, relevant passage) pairs together, push unrelated pairs apart. That training is what makes "distance = dissimilarity".

**Example:**

```text
"How do I reset my password?"      -> [0.021, -0.113, 0.087, ..., 0.004]  (768 numbers)
"Steps to change a forgotten pwd"  -> [0.019, -0.101, 0.092, ..., 0.010]  cosine = 0.86
"Quarterly revenue grew 12%"       -> [-0.071, 0.044, -0.015, ..., 0.120] cosine = 0.12
```

The numbers are illustrative; the pattern (high similarity for paraphrases, low for unrelated text) is what matters.

**In production:**
- Embeddings are derived data. Treat them like a search index or a materialized view: rebuildable from source, versioned, never the source of truth.
- The query and the documents must be embedded with the **same model and version**. Mixing models gives garbage similarity without any error.
- Monitor embedding latency, batch throughput, error rate and the provider's rate limits.

### 1.2 Dimensions

**In one line:** The dimension is the length of the vector (for example 384, 768, 1024, 1536, 3072); more dimensions can hold more nuance but cost more storage, memory and compute.

**Analogy:** Like the number of columns in a feature table. More columns can describe an entity better, but every row gets bigger and every scan gets slower.

**How it works:**
1. The model architecture fixes the output size (for example `bge-small-en-v1.5` gives 384, `bge-large-en-v1.5` gives 1024, OpenAI `text-embedding-3-small` gives 1536 by default and `text-embedding-3-large` gives 3072 by default).
2. Individual dimensions are not human-interpretable ("dimension 17 = sports" is not a thing). Meaning is spread across all of them.
3. Storage per vector = dimensions x bytes per number. float32 = 4 bytes, float16 = 2 bytes, int8 = 1 byte, binary = 1 bit.

**Example:** 1M vectors:

| Dimensions | float32 size | int8 size | binary size |
|---|---|---|---|
| 384 | 1.5 GB | 0.38 GB | 48 MB |
| 1024 | 4.1 GB | 1.0 GB | 128 MB |
| 3072 | 12.3 GB | 3.1 GB | 384 MB |

**In production:**
- HNSW indexes want vectors in RAM for good latency, so dimensions directly drive your instance size and bill.
- Bigger is not always better: a good 768-dim model often beats a mediocre 3072-dim one on your data. Measure on your own eval set.
- Some stores cap indexable dimensions. For example pgvector's HNSW and IVFFlat indexes support up to 2,000 dimensions for the `vector` type (more with `halfvec`), so a 3072-dim model needs truncation or `halfvec`. Check current docs for limits.

### 1.3 Semantic similarity

**In one line:** Semantic similarity is "how close in meaning" two texts are, measured as a distance or similarity score between their embeddings.

**Analogy:** Keyword search is `WHERE body LIKE '%refund%'`. Semantic search is "find rows that mean the same thing as this sentence, whatever words they use".

**How it works:**
1. Embed every document chunk once at ingest time.
2. Embed the query at request time.
3. Compute similarity between the query vector and document vectors.
4. Return the top-k most similar.

**Example:** Query "my card was charged twice" matches a help article titled "Duplicate transactions" even though they share no keyword. BM25 would miss it; embeddings catch it.

**In production:**
- Similarity scores are **relative**, not absolute probabilities. A cosine of 0.78 may be "very relevant" for one model and "meh" for another. Do not hard-code thresholds without calibrating per model.
- Semantic search is weak at exact identifiers ("ERR-4031", "SKU 88-1192-B", a person's name). That is why hybrid search exists (section 6).
- Embeddings capture topical similarity, not truth. "The refund window is 30 days" and "The refund window is 90 days" are extremely close vectors.

## 2. Distance metrics and normalization

### 2.1 Cosine similarity

**In one line:** Cosine similarity measures the angle between two vectors, ignoring their length; 1 = same direction, 0 = unrelated (orthogonal), -1 = opposite.

**Analogy:** Two people walking in the same direction at different speeds are "similar" by cosine; their speed (vector length) is ignored.

**How it works:**
1. `cos(a, b) = (a . b) / (|a| * |b|)`.
2. `a . b` is the dot product: sum of `a_i * b_i`.
3. `|a|` is the length: `sqrt(sum(a_i^2))`.
4. Cosine distance = `1 - cosine similarity` (what pgvector's `<=>` operator returns).

**Example:** `a = [1, 2, 2]`, `b = [2, 4, 4]`. Dot = 2 + 8 + 8 = 18. `|a| = 3`, `|b| = 6`. Cosine = 18 / 18 = 1.0. Same direction, different length.

**In production:**
- Cosine is the default for most text embedding models. Use whatever metric the model card recommends.
- The metric you index with must match the metric you query with (in pgvector, an index built with `vector_cosine_ops` is only used by `<=>` queries).

### 2.2 Dot product (inner product)

**In one line:** The dot product multiplies matching components and sums them; it grows with both angle alignment and vector length.

**Analogy:** Cosine asks "same direction?"; dot product asks "same direction and how strong?".

**How it works:**
1. `a . b = sum(a_i * b_i)`.
2. If both vectors are unit length, dot product equals cosine similarity.
3. Some models (often in recommendation systems) intentionally encode "importance" or "popularity" in the vector length, so dot product is the right metric there.

**Example:** `a = [0.6, 0.8]`, `b = [0.8, 0.6]`, both length 1. Dot = 0.48 + 0.48 = 0.96 = cosine.

**In production:**
- On normalized vectors, dot product is the cheapest metric (no division, no square root), so many engines recommend normalizing and using dot product.
- pgvector's `<#>` returns the **negative** inner product (so that "smaller is better" works with ascending index order). A classic bug is forgetting the minus sign when showing scores.

### 2.3 Euclidean (L2) distance

**In one line:** Euclidean distance is the straight-line distance between two points; smaller means more similar.

**Analogy:** Distance between two warehouses on a map.

**How it works:**
1. `L2(a, b) = sqrt(sum((a_i - b_i)^2))`.
2. For unit vectors: `L2^2 = 2 - 2 * cos(a, b)`. So ranking by L2 equals ranking by cosine when vectors are normalized.

**Example:** `a = [0.6, 0.8]`, `b = [0.8, 0.6]`. Differences = [-0.2, 0.2]. L2 = sqrt(0.08) = 0.283. Check: `2 - 2 * 0.96 = 0.08`. Same thing.

**In production:**
- L2 is common in FAISS and image embeddings.
- If your model outputs normalized vectors, cosine, dot and L2 give the **same ranking**. Pick the one your engine is fastest at.

### 2.4 Normalization

**In one line:** L2 normalization rescales a vector to length 1 so that only direction matters.

**Analogy:** Like normalizing currency to USD before comparing prices.

**How it works:**
1. Compute `|v| = sqrt(sum(v_i^2))`.
2. Divide each component by `|v|`.
3. Now `cos = dot`, and L2 ranking matches too.

**Example:**

```python
import numpy as np
v = np.array([3.0, 4.0])
v_norm = v / np.linalg.norm(v)   # [0.6, 0.8], length 1.0
```

**In production:**
- OpenAI's embedding models return normalized vectors per their docs; many sentence-transformers models need `normalize_embeddings=True`. Verify for your model; do not assume.
- After truncating Matryoshka embeddings (section 3.3) you must **re-normalize**.
- Normalize at write time and at query time, in one shared library, so both paths stay identical.

## 3. Embedding models

### 3.1 The model landscape

**In one line:** You can call a hosted embedding API (OpenAI, Cohere, Google, Voyage, others) or self-host an open model (BGE, E5, GTE, nomic, and many more) from Hugging Face.

**Analogy:** Managed database (RDS) vs running Postgres on your own Kubernetes cluster. Same job, different control, cost and ops burden.

**How it works (well-known families, check current docs for latest versions):**
1. **OpenAI `text-embedding-3-small` / `text-embedding-3-large`:** default 1536 and 3072 dimensions; support a `dimensions` parameter to return shorter vectors. Older `text-embedding-ada-002` is 1536 dims.
2. **Cohere Embed (v3 and later):** separate `input_type` values such as `search_document` and `search_query`; English and multilingual variants; supports compressed output types (int8, binary) in recent versions.
3. **BGE (BAAI):** `bge-small/base/large-en-v1.5` (384/768/1024 dims). `bge-m3` is multilingual, supports long inputs (up to 8192 tokens) and can output dense, sparse and multi-vector representations.
4. **E5 (Microsoft, `intfloat/e5-*`, `multilingual-e5-*`):** expects prefixes `query: ` and `passage: `.
5. **GTE (Alibaba):** general text embeddings in several sizes.
6. **nomic-embed-text:** open weights, long context (8192 tokens), Matryoshka support in v1.5, uses task prefixes like `search_query: ` and `search_document: `.
7. **sentence-transformers classics** like `all-MiniLM-L6-v2` (384 dims): tiny and fast, fine for prototypes, usually weaker than newer models.

**Example decision:**

| Need | Reasonable starting point |
|---|---|
| Prototype, no infra | Hosted API small model |
| Data cannot leave VPC | Self-host BGE / E5 / GTE / nomic on a GPU or even CPU |
| 20+ languages | Multilingual model (multilingual-e5, bge-m3, Cohere multilingual) |
| Very high volume, cost sensitive | Small open model, quantized vectors |

**In production:**
- Self-hosting a small embedder (100M-300M parameters) is cheap; a single GPU can embed thousands of short chunks per second, and CPU works for low volume. Benchmark on your hardware.
- Hosted APIs have rate limits (requests and tokens per minute). Your backfill job must respect them with batching, backoff and a queue.
- Pin the exact model version. A silent provider model update would break comparability with stored vectors.

### 3.2 MTEB and how to choose

**In one line:** MTEB (Massive Text Embedding Benchmark) is a public benchmark and Hugging Face leaderboard that scores embedding models across many tasks (retrieval, classification, clustering, reranking, STS) and languages.

**Analogy:** Like TPC benchmarks for databases: a useful shortlist, but you still load-test with your own workload.

**How it works:**
1. Open the MTEB leaderboard and filter by task (use the **Retrieval** column for RAG) and language.
2. Shortlist 3-5 models by retrieval score, size, dimensions, max tokens and license.
3. Build a small eval set from your domain: 50-200 real queries with known relevant docs.
4. Measure recall@10 / nDCG@10 for each candidate on your corpus (metrics in [Module 07](07-rag-retrieval-augmented-generation.md) and [Module 13](13-evaluation-and-observability.md)).
5. Pick on quality per dollar per millisecond, not leaderboard rank alone.

**Example:** Team shortlists three models. On their legal corpus: Model A recall@10 = 0.81 (3072 dims, API), Model B = 0.79 (1024 dims, self-hosted), Model C = 0.70 (384 dims). They choose B: 2-point loss, one-third the storage, data stays in VPC.

**In production:**
- Leaderboard scores can be inflated by models trained on data similar to the benchmark. Your own eval set is the only truth.
- Check max input tokens: chunks longer than the limit are silently truncated by many libraries.
- Check the license for commercial use of open models.

### 3.3 Dimension vs cost/quality and Matryoshka embeddings

**In one line:** Matryoshka Representation Learning trains a model so the first N dimensions of its vector are themselves a good embedding, letting you truncate 3072 -> 1024 -> 256 with gradual quality loss.

**Analogy:** Like a progressive JPEG: the first bytes give a blurry but usable image; more bytes add detail.

**How it works:**
1. During training the loss is computed on several prefixes (for example 64, 128, 256, 512, full) at once.
2. The model learns to pack the most important information into the early dimensions.
3. At use time you keep the first N values and re-normalize.
4. OpenAI's `dimensions` parameter on text-embedding-3 models and nomic-embed v1.5 use this idea.

**Example:**

```python
full = embed("refund policy")          # 1024 dims, normalized
short = full[:256]
short = short / np.linalg.norm(short)  # re-normalize after truncation
# storage per vector: 4096 bytes -> 1024 bytes (4x smaller)
```

**In production:**
- A powerful pattern is **two-stage search**: ANN over short (or binary) vectors to get top-200 candidates fast, then rescore those with full vectors.
- Only truncate models trained for it. Truncating a normal model's vector degrades quality much more.
- Measure the recall drop on your eval set at each size before committing.

### 3.4 Multilingual embeddings

**In one line:** Multilingual models map text in different languages into one shared space, so a Hindi query can retrieve an English document.

**Analogy:** A universal adapter: plugs from any country fit the same socket.

**How it works:**
1. Trained on parallel and multilingual data so translations land near each other.
2. One index serves all languages.

**Example:** Query "रिफंड नीति क्या है" retrieves the English "Refund policy" page with a multilingual model; an English-only model would likely miss it.

**In production:**
- Quality varies a lot by language. Low-resource languages may be much weaker. Evaluate per language.
- Alternative: translate queries to a pivot language first. Adds latency and cost, sometimes wins.
- BM25 needs per-language analyzers (stemming, tokenization for CJK); remember this when doing hybrid search.

### 3.5 Asymmetric query/document embeddings

**In one line:** Queries are short questions and documents are long answers, so many models embed them differently (via prefixes or an `input_type` flag) to improve retrieval.

**Analogy:** A search index tokenizes queries and documents with possibly different analyzers; same idea.

**How it works:**
1. E5: prefix `query: ` for queries and `passage: ` for documents.
2. BGE v1.5: recommends an instruction prefix for short queries in retrieval (check the model card), none for passages.
3. Cohere: `input_type="search_query"` vs `"search_document"`.
4. nomic: `search_query: ` vs `search_document: `.

**Example:**

```python
q_vec = model.encode("query: how long is the refund window?")
d_vec = model.encode("passage: Customers may request a refund within 30 days ...")
```

**In production:**
- Forgetting the prefix is one of the most common silent quality bugs: no error, recall just drops several points.
- Put the prefix logic in one shared `EmbeddingService` used by both ingestion and query paths.
- For symmetric tasks (duplicate detection, clustering) use the same type for both sides.

## 4. Dense, sparse and late interaction retrieval

### 4.1 Dense retrieval

**In one line:** Dense retrieval represents each text as one dense vector (every dimension non-zero) and finds nearest neighbours.

**Analogy:** Summarizing a whole document into one fingerprint.

**How it works:** bi-encoder: query and document are encoded **independently**, so document vectors are pre-computed and only the query is embedded at request time.

**Example:** 5M chunks embedded offline. At query time: embed query (~10-50 ms via API or local), ANN search (a few ms), done.

**In production:** strong at paraphrase and concepts; weak at rare exact tokens, numbers, new jargon the model never saw.

### 4.2 Sparse retrieval: BM25 and SPLADE

**In one line:** Sparse retrieval represents text as a very long vector over the vocabulary where most entries are zero; BM25 is the classic statistical version, SPLADE is a learned version.

**Analogy:** BM25 is Elasticsearch's default ranking: an inverted index from term -> list of docs.

**How it works:**
1. **BM25** scores a doc by term frequency (with saturation, parameter `k1`, typically about 1.2-2.0), inverse document frequency (rare words count more), and length normalization (parameter `b`, typically 0.75).
2. **SPLADE** uses a transformer to predict weights for vocabulary terms, including terms **not in the text** (expansion). "car" may also activate "vehicle", "automobile". Stored in an inverted index, so it keeps sparse-index speed but gains some semantics.

**Example:** Query "ERR-4031 timeout". BM25 finds the runbook containing exactly "ERR-4031". A dense model may return generic "timeout troubleshooting" pages instead.

**In production:**
- BM25 needs no GPU, no training, and is explainable. Never drop it without measuring.
- SPLADE needs model inference at index and query time; supported natively in some engines (for example Elasticsearch ELSER is a similar learned sparse approach, Qdrant and Pinecone support sparse vectors). Check current docs.

### 4.3 Late interaction: ColBERT

**In one line:** ColBERT keeps one vector **per token** and scores a document by matching each query token to its best document token (MaxSim), then summing.

**Analogy:** Instead of comparing two documents' single fingerprints, you compare every word of the query with the best matching word in the document. More precise, more storage.

**How it works:**
1. Encode documents into token-level vectors offline (for example 128 dims per token).
2. Encode the query into token vectors.
3. For each query token, take the max similarity over all doc tokens. Sum those maxima = score.
4. ColBERTv2 / PLAID compress token vectors to make storage practical.

**Example:** A 200-token chunk stores 200 vectors instead of 1. 10M chunks x 200 tokens = 2B vectors before compression. That is why compression matters.

**In production:**
- Quality often sits between a bi-encoder and a cross-encoder reranker, with much lower latency than a cross-encoder.
- Higher storage and ops complexity. Common use: as a reranker over top-100 candidates, or via libraries like RAGatouille, or engines with multi-vector support (Vespa, Qdrant multivector). Check current docs.

| Approach | Index size | Query speed | Exact terms | Paraphrase |
|---|---|---|---|---|
| BM25 | Small | Very fast | Excellent | Weak |
| SPLADE | Small-medium | Fast | Good | Good |
| Dense bi-encoder | Medium | Fast with ANN | Weak | Excellent |
| ColBERT | Large | Medium | Good | Excellent |

## 5. Nearest neighbour search: exact vs approximate

### 5.1 Exact kNN (brute force)

**In one line:** Exact kNN compares the query with every vector and returns the true top-k.

**Analogy:** A full table scan with `ORDER BY distance LIMIT k`.

**How it works:** N distance computations of D multiplications each. Cost O(N x D).

**Example:** 1M x 768 dims = 768M multiply-adds per query. With SIMD on a modern CPU that is tens of milliseconds; 100M vectors is seconds. Fine for small corpora, not for large ones at high QPS.

**In production:**
- Up to roughly 100k vectors, or after a selective filter leaves only a few thousand rows, brute force is fast, simple and 100% recall. Do not add an ANN index you do not need.
- Exact search is also your **ground truth** for measuring ANN recall.

### 5.2 Approximate nearest neighbour (ANN)

**In one line:** ANN indexes trade a little accuracy (recall) for massive speed by only examining a small, promising part of the data.

**Analogy:** Instead of scanning every row, you use an index that jumps to the right neighbourhood. Unlike a B-tree it can sometimes miss the true answer.

**How it works:** organize vectors into a structure (graph, clusters, compressed codes) and search only part of it. Measure **recall@k** = fraction of the true top-k (from exact search) the ANN returned.

**Example:** HNSW on 10M vectors: maybe 2-10 ms per query at 95-99% recall@10 with tuned parameters, versus seconds for brute force. Numbers depend heavily on hardware, dims and parameters; benchmark yourself (see ann-benchmarks).

**In production:**
- Recall of the ANN index is invisible to users but caps your RAG quality. If the right chunk is never retrieved, the LLM cannot use it.
- Track a periodic "ANN recall vs exact" job on a sample of queries.

### 5.3 HNSW (Hierarchical Navigable Small World)

**In one line:** HNSW builds a multi-layer graph where each vector links to its near neighbours; search greedily walks the graph from a coarse top layer down to a dense bottom layer.

**Analogy:** A skip list plus a social network. The top layers are like highways connecting distant cities; the bottom layer is local streets. You take the highway near the destination, then local roads.

**How it works:**
1. Each new vector is assigned a random max layer (most only live in layer 0, few reach higher layers, like a skip list).
2. On insert, it finds its nearest neighbours in each layer and connects to up to **M** of them.
3. **efConstruction** = size of the candidate list during insert. Higher = better graph, slower build.
4. On search, start at the entry point in the top layer, greedily move to the closest neighbour, go down a layer, repeat.
5. At layer 0, keep a candidate list of size **efSearch** (must be >= k). Higher = higher recall, slower query.

**Example (pgvector names):**

```sql
CREATE INDEX ON chunks USING hnsw (embedding vector_cosine_ops)
  WITH (m = 16, ef_construction = 64);   -- pgvector defaults
SET hnsw.ef_search = 100;                -- default 40; raise for recall
```

Typical tuning:

| Knob | Typical values | Effect of increasing |
|---|---|---|
| M | 8-64 (16 common) | Better recall, more memory, slower build |
| efConstruction | 64-512 | Better graph quality, slower build |
| efSearch | 40-400 | Better recall, higher latency |

**In production:**
- HNSW is the default in most vector databases (pgvector, Qdrant, Weaviate, Elasticsearch/OpenSearch via Lucene, Redis, Milvus option).
- Memory hungry: vectors plus graph links live in RAM for good performance.
- Inserts are incremental (good for streaming). Deletes are often soft (tombstones) and can degrade the graph; some engines need periodic compaction / rebuild.
- Building HNSW on tens of millions of vectors takes time and memory; in pgvector raise `maintenance_work_mem` and use parallel build workers.
- Tune `efSearch` at query time to trade latency vs recall without a rebuild.

### 5.4 IVF (Inverted File index)

**In one line:** IVF clusters vectors with k-means into `nlist` buckets; a query only searches the `nprobe` closest buckets.

**Analogy:** Partitioned table. Instead of scanning all partitions, you scan only the few partitions most likely to contain the answer.

**How it works:**
1. Train k-means on a sample to get `nlist` centroids.
2. Assign each vector to its nearest centroid (its "list").
3. At query time, find the `nprobe` nearest centroids and brute-force only vectors in those lists.

**Example:** 1M vectors, `nlist = 1000` (about 1,000 per list). `nprobe = 10` scans about 10k vectors (1% of data). A common starting rule of thumb (from pgvector docs): `lists = rows / 1000` up to 1M rows, `sqrt(rows)` above that; `probes = sqrt(lists)`.

```sql
CREATE INDEX ON chunks USING ivfflat (embedding vector_cosine_ops) WITH (lists = 1000);
SET ivfflat.probes = 32;   -- default 1, usually too low
```

**In production:**
- Build is faster and memory lower than HNSW, but recall at the same latency is usually lower.
- Must be built **after** loading representative data (k-means needs it). If data distribution shifts a lot, rebuild.
- Classic `ivfflat.probes = 1` default is a famous "why is recall terrible" bug.

### 5.5 Quantization: scalar, binary, PQ

**In one line:** Quantization compresses vectors (fewer bits per number or per chunk of numbers) to cut memory 4x-64x, at some recall cost, usually recovered by rescoring.

**Analogy:** Storing a thumbnail of each image in RAM for fast browsing, and fetching the full image only for the final shortlist.

**How it works:**
1. **Scalar (int8):** map each float32 to an 8-bit integer using a min/max range. 4x smaller, small recall loss.
2. **Binary:** keep only the sign of each dimension (1 bit). 32x smaller; distance becomes Hamming distance (very fast). Larger recall loss; works best with high-dim models and rescoring.
3. **Product Quantization (PQ):** split the vector into `m` sub-vectors, run k-means on each sub-space (typically 256 centroids = 8 bits), store only centroid IDs.
4. **Rescoring:** search with compressed vectors for top-(k x 4..10), then re-rank those candidates with full-precision vectors from disk.

**Example:** 1024-dim float32 = 4096 bytes. int8 = 1024 bytes. Binary = 128 bytes. PQ with m = 64 sub-vectors x 8 bits = 64 bytes (64x). 100M vectors: 410 GB float32 -> 12.8 GB binary -> 6.4 GB PQ.

**In production:**
- Qdrant, Milvus, Weaviate, Elasticsearch, OpenSearch, FAISS and others support some of these. pgvector supports `halfvec` (float16) and `bit` types plus binary quantization via expression indexes. Check current docs.
- Always measure recall with and without quantization on your eval set.
- Quantization plus Matryoshka plus rescoring is the standard recipe for billion-scale on reasonable hardware.

### 5.6 DiskANN

**In one line:** DiskANN (from Microsoft Research) is a graph index (Vamana) designed to live on SSD, keeping only compressed vectors in RAM, so you can search billions of vectors on one machine.

**Analogy:** Like a database buffer pool: hot compact data in memory, full pages on SSD, read only what you need.

**How it works:**
1. Build a Vamana graph with good long-range edges so searches need few hops.
2. Keep PQ-compressed vectors in RAM to navigate.
3. Read full-precision vectors and neighbour lists from SSD only for a few candidates, then rescore.

**Example:** A billion-scale index where full float32 vectors would need terabytes of RAM can run on a single node with NVMe SSD at low-millisecond-to-tens-of-ms latency (exact numbers depend on setup; see the DiskANN paper).

**In production:**
- Variants appear in several products (for example Milvus DISKANN index, pgvectorscale's StreamingDiskANN for Postgres, Azure services). Check current docs.
- Needs fast NVMe SSDs; network disks hurt badly.

### 5.7 Recall vs latency vs memory trade-off

**In one line:** Every ANN knob moves you on a triangle of recall, latency and memory/cost; you cannot max all three.

**Analogy:** CAP-theorem-style trade-off for search: choose your two priorities.

**How it works:**
1. Fix a target, for example recall@10 >= 0.95 and p95 < 50 ms.
2. Benchmark parameter sweeps (efSearch, nprobe, quantization) with real queries.
3. Pick the cheapest config that meets the target.

**Example:** HNSW sweep on 5M vectors: efSearch 40 -> recall 0.91, 3 ms; efSearch 100 -> 0.96, 6 ms; efSearch 400 -> 0.99, 18 ms. With a reranker downstream you might choose 100.

**In production:**
- End-to-end RAG latency is dominated by the LLM (hundreds of ms to seconds), so spending a few extra ms in the vector search for better recall is usually worth it.
- Filters, concurrency and cold caches change the numbers. Load-test like any service.

| Index | Memory | Build | Recall at low latency | Updates |
|---|---|---|---|---|
| Flat (exact) | Vectors only | None | 100% (slow at scale) | Trivial |
| HNSW | High | Slow | Excellent | Incremental |
| IVF-Flat | Medium | Fast (needs training) | Good | Append, drift needs rebuild |
| IVF-PQ | Low | Medium | Fair (rescore helps) | Same as IVF |
| DiskANN | Low RAM, SSD | Slow | Very good | Varies by implementation |

## 6. Vector databases and how to choose

### 6.1 What a vector database actually does

**In one line:** A vector database stores vectors with IDs and metadata, maintains ANN indexes, and answers filtered top-k similarity queries, plus normal database duties (CRUD, durability, replication, backups, auth).

**Analogy:** Elasticsearch for vectors. In fact Elasticsearch and OpenSearch now are vector databases too.

**How it works:**
1. Collection/table/index with a vector field of fixed dimension and a metric.
2. Metadata (payload) fields for filtering: `tenant_id`, `doc_id`, `lang`, `updated_at`, `acl_groups`.
3. ANN index on the vector field, normal indexes on metadata.
4. Query API: vector + filter + k (+ optional keyword query for hybrid).

**Example (generic):**

```json
{
  "vector": [0.021, -0.113, "..."],
  "filter": {"tenant_id": "acme", "lang": "en"},
  "top_k": 10,
  "include": ["doc_id", "title", "chunk_text"]
}
```

**In production:** the hard parts are not the ANN math; they are the same as any database: filtering performance, consistency after writes, backups, upgrades, multi-tenancy, cost.

### 6.2 The main options

**In one line:** Options fall into three groups: vector extensions to databases you already run, search engines with vector support, and purpose-built vector databases (self-hosted or managed).

**Analogy:** Like choosing between Postgres JSONB, Elasticsearch, or MongoDB for documents: reuse what you run, or adopt a specialist.

**How it works (stable characteristics; check current docs for features and pricing):**
1. **pgvector (Postgres extension):** `vector`, `halfvec`, `sparsevec`, `bit` types; HNSW and IVFFlat indexes; joins, transactions, ACID, row-level security with your existing data. Great up to tens of millions of vectors on a well-sized instance. Available on major managed Postgres services (RDS, Cloud SQL, Azure, Supabase, Neon). `pgvectorscale` adds a DiskANN-style index.
2. **Elasticsearch / OpenSearch:** `dense_vector` / `knn_vector` fields with HNSW (Lucene; OpenSearch also offers Faiss engine), quantization, BM25 in the same engine, built-in hybrid and RRF options. Natural choice if you already run them for search and logs.
3. **Redis (Redis Query Engine / Redis Stack):** FLAT and HNSW vector indexes in memory; very low latency; good for semantic caching and small-to-medium sets; memory cost grows fast.
4. **MongoDB Atlas Vector Search:** `$vectorSearch` aggregation stage on your Atlas collections; vectors live next to documents.
5. **Pinecone:** fully managed, serverless and pod-based options, namespaces for tenant isolation, sparse-dense hybrid. No ops, vendor lock-in and per-usage cost.
6. **Qdrant (Rust):** open source + cloud; strong payload filtering integrated into HNSW, quantization (scalar, binary, product), sparse and multi-vector support.
7. **Weaviate (Go):** open source + cloud; built-in hybrid search (BM25 + vector), modules for vectorization, multi-tenancy feature.
8. **Milvus / Zilliz Cloud:** distributed, built for very large scale (billions), many index types (HNSW, IVF variants, DiskANN, GPU indexes), separate storage and compute. More components to operate.
9. **Chroma:** developer-friendly, embedded or client/server; excellent for prototypes and notebooks; check its current scaling story before production.
10. **Libraries, not databases:** FAISS, hnswlib, ScaNN. Fast in-process indexes; you build persistence, updates, filtering and replication yourself.

**Example: quick comparison**

| Option | Best when | Watch out for |
|---|---|---|
| pgvector | Already on Postgres, < ~50M vectors, need joins/ACID/RLS | Index build memory, filtered-query planning, single-node scale |
| Elasticsearch/OpenSearch | Already run ES, need BM25 + vectors + filters | JVM heap/off-heap memory tuning, cluster cost |
| Pinecone | Want zero ops, fast start | Cost at scale, data residency, lock-in |
| Qdrant / Weaviate | Want a dedicated open-source vector DB with good filtering | One more stateful system to run |
| Milvus | Hundreds of millions to billions | Operational complexity |
| Redis | Ultra-low latency, semantic cache | RAM cost |
| MongoDB Atlas | Already on Atlas | Atlas-only feature |
| Chroma | Prototyping | Production hardening needs review |

**In production:**
- "Boring is good": the database your team already runs, backs up and monitors usually wins until it clearly does not.
- Vector stores are rarely the bottleneck in RAG quality; chunking, embedding model and reranking matter more ([Module 07](07-rag-retrieval-augmented-generation.md)).

### 6.3 How a tech lead chooses

**In one line:** Choose on scale, filtering needs, hybrid needs, existing stack, ops capacity, compliance and cost, then prove it with a benchmark on your data.

**Analogy:** Same as picking a message broker: Kafka vs SQS vs RabbitMQ depends on throughput, ordering, ops team and cloud.

**How it works (decision checklist):**
1. **Scale:** vectors now and in 2 years, dimensions, QPS, write rate.
2. **Filtering:** heavy tenant/ACL filters? Need filters integrated into ANN, not bolted on.
3. **Hybrid:** need BM25 too? Prefer an engine that does both, or plan a fusion layer.
4. **Consistency:** must a doc be searchable right after write? Some engines are near-real-time (refresh interval).
5. **Ops:** do you have people to run another stateful cluster? Managed vs self-hosted.
6. **Compliance:** data residency, encryption, VPC, SOC2/HIPAA needs.
7. **Cost:** RAM-heavy indexes dominate; estimate with sizing math (section 9.4).
8. **Exit plan:** keep source text and metadata in your system of record so you can re-embed and migrate.

**Example:** SaaS with 2,000 tenants, 8M chunks, Postgres already primary DB, strict per-tenant isolation, 50 QPS. Choice: pgvector with HNSW, `tenant_id` column, row-level security, partitioning by tenant group. Revisit at ~50M vectors or if p95 exceeds budget.

**In production:** write an ADR (architecture decision record) with the benchmark results; interviewers love hearing "we benchmarked recall@10 and p95 on 1M real chunks".

## 7. Metadata filtering and multi-tenancy

### 7.1 Pre-filtering vs post-filtering

**In one line:** Pre-filtering applies the metadata filter before/during the ANN search; post-filtering runs ANN first and then drops non-matching results, which can return too few results.

**Analogy:** `WHERE tenant_id = 'acme'` applied before vs after `LIMIT 10`. Applying it after the LIMIT can leave you with 0 rows.

**How it works:**
1. **Post-filter:** ANN returns top-100, filter keeps those matching `tenant=acme`. If acme owns 1% of data, you may get ~1 result. Fast but low recall for selective filters.
2. **Pre-filter (strict):** compute the set of allowed IDs, then search only those (brute force if small, or ANN constrained to the set). Correct, can be slow if the filter is broad and the engine is naive.
3. **Filtered ANN (integrated):** the engine checks the filter while traversing the HNSW graph (Qdrant, Weaviate, Elasticsearch, Pinecone and others do variants). pgvector 0.8+ added iterative index scans (`hnsw.iterative_scan`) to keep scanning until enough filtered rows are found.

**Example:** 10M chunks, tenant has 20k. Post-filter with k=10 and ef_search=40 might return 0-1 rows. Fix: pre-filter (20k rows brute force is a few ms), or partition by tenant, or enable iterative scan.

**In production:**
- Selective filters are where vector stores behave very differently. Benchmark with your real filter distribution, not unfiltered queries.
- For very selective filters, exact search on the filtered subset is often fastest and has perfect recall.
- Index the metadata fields you filter on (B-tree / keyword / payload index).

### 7.2 Multi-tenancy and namespaces

**In one line:** Multi-tenancy means many customers share the vector infrastructure without ever seeing each other's data, using one of: shared index with tenant filter, partition/namespace per tenant, or collection/database per tenant.

**Analogy:** Same as SaaS database tenancy: shared schema with `tenant_id`, schema-per-tenant, or database-per-tenant.

**How it works:**
1. **Shared index + `tenant_id` filter:** cheapest, simplest; relies on correct filtering everywhere. Risk: one missing filter = data leak.
2. **Namespace / partition per tenant:** Pinecone namespaces, Weaviate multi-tenancy, Postgres partitions, Qdrant payload-based partitioning or separate collections. Queries are scoped by design.
3. **Collection/index/DB per tenant:** strongest isolation; overhead per collection; hard beyond thousands of tenants.

**Example:** Enterprise customers get a dedicated collection (contractual isolation); long-tail SMB tenants share a partitioned index with mandatory `tenant_id`.

**In production:**
- Enforce the tenant filter in a server-side repository layer, never trust the client to send it. Add a test that fails if any query lacks it.
- Postgres row-level security (RLS) is a strong guardrail for pgvector.
- Noisy neighbours: one tenant re-indexing 5M docs can hurt others; rate-limit ingestion per tenant.
- Document-level ACLs (user can see doc X) are covered in depth in [Module 07](07-rag-retrieval-augmented-generation.md).

## 8. Hybrid search and score fusion

### 8.1 Why hybrid

**In one line:** Hybrid search runs keyword (BM25/sparse) and vector search together and fuses the results, catching both exact terms and paraphrases.

**Analogy:** Two independent detectors in a security system; each catches what the other misses.

**How it works:**
1. Run BM25 query -> ranked list A.
2. Run vector query -> ranked list B.
3. Fuse into one list (RRF or weighted score).
4. Optionally rerank the fused top-50 with a cross-encoder ([Module 07](07-rag-retrieval-augmented-generation.md)).

**Example:** Query "ERR-4031 when uploading big files". BM25 nails "ERR-4031" runbook; vector search finds "Large upload fails with timeout". Hybrid returns both in the top 3.

**In production:** hybrid is a widely reported improvement over either alone on enterprise data with codes, names and jargon. Measure it on your eval set.

### 8.2 Reciprocal Rank Fusion (RRF)

**In one line:** RRF combines ranked lists using only ranks: `score(d) = sum over lists of 1 / (k + rank(d))`, with `k` commonly 60.

**Analogy:** Like merging leaderboards from two judges by giving points for placement rather than averaging their raw scores, which are on different scales.

**How it works:**
1. For each document, look up its rank in each list (1-based).
2. Add `1/(k + rank)` for every list it appears in.
3. Sort by total.
4. Raw scores (BM25 can be 0-30+, cosine 0-1) are never compared, so no normalization headaches.

**Example (k = 60):**

| Doc | BM25 rank | Vector rank | RRF score |
|---|---|---|---|
| D1 | 1 | 5 | 1/61 + 1/65 = 0.01639 + 0.01538 = 0.03177 |
| D2 | - | 1 | 1/61 = 0.01639 |
| D3 | 3 | 2 | 1/63 + 1/62 = 0.01587 + 0.01613 = 0.03200 |

Order: D3, D1, D2. D3 wins because both systems liked it.

**In production:**
- RRF is the default fusion choice: robust, parameter-light. Elasticsearch, OpenSearch, Weaviate, Qdrant, MongoDB and others offer built-in RRF or similar fusion. Check current docs.
- **Weighted fusion** (`alpha * norm_vector + (1 - alpha) * norm_bm25`) can beat RRF when tuned, but needs score normalization (min-max or z-score) and per-domain tuning.
- Retrieve more from each side (for example 50 each) than you finally return (for example 10).

## 9. Index lifecycle: build, updates, re-embedding, sizing

### 9.1 Index build and bulk load

**In one line:** Bulk-load vectors first and build the ANN index after, with enough memory and parallelism, just like loading a warehouse table before creating indexes.

**Analogy:** `COPY` data into Postgres, then `CREATE INDEX`, instead of inserting row by row into an indexed table.

**How it works:**
1. Load vectors + metadata in bulk.
2. Build HNSW/IVF with raised memory settings (pgvector: `maintenance_work_mem`, `max_parallel_maintenance_workers`).
3. Warm the cache (pgvector: `pg_prewarm`), then switch traffic.

**Example:** For 10M x 768 vectors, the HNSW build can take from tens of minutes to hours depending on hardware and parameters. Schedule it; do not do it on the live primary during peak.

**In production:** use blue/green indexes: build the new index or collection in the background, validate recall, swap an alias.

### 9.2 Updates and deletes

**In one line:** Treat every chunk as an upsert keyed by a stable ID, and handle deletes explicitly, otherwise your index fills with stale and orphaned chunks.

**Analogy:** Same as keeping an Elasticsearch index in sync with a database via CDC: idempotent upserts, tombstones for deletes.

**How it works:**
1. Stable chunk ID, for example `{doc_id}:{chunk_no}:{content_hash}` or `{doc_id}:{chunk_no}` with a doc version.
2. On doc update: re-chunk, upsert new chunks, **delete chunks of the old version** (chunk count may shrink).
3. On doc delete: delete all chunks by `doc_id` filter.
4. Use a content hash to skip re-embedding unchanged chunks.

**Example:** A 40-page policy edited on page 3. With content hashing you re-embed 2 chunks instead of 120.

**In production:**
- HNSW deletes are often tombstones; heavy churn degrades recall and wastes memory. Schedule `VACUUM`/reindex (pgvector) or compaction/optimization (other engines).
- GDPR "right to be forgotten" must reach the vector store and its backups and caches.

### 9.3 Re-embedding on model change (versioning embeddings)

**In one line:** Vectors from different models (or versions) are not comparable, so a model change means re-embedding the whole corpus into a new index and switching over atomically.

**Analogy:** A schema migration that rewrites every row. You use expand-and-contract, not an in-place update.

**How it works:**
1. Store `embedding_model` and `embedding_version` with every vector (or per collection).
2. Create a new collection/column `embedding_v2` with the new dimension.
3. Backfill from the source text (another reason to keep the text) via a batch job; dual-write new docs to both.
4. Run the eval set against both. Shadow traffic if possible.
5. Flip the read alias/feature flag; keep v1 for rollback for a while; then drop it.

**Example:** Moving from a 1536-dim to a 1024-dim model for 20M chunks of ~300 tokens = 6B tokens. At an illustrative API price of $0.02 per 1M tokens that is about $120 in API cost; the real cost is pipeline time, rate limits and the double storage during migration. (Check current provider pricing.)

**In production:**
- Never mix vectors from two models in one index. The query embedder version must match the index version; put the version in config and assert it at startup.
- Plan for re-embedding from day one; models improve every year.

### 9.4 Storage sizing math

**In one line:** Raw vector size = count x dimensions x bytes per value; then add index overhead, metadata, replicas and headroom.

**Analogy:** Capacity planning for a Kafka cluster: message size x rate x retention x replication factor.

**How it works:**
1. Raw = N x D x bytes.
2. HNSW graph overhead: roughly `M x 2` neighbour links at layer 0 per vector times 4-8 bytes per link, plus upper layers. For M = 16 that is a few hundred bytes per vector; small vs a 4 KB vector, large vs a binary vector.
3. Metadata + chunk text: often 1-2 KB per chunk.
4. Replicas x 2 or x 3; plus 30-50% headroom.

**Example:**

```text
10M chunks x 1024 dims x 4 bytes = 40.96e9 bytes ~= 41 GB  (raw float32 vectors)
HNSW links (M=16): ~10M x 32 links x 4-8 bytes ~= 1.3-2.6 GB
Chunk text + metadata: 10M x 1.5 KB ~= 15 GB
Single copy ~= 58 GB; with 2 replicas = ~116 GB; with 40% headroom ~= 160 GB
Same with int8 vectors: 10 GB instead of 41 GB
Same with 256-dim Matryoshka float32: 10 GB
```

**In production:** for in-memory HNSW, the vector + graph part should fit in RAM per node, or latency falls off a cliff as pages come from disk. This math decides instance type and monthly cost.

## 10. Scaling, sharding and replication

**In one line:** Scale reads with replicas, scale data size with shards, and remember that a vector query must fan out to every shard and merge top-k.

**Analogy:** Exactly Elasticsearch: primary shards for size, replica shards for read throughput and HA, scatter-gather queries.

**How it works:**
1. **Vertical first:** more RAM, quantization, smaller dims. Often enough to 50-100M vectors.
2. **Replication:** copies for HA and read QPS. Writes go to all replicas.
3. **Sharding:** split data by hash of ID (even spread, every query hits all shards) or by tenant (queries hit one shard, risk of hot shards).
4. **Scatter-gather:** each shard returns local top-k; coordinator merges into global top-k. Latency = slowest shard (tail latency).

**Example:** 400M vectors x 768 dims int8 = ~307 GB vectors. 8 shards x ~40 GB each on 64 GB nodes, 2 replicas each = 24 nodes. Tenant-routed queries hit 1 shard; global queries fan out to 8.

**In production:**
- Shard by tenant when queries are always tenant-scoped; it also simplifies deletion and isolation.
- Monitor per-shard p99, memory, and segment/compaction health.
- Separate ingestion from serving (dedicated indexing nodes or off-peak builds) so backfills do not hurt query latency.

## 11. The embedding pipeline in production

### 11.1 CDC/Kafka -> chunk -> embed in batches -> upsert

**In one line:** Run embeddings as a streaming derived-data pipeline: change events in, chunks out, batched embedding calls, idempotent upserts, with retries and a dead-letter queue.

**Analogy:** The same pattern you use to keep Elasticsearch in sync with Postgres via Debezium and Kafka.

**How it works:**
1. **Capture:** Debezium CDC from the DB, or webhooks/crawlers for Confluence, SharePoint, S3. Publish `DocChanged{doc_id, version, op}` to Kafka, keyed by `doc_id` (ordering per doc).
2. **Fetch + parse + chunk:** consumer loads the doc, extracts text, chunks it ([Module 07](07-rag-retrieval-augmented-generation.md)), computes content hashes.
3. **Diff:** compare hashes with stored chunks; only new/changed chunks go on.
4. **Batch embed:** group chunks (for example 64-256 per request, within the API's token limit), call the embedder with retry + exponential backoff + jitter, respect rate limits.
5. **Upsert:** write vectors + metadata idempotently; delete removed chunks; commit Kafka offsets after the upsert succeeds (at-least-once + idempotent writes = effectively once).
6. **DLQ:** poison docs (unparseable PDFs, oversized) go to a dead-letter topic with alerting.

```mermaid
flowchart LR
    DB[("Postgres")] --> DZ["Debezium CDC"]
    DZ --> K1["Kafka: doc-changes"]
    K1 --> W["Chunker workers"]
    W --> K2["Kafka: chunks-to-embed"]
    K2 --> EB["Embedding workers (batch 128)"]
    EB --> VS[("Vector store")]
    EB --> DLQ["DLQ"]
```

**Example metrics:** lag (seconds from DB change to searchable), chunks/sec, embedding tokens/day, error rate, DLQ depth. A typical freshness SLO might be "searchable within 5 minutes".

**In production:**
- Separate the backfill path (millions of docs, throttled batch job) from the live path (small, low-latency stream), or the backfill starves freshness.
- Make the pipeline replayable from the source; you will re-run it for every model or chunking change.
- Store the chunk text alongside the vector; RAG needs it and re-embedding needs it.

### 11.2 Caching embeddings and cost

**In one line:** Cache embeddings by `hash(model_version + normalized_text)` so identical texts and repeated queries never pay twice.

**Analogy:** Memoization / a read-through cache in front of an expensive downstream service.

**How it works:**
1. Document side: the content-hash diff already avoids re-embedding unchanged chunks.
2. Query side: cache query embeddings in Redis with a TTL; popular queries repeat a lot in support/search apps.
3. Key must include model and version so a model change invalidates naturally.

**Example cost math (illustrative prices, check current docs):**

```text
Corpus: 2M chunks x 400 tokens = 800M tokens
At $0.02 / 1M tokens -> $16 one-time embedding cost
Queries: 1M/day x 15 tokens = 15M tokens/day -> $0.30/day
Storage/RAM for 2M x 1536 float32 = 12.3 GB vectors -> often the bigger monthly cost
```

**In production:**
- For most teams, embedding API cost is small; **vector RAM, re-indexing time and engineering effort** dominate.
- Self-hosting makes sense for data residency, very high volume, or latency (no network hop).
- Watch for retry storms multiplying cost during provider incidents; use circuit breakers.

## How it works in production

A realistic setup for an internal knowledge search over 5M chunks, 30 QPS peak, multi-tenant:

```mermaid
flowchart TD
    subgraph Ingest
        SRC["Confluence, Jira, Postgres"] --> CDC["CDC / connectors"]
        CDC --> KF["Kafka"]
        KF --> CH["Chunker (500 tokens, 15% overlap)"]
        CH --> EMB["Embedding service (self-hosted bge, GPU, batch 128)"]
        EMB --> PG[("Postgres + pgvector HNSW + tsvector")]
    end
    subgraph Query
        API["Search API (Spring Boot)"] --> QC["Query embed cache (Redis)"]
        QC --> EMB2["Embedding service"]
        API --> PG
        PG --> FUS["RRF fusion + tenant/ACL filter"]
        FUS --> API
    end
```

- **Numbers:** 5M x 768 float32 = ~15 GB vectors; HNSW (m=16) fits on a 64 GB RAM Postgres instance with headroom. Query embed ~10 ms (GPU, local), HNSW search with filter 5-15 ms, BM25 5-20 ms, fusion < 1 ms. p95 search < 80 ms.
- **Freshness:** Kafka lag alarm at 5 minutes; DLQ depth alarm > 0 for 15 minutes.
- **Quality:** nightly job runs 300 golden queries, reports recall@10 and nDCG@10; ANN-vs-exact recall on 1,000 sampled queries weekly.
- **Failure modes and handling:**
  - Embedding service down: queue backs up (Kafka absorbs it); query path falls back to BM25-only with a flag in the response.
  - Model upgrade: blue/green column `embedding_v2`, backfill, eval, flip feature flag.
  - Tenant data leak risk: RLS policy plus repository-level mandatory tenant filter plus an integration test.
  - Recall drop after heavy deletes: weekly `REINDEX CONCURRENTLY` on the HNSW index.
  - Filtered queries returning too few results: enable iterative scan or route very selective filters to exact search.

## Common mistakes and anti-patterns

- **Different models (or missing prefixes) for query vs documents.** Silent recall collapse. Centralize embedding logic; store and assert model version.
- **Picking the model from the leaderboard only.** Domain data behaves differently. Build a 100-query eval set first.
- **Vector-only search for codes, IDs, names.** Exact-match queries fail. Add BM25 and fuse with RRF.
- **Post-filtering with selective filters.** Returns 0-2 results. Use filtered ANN, pre-filtering, partitioning, or exact search on the subset.
- **Tenant filter enforced in the client.** One bug leaks data. Enforce server-side, use RLS/namespaces, test it.
- **Not storing the source text and model version.** Cannot re-embed or migrate. Keep text, version and stable IDs.
- **Mixing vectors from two model versions in one index.** Nonsense similarity. Blue/green indexes.
- **Default IVF probes = 1 or tiny efSearch.** Poor recall nobody notices. Tune and measure ANN recall vs exact.
- **Hard-coded similarity thresholds** copied from a blog. Scores are model-specific. Calibrate on your data or use top-k plus reranker.
- **Adopting a new vector DB for 200k vectors.** Brute force or pgvector is enough. Add systems only when numbers demand it.
- **Ignoring deletes.** Stale, wrong or legally deleted content shows up in answers. Delete by `doc_id` on every update/delete.
- **Embedding giant chunks beyond the model's max tokens.** Silent truncation. Check token limits in the chunker.

## Tech lead lens

- **Decisions you own:** embedding model (API vs self-host), dimensions and quantization, vector store, index type and parameters, tenancy model, hybrid strategy, pipeline design, re-embedding plan.
- **Build vs buy:** start with what you already run (Postgres, Elasticsearch, Atlas). Move to managed (Pinecone, Qdrant Cloud, Zilliz) when ops cost or scale justifies; move to Milvus/DiskANN-class systems at hundreds of millions to billions.
- **What to measure:** recall@k and nDCG on a golden set; ANN recall vs exact; p50/p95 search latency; freshness lag; cost per 1M queries; RAM utilization; DLQ depth.
- **How to explain to stakeholders:** "Embeddings let search understand meaning, not just words. We keep keyword search too, for codes and names. The choice of model and index changes quality by a few points and cost by several times, so we benchmarked on our own data."
- **Risk management:** data residency for hosted embedding APIs (text leaves your boundary), tenant isolation, deletion compliance, vendor lock-in (keep source text so you can re-embed anywhere).
- **Team skills:** this is mostly backend and data engineering. Your Kafka/CDC/Elasticsearch people are already 70% of the way there.

## Hands-on lab

Goal: run pgvector in Docker, embed a few documents with a local open model, build an HNSW index, and run semantic and hybrid (BM25-style full-text + vector, fused with RRF) queries. Then see the Spring AI equivalent.

**Step 1: start Postgres with pgvector**

```bash
docker run -d --name pgv -e POSTGRES_PASSWORD=pass -p 5432:5432 pgvector/pgvector:pg16
pip install "psycopg[binary]" pgvector sentence-transformers numpy
```

**Step 2: schema with vector and full-text columns**

```sql
CREATE EXTENSION IF NOT EXISTS vector;
CREATE TABLE chunks (
  id         bigserial PRIMARY KEY,
  tenant_id  text NOT NULL,
  doc_id     text NOT NULL,
  content    text NOT NULL,
  embedding  vector(384),                                -- bge-small-en-v1.5
  tsv        tsvector GENERATED ALWAYS AS (to_tsvector('english', content)) STORED,
  model_ver  text NOT NULL DEFAULT 'bge-small-en-v1.5'
);
CREATE INDEX ON chunks USING hnsw (embedding vector_cosine_ops) WITH (m = 16, ef_construction = 64);
CREATE INDEX ON chunks USING gin (tsv);
CREATE INDEX ON chunks (tenant_id);
```

**Step 3: embed and load (Python)**

```python
import psycopg
from pgvector.psycopg import register_vector
from sentence_transformers import SentenceTransformer

model = SentenceTransformer("BAAI/bge-small-en-v1.5")
QUERY_INSTRUCTION = "Represent this sentence for searching relevant passages: "

docs = [
    ("acme", "refund", "Customers can request a refund within 30 days of purchase."),
    ("acme", "dup",    "If your card was charged twice, the duplicate is reversed in 5-7 business days."),
    ("acme", "err",    "ERR-4031 means the upload exceeded the 100 MB limit."),
    ("acme", "pwd",    "To reset a forgotten password, click 'Forgot password' on the login page."),
    ("acme", "ship",   "Standard shipping takes 3-5 business days within the country."),
    ("globex", "refund", "Globex offers refunds within 14 days only for unopened items."),
]

conn = psycopg.connect("postgresql://postgres:pass@localhost:5432/postgres", autocommit=True)
register_vector(conn)

vecs = model.encode([d[2] for d in docs], normalize_embeddings=True, batch_size=64)
with conn.cursor() as cur:
    for (tenant, doc_id, text), v in zip(docs, vecs):
        cur.execute(
            "INSERT INTO chunks (tenant_id, doc_id, content, embedding) VALUES (%s, %s, %s, %s)",
            (tenant, doc_id, text, v),
        )

def embed_query(q: str):
    return model.encode(QUERY_INSTRUCTION + q, normalize_embeddings=True)
```

**Step 4: semantic search with tenant filter**

```python
def semantic(q, tenant, k=3):
    with conn.cursor() as cur:
        cur.execute("SET hnsw.ef_search = 100")
        cur.execute(
            """SELECT doc_id, content, 1 - (embedding <=> %s) AS cosine
               FROM chunks WHERE tenant_id = %s
               ORDER BY embedding <=> %s LIMIT %s""",
            (embed_query(q), tenant, embed_query(q), k),
        )
        return cur.fetchall()

print(semantic("my card got billed two times", "acme"))
```

Expected: the `dup` chunk ranks first even though "billed two times" shares no keywords with "charged twice". The `globex` refund doc never appears for tenant `acme`.

**Step 5: hybrid search with RRF in SQL**

```python
HYBRID_SQL = """
WITH vec AS (
  SELECT id, ROW_NUMBER() OVER (ORDER BY embedding <=> %(qv)s) AS r
  FROM chunks WHERE tenant_id = %(t)s
  ORDER BY embedding <=> %(qv)s LIMIT 20
),
kw AS (
  SELECT id, ROW_NUMBER() OVER (ORDER BY ts_rank_cd(tsv, q) DESC) AS r
  FROM chunks, plainto_tsquery('english', %(qt)s) q
  WHERE tenant_id = %(t)s AND tsv @@ q
  ORDER BY ts_rank_cd(tsv, q) DESC LIMIT 20
)
SELECT c.doc_id, c.content,
       COALESCE(1.0/(60 + vec.r), 0) + COALESCE(1.0/(60 + kw.r), 0) AS rrf
FROM chunks c
LEFT JOIN vec ON vec.id = c.id
LEFT JOIN kw  ON kw.id  = c.id
WHERE vec.id IS NOT NULL OR kw.id IS NOT NULL
ORDER BY rrf DESC LIMIT %(k)s;
"""

def hybrid(q, tenant, k=3):
    with conn.cursor() as cur:
        cur.execute(HYBRID_SQL, {"qv": embed_query(q), "qt": q, "t": tenant, "k": k})
        return cur.fetchall()

print(hybrid("ERR-4031 upload", "acme"))
```

Expected: the `err` chunk ranks first with the highest RRF score because both keyword and vector lists rank it high. Postgres `ts_rank_cd` is not true BM25 but is fine for the lab; for real BM25 use Elasticsearch/OpenSearch, or a Postgres BM25 extension (check current options).

**Step 6: check the plan uses the index**

```sql
EXPLAIN ANALYZE SELECT id FROM chunks ORDER BY embedding <=> (SELECT embedding FROM chunks LIMIT 1) LIMIT 5;
```

With only 6 rows Postgres may choose a sequential scan; that is correct behaviour. Insert 50k+ rows to see `Index Scan using chunks_embedding_idx`.

**Step 7: Java / Spring AI equivalent**

```yaml
# application.yml (Spring AI 1.x; check current property names in the docs)
spring:
  ai:
    vectorstore:
      pgvector:
        index-type: HNSW
        distance-type: COSINE_DISTANCE
        dimensions: 1536
        initialize-schema: true
```

```java
@Service
public class KnowledgeSearch {

    private final VectorStore vectorStore;   // auto-configured PgVectorStore

    public KnowledgeSearch(VectorStore vectorStore) {
        this.vectorStore = vectorStore;
    }

    public void ingest(String tenantId, String docId, String text) {
        Document doc = new Document(text, Map.of("tenant_id", tenantId, "doc_id", docId));
        vectorStore.add(List.of(doc));         // embeds via the configured EmbeddingModel
    }

    public List<Document> search(String tenantId, String query) {
        return vectorStore.similaritySearch(
            SearchRequest.builder()
                .query(query)
                .topK(5)
                .similarityThreshold(0.5)
                .filterExpression("tenant_id == '" + tenantId + "'")
                .build());
    }
}
```

In real code build the filter with Spring AI's `FilterExpressionBuilder` instead of string concatenation, so a tenant ID can never inject filter syntax.

**Stretch goals:**
1. Load 100k chunks, compare `ef_search` 40 vs 200 recall against exact search (`SET enable_indexscan = off`).
2. Add a `halfvec` column and compare size with `pg_relation_size`.
3. Swap the model to a 768-dim one using a new column and switch reads with a flag (blue/green re-embedding).

## Interview questions and answers

### Basic

**Q1. What is an embedding and why is it useful?** `Basic`

<details><summary>Answer</summary>

- An embedding is a fixed-length vector of numbers produced by a model, where similar meanings produce nearby vectors.
- It turns fuzzy "meaning" into geometry, so similarity becomes a distance computation that databases can index.
- Uses: semantic search, RAG retrieval, recommendations, clustering, deduplication, classification features, agent memory.
- Example: "charged twice" and "duplicate transaction" have cosine similarity around 0.8 with a good model despite no shared words.

**What the interviewer looks for:** You know it is learned (contrastive training), fixed-size, and that closeness means semantic similarity, not truth.
**Likely follow-up:** Can you interpret individual dimensions? No; meaning is distributed across all dimensions.

</details>

**Q2. Cosine similarity vs dot product vs Euclidean distance: when do you use which?** `Basic`

<details><summary>Answer</summary>

- Cosine measures angle (ignores length); dot product measures angle and length; Euclidean measures straight-line distance.
- For L2-normalized vectors all three give the same ranking: `dot = cos` and `L2^2 = 2 - 2cos`.
- Use the metric the model was trained for (model card). Most text models: cosine, or dot product on normalized vectors (cheapest).
- Use raw dot product when vector length carries meaning (some recommendation models).

**What the interviewer looks for:** The normalization equivalence and the habit of matching index metric to query metric.
**Likely follow-up:** What breaks if the index uses L2 but you query with cosine? In pgvector the index will not be used (operator class mismatch) and you get a slow scan; elsewhere you may get wrong rankings for non-normalized vectors.

</details>

**Q3. What does embedding dimension mean, and is bigger always better?** `Basic`

<details><summary>Answer</summary>

- Dimension is the vector length (384, 768, 1024, 3072...).
- More dimensions can encode more nuance but cost linearly more memory, storage and distance compute.
- Not always better: a strong 768-dim model often beats a weaker 3072-dim one on a given domain.
- Example: 10M vectors at 3072 dims float32 = 123 GB vs 31 GB at 768 dims.
- Matryoshka models let you truncate with gradual quality loss.

**What the interviewer looks for:** Cost awareness and "measure on your own data".
**Likely follow-up:** How would you reduce dimension cost without changing models? Matryoshka truncation if supported, quantization (int8/binary) with rescoring, or `halfvec`.

</details>

**Q4. What is a vector database, and how is it different from a normal database?** `Basic`

<details><summary>Answer</summary>

- A store optimized for "top-k nearest vectors to this query vector", usually with metadata filtering.
- Uses ANN indexes (HNSW, IVF, DiskANN) instead of B-trees, because similarity is not equality or range.
- Still needs normal DB features: CRUD, durability, replication, backups, auth, multi-tenancy.
- Many normal databases now have vector support (pgvector, Elasticsearch, MongoDB Atlas, Redis), so "vector database" is increasingly a capability, not a separate product.

**What the interviewer looks for:** You do not assume a new specialized DB is always needed.
**Likely follow-up:** When would you not use a dedicated vector DB? Under tens of millions of vectors when you already run Postgres or Elasticsearch.

</details>

**Q5. What is the difference between exact kNN and ANN?** `Basic`

<details><summary>Answer</summary>

- Exact kNN compares the query with every vector: 100% recall, O(N x D) cost.
- ANN searches only a promising subset via an index: much faster, slightly less than 100% recall.
- Rule of thumb: brute force is fine up to roughly 100k vectors or after a very selective filter; ANN for millions.
- Recall@k measures ANN quality against exact results.

**What the interviewer looks for:** Understanding the trade-off and using exact search as ground truth.
**Likely follow-up:** How do you measure ANN recall in production? Sample queries, run exact search offline, compare overlap of top-k.

</details>

**Q6. Why must the query and documents use the same embedding model?** `Basic`

<details><summary>Answer</summary>

- Each model defines its own vector space; coordinates from two models are not comparable, even with the same dimension.
- Mixing them produces meaningless similarity with no error message.
- Same applies to model versions and to required prefixes (`query:` / `passage:`).
- Production fix: store `model_version` per vector/collection and assert the query embedder matches at startup.

**What the interviewer looks for:** Awareness of silent failure modes.
**Likely follow-up:** What happens when you upgrade the model? Full re-embed into a new index, evaluate, then switch atomically.

</details>

### Intermediate

**Q7. Explain HNSW and its main parameters.** `Intermediate`

<details><summary>Answer</summary>

- HNSW is a layered proximity graph: sparse top layers for long jumps, dense bottom layer for local search, like a skip list over a graph.
- Search: greedy walk from the top entry point, descend layers, then a beam search of width `efSearch` at layer 0.
- `M`: max links per node (memory and recall up). `efConstruction`: candidate list at build (quality up, build slower). `efSearch`: candidate list at query (recall up, latency up).
- Example: pgvector defaults m=16, ef_construction=64, hnsw.ef_search=40; raising ef_search to 100-200 is a common recall fix.
- Trade-offs: high memory, slow builds, deletes as tombstones; great recall-latency curve and incremental inserts.

**What the interviewer looks for:** Which knobs are build-time vs query-time.
**Likely follow-up:** Which knob do you turn first when recall is low? `efSearch`, because it needs no rebuild.

</details>

**Q8. Explain IVF and the nlist/nprobe trade-off.** `Intermediate`

<details><summary>Answer</summary>

- IVF runs k-means to create `nlist` clusters and assigns each vector to its nearest centroid.
- Query: find the `nprobe` nearest centroids and scan only their vectors.
- Larger `nprobe` = higher recall and latency; larger `nlist` = smaller lists but more chance the answer is in a list you skip.
- Example: 1M vectors, nlist=1000, nprobe=10 scans about 1% of data.
- Needs training on representative data; distribution drift means rebuild. Lower memory and faster build than HNSW.

**What the interviewer looks for:** Knowing the training requirement and the probes default pitfall.
**Likely follow-up:** Why is recall terrible right after creating an IVFFlat index in pgvector? Default `ivfflat.probes = 1`, or the index was built on an empty/small table.

</details>

**Q9. What is quantization in vector search and when do you use it?** `Intermediate`

<details><summary>Answer</summary>

- Compressing vectors to fewer bits: scalar int8 (4x), binary (32x), product quantization (often 32-64x+).
- Reduces RAM and speeds distance computation; costs some recall.
- Recover recall by oversampling (fetch 4-10x k) and rescoring with full-precision vectors.
- Example: 100M x 1024 float32 = 410 GB; binary = 12.8 GB in RAM, full vectors on SSD for rescoring.
- Use when the RAM bill or node count is the main cost; always measure recall before and after.

**What the interviewer looks for:** Oversample-plus-rescore pattern and numbers.
**Likely follow-up:** Which models handle binary quantization best? Higher-dimensional models generally tolerate it better; verify empirically.

</details>

**Q10. What are Matryoshka embeddings?** `Intermediate`

<details><summary>Answer</summary>

- Embeddings trained so that prefixes (first 64/256/512 dims) are themselves useful embeddings.
- Lets you choose dimension at use time; re-normalize after truncation.
- Enables two-stage search: fast ANN on short vectors, rescoring with full vectors.
- Example: OpenAI text-embedding-3 `dimensions` parameter; nomic-embed v1.5.
- Only truncate models trained this way.

**What the interviewer looks for:** The re-normalize detail and the two-stage pattern.
**Likely follow-up:** How would you pick the truncated size? Sweep sizes on your eval set and pick the smallest within an acceptable recall drop (for example less than 1-2 points).

</details>

**Q11. Dense vs sparse vs late interaction retrieval: compare them.** `Intermediate`

<details><summary>Answer</summary>

- Dense (bi-encoder): one vector per text; great for paraphrase; weak on exact identifiers.
- Sparse: BM25 (statistical term weights) or SPLADE (learned weights with term expansion) on an inverted index; great for exact terms, cheap, explainable.
- Late interaction (ColBERT): one vector per token, MaxSim scoring; high quality, large storage.
- Production: hybrid (BM25 + dense with RRF) is the common default; ColBERT or cross-encoders as rerankers.

**What the interviewer looks for:** Knowing each one's failure mode and that hybrid is the practical answer.
**Likely follow-up:** How does SPLADE differ from BM25? It learns term importance and adds related terms not present in the text.

</details>

**Q12. What is pre-filtering vs post-filtering, and why does it matter?** `Intermediate`

<details><summary>Answer</summary>

- Post-filter: ANN top-k first, then drop non-matching; with selective filters you get too few results.
- Pre-filter: restrict to allowed IDs first; correct, can be slow if naive.
- Filtered ANN: filter checked during graph traversal (Qdrant, Weaviate, Elasticsearch and others); pgvector 0.8+ iterative scans.
- Example: tenant owns 0.2% of 10M chunks; post-filter top-40 returns maybe 0 rows; pre-filter brute force over 20k rows takes a few ms with perfect recall.

**What the interviewer looks for:** Concrete understanding of the "LIMIT before WHERE" problem.
**Likely follow-up:** How would you design for 5,000 tenants of very different sizes? Partition big tenants separately, shared partitioned index for small ones, exact search when the filtered set is small.

</details>

**Q13. Explain Reciprocal Rank Fusion.** `Intermediate`

<details><summary>Answer</summary>

- `RRF(d) = sum over lists of 1/(k + rank_d)`, k usually 60.
- Uses ranks, not scores, so BM25 (unbounded) and cosine (0-1) need no normalization.
- Documents liked by both retrievers rise to the top.
- Example: rank 1 in BM25 and rank 5 in vector = 1/61 + 1/65 = 0.0318.
- Alternative: weighted score fusion needs normalization and tuning but can win when tuned.

**What the interviewer looks for:** The formula and why rank-based fusion is robust.
**Likely follow-up:** What does k do? Larger k flattens the advantage of top ranks; smaller k makes rank 1 dominate.

</details>

**Q14. How would you choose an embedding model for a new project?** `Intermediate`

<details><summary>Answer</summary>

- Shortlist from MTEB retrieval scores filtered by language, size, max tokens, license.
- Constraints: data residency (API vs self-host), latency, cost, multilingual needs.
- Build a domain eval set (100+ queries with labelled relevant docs), measure recall@10 / nDCG@10.
- Pick best quality per cost per latency; pin the version.
- Example: choose a 1024-dim self-hosted model at 0.79 recall over a 3072-dim API model at 0.81 because of VPC requirement and 3x less RAM.

**What the interviewer looks for:** Evidence-driven choice, not leaderboard worship.
**Likely follow-up:** Would you fine-tune the embedder? Only if eval shows domain vocabulary gaps and you have training pairs; see [Module 08](08-fine-tuning-and-model-adaptation.md).

</details>

### Advanced

**Q15. Size the memory for 50M chunks with 1024-dim embeddings in HNSW, and propose ways to cut it.** `Advanced`

<details><summary>Answer</summary>

- Raw: 50M x 1024 x 4 B = 204.8 GB.
- HNSW links (M=16, ~32 links at layer 0 x 4-8 B) adds about 6-13 GB.
- With 2 replicas: about 420-440 GB RAM for vectors and graph alone, plus metadata/text elsewhere.
- Cuts: int8 (51 GB raw), binary + rescoring from disk (6.4 GB in RAM), Matryoshka to 512 dims (102 GB), halfvec (102 GB), DiskANN-style SSD index.
- Validate each option's recall@10 against exact search.

**What the interviewer looks for:** Doing the arithmetic out loud and knowing several levers.
**Likely follow-up:** Which would you try first? int8 scalar quantization: small recall loss, 4x saving, widely supported.

</details>

**Q16. How do you re-embed a 100M-chunk corpus when changing models, with zero downtime?** `Advanced`

<details><summary>Answer</summary>

- Expand-and-contract migration.
- Create a new index/collection with new dims; keep model version as metadata.
- Backfill from stored source text with a throttled batch job (rate limits, retries, checkpoints); dual-write new changes to both indexes.
- Evaluate v2 on the golden set; shadow-read or A/B a slice of traffic.
- Flip an alias/feature flag; query embedder switches simultaneously; keep v1 for rollback; delete later.
- Budget: double storage during migration, embedding throughput (100M x 300 tokens = 30B tokens; plan days, not hours, if API-limited).

**What the interviewer looks for:** Treating it as a data migration with rollback, not a script.
**Likely follow-up:** How do you guarantee query and index versions match during cutover? Single config flag read by both query embedder and index alias, flipped atomically, with a startup assertion.

</details>

**Q17. How does a sharded vector search work, and what are the latency implications?** `Advanced`

<details><summary>Answer</summary>

- Scatter-gather: coordinator sends the query to all shards, each returns local top-k, coordinator merges.
- Latency = slowest shard + merge; tail latency grows with shard count.
- To keep global recall, each shard may need to return more than k (for example k' = 2k).
- Tenant-based routing hits one shard but risks hot shards; hash routing balances but always fans out.
- Replicas raise QPS and availability; use hedged requests for tail latency.

**What the interviewer looks for:** Elasticsearch-style distributed systems reasoning applied to vectors.
**Likely follow-up:** How would you handle one huge tenant? Give it dedicated shards/collection; route small tenants to shared shards.

</details>

**Q18. Why might HNSW recall degrade over time in a production index?** `Advanced`

<details><summary>Answer</summary>

- Heavy deletes/updates create tombstones; graph connectivity weakens and deleted nodes waste search budget.
- Data distribution drift: new content clusters poorly connected to the old graph.
- Filters becoming more selective as tenants grow change effective recall.
- Fixes: periodic reindex/compaction (pgvector `REINDEX CONCURRENTLY`, engine-specific optimize), raise efSearch, monitor ANN-vs-exact recall weekly.

**What the interviewer looks for:** Operating the index, not just creating it.
**Likely follow-up:** How would you detect it? Scheduled job comparing ANN results to exact search on sampled queries, alert on drop.

</details>

**Q19. When is ColBERT worth the cost?** `Advanced`

<details><summary>Answer</summary>

- When single-vector recall is not good enough and cross-encoder reranking is too slow or costly for your candidate count.
- Token-level matching handles fine-grained queries (specific attributes, long queries) better.
- Cost: one vector per token (100s per chunk); needs compression (ColBERTv2/PLAID) or multi-vector-capable engines.
- Common compromise: use ColBERT only to rerank top-100 from a cheaper first stage.

**What the interviewer looks for:** Placing it correctly between bi-encoders and cross-encoders.
**Likely follow-up:** Storage estimate? 1M chunks x 200 tokens x 128 dims x 2 bytes = ~51 GB before compression.

</details>

**Q20. Explain DiskANN and when you would use it over HNSW.** `Advanced`

<details><summary>Answer</summary>

- Graph index (Vamana) built for SSD: compressed (PQ) vectors in RAM to navigate, full vectors and adjacency on SSD for final rescoring.
- Graph built with long-range edges so searches need few hops (few SSD reads).
- Use when the dataset is too large to keep fully in RAM economically (hundreds of millions to billions).
- Needs NVMe SSDs; latency higher than in-RAM HNSW but much cheaper per vector.
- Implementations: Microsoft DiskANN, Milvus DISKANN, pgvectorscale (check docs).

**What the interviewer looks for:** RAM-vs-SSD cost reasoning.
**Likely follow-up:** What breaks on network-attached disks? Random reads become slow, so p99 latency explodes.

</details>

**Q21. How do you enforce tenant isolation in a shared vector index?** `Advanced`

<details><summary>Answer</summary>

- Mandatory server-side `tenant_id` filter in a single repository/service layer; client never supplies raw filters.
- Database guardrails: Postgres RLS, Pinecone namespaces, per-tenant collections for high-value customers.
- Use filtered ANN or partitions so isolation does not destroy recall.
- Tests: integration test that every query path includes the tenant predicate; canary tenant data that must never appear elsewhere.
- Audit logs of which tenant's chunks were returned.

**What the interviewer looks for:** Defence in depth and treating leaks as security bugs.
**Likely follow-up:** How do you also handle per-user document permissions? ACL metadata filtered at retrieval time; see [Module 07](07-rag-retrieval-augmented-generation.md).

</details>

### Scenario and system-design

**Q22. Your semantic search returns irrelevant results for queries containing product codes like "SKU 88-1192-B". What do you do?** `Scenario`

<details><summary>Answer</summary>

- Diagnosis: dense embeddings tokenize codes into fragments and capture "topic", not exact identity; this is a known weakness.
- Confirm: build a mini eval of 30 code-heavy queries; compare BM25-only vs vector-only recall.
- Fix 1: hybrid search, BM25 (keyword field with appropriate analyzer for codes) + vector, fused with RRF.
- Fix 2: query routing: regex detects codes and does an exact metadata lookup first.
- Fix 3: store codes as structured metadata fields and filter on them.
- Measure recall@10 before and after; keep the eval in CI.

**What the interviewer looks for:** Recognizing the dense retrieval failure mode and proposing hybrid plus routing.
**Likely follow-up:** Would fine-tuning the embedder help? Somewhat, but hybrid is cheaper, faster to ship and more reliable for exact identifiers.

</details>

**Q23. After a "minor" deploy, RAG answer quality dropped sharply but no errors were logged. What happened?** `Scenario`

<details><summary>Answer</summary>

- Prime suspects (silent vector failures):
  - Query embedder model/version changed but index was not re-embedded.
  - Query prefix/instruction (`query:`) removed or changed.
  - Normalization removed on one path.
  - Distance metric changed so the index is not used, or a filter bug.
  - ef_search/probes config reset to default.
- Diagnose: compare a stored doc's vector with a freshly computed one for the same text (cosine should be ~1.0); run the golden set; check config diff and EXPLAIN plans.
- Fix: roll back; add a startup assertion that query model version equals index model version; add a CI eval gate ([Module 13](13-evaluation-and-observability.md)).

**What the interviewer looks for:** Systematic hypothesis list and prevention, not just firefighting.
**Likely follow-up:** What single check catches most of these? Re-embed a known document at startup and assert similarity to its stored vector above 0.99.

</details>

**Q24. Design the embedding ingestion pipeline for 20M Confluence and Jira documents with a 5-minute freshness SLO.** `Scenario`

<details><summary>Answer</summary>

- Capture: connectors/webhooks emit `DocChanged` events to Kafka keyed by doc_id (per-doc ordering).
- Workers: fetch, parse, chunk, compute content hashes, diff against stored hashes.
- Embed: batch 64-256 chunks per call, retry with backoff, circuit breaker, rate-limit aware; self-host if volume or residency demands.
- Upsert idempotently with chunk IDs `{doc_id}:{chunk_no}`; delete stale chunks; commit offsets after write.
- Separate backfill topic/consumer group with throttling so live changes stay under 5 minutes.
- DLQ for unparseable docs; dashboards for lag, throughput, DLQ depth; ACL metadata copied from source.
- Initial backfill: 20M docs x ~5 chunks x 400 tokens = 40B tokens; plan throughput and cost explicitly.

**What the interviewer looks for:** Applying CDC/Kafka patterns, idempotency, separation of backfill vs live.
**Likely follow-up:** How do you handle a document whose permissions change but content does not? Emit a permission-change event that updates metadata only, no re-embedding.

</details>

**Q25. Your team wants to adopt a new managed vector DB. You are on Postgres with 3M vectors. How do you decide?** `Scenario`

<details><summary>Answer</summary>

- Clarify requirements: growth projection, QPS, latency SLO, filtering complexity, hybrid needs, compliance.
- Size: 3M x 1536 float32 = 18 GB; fits easily in a well-sized Postgres with pgvector HNSW.
- Benchmark both on real queries and filters: recall@10, p95 latency, write freshness, cost per month, ops effort.
- Consider hidden costs of a new system: sync pipeline, consistency between Postgres and the vector DB, backups, security review, on-call.
- Likely outcome: stay on pgvector now, write an ADR with triggers to revisit (for example 50M vectors, p95 > 100 ms, filter recall issues).

**What the interviewer looks for:** Pragmatism, data-driven decision, total cost of ownership.
**Likely follow-up:** What would make you switch immediately? Data residency or scale needs pgvector cannot meet, or a team without Postgres tuning skills while the managed option removes real ops toil.

</details>

**Q26. Filtered searches for small tenants return only 1-2 results while big tenants are fine. Diagnose and fix.** `Scenario`

<details><summary>Answer</summary>

- Diagnosis: post-filtering effect. HNSW returns ef_search candidates globally, most belong to big tenants, filter removes them.
- Confirm: same query with the filter applied via exact search returns 10 good results.
- Fixes:
  - Enable filtered/iterative ANN (pgvector 0.8 `hnsw.iterative_scan`, or engine-native filtered HNSW).
  - For small filtered sets, route to exact search (fast at a few thousand rows).
  - Partition by tenant (Postgres partitions, namespaces, per-tenant collections for large tenants).
  - Raise ef_search as a stopgap.
- Add filtered-query cases to the retrieval eval set.

**What the interviewer looks for:** Recognizing the classic filtered ANN problem and offering tiered fixes.
**Likely follow-up:** How do you pick between exact and ANN at query time? Estimate filtered row count (stats/cached counts per tenant); below a threshold such as 50k rows, use exact.

</details>

## Cheat sheet

- Embedding = learned fixed-length vector; close vectors = similar meaning (not same truth).
- Normalized vectors: cosine = dot product; L2^2 = 2 - 2cos; all give the same ranking.
- Storage = N x D x bytes; 10M x 1024 x 4 B ~= 41 GB float32; int8 4x smaller; binary 32x smaller.
- Same model + version + prefix for query and documents, always. Store model version with vectors.
- Pick models via MTEB shortlist, then your own eval set (recall@10, nDCG@10).
- Matryoshka: truncate prefix dims, re-normalize; enables short-vector ANN + full-vector rescoring.
- Asymmetric models need `query:`/`passage:`-style prefixes or `input_type`.
- Dense = paraphrase; BM25 = exact terms; SPLADE = learned sparse; ColBERT = per-token MaxSim.
- Exact kNN up to ~100k vectors or small filtered sets; ANN beyond.
- HNSW: M (links), efConstruction (build quality), efSearch (query recall); pgvector defaults 16 / 64 / 40.
- IVF: nlist clusters, nprobe probed; needs training data; probes=1 default is a trap.
- PQ/int8/binary quantization + oversample + rescore = big RAM savings.
- DiskANN: graph on SSD, PQ in RAM, for billion scale.
- Post-filter + selective filter = too few results; use filtered ANN, pre-filter or partitions.
- RRF: sum 1/(60 + rank); rank-based, no score normalization.
- Re-embedding = blue/green index migration with eval and rollback.
- Pipeline: CDC -> Kafka -> chunk -> hash diff -> batch embed -> idempotent upsert -> DLQ.
- Embedding API cost is usually small; RAM and re-indexing dominate.
- Start with pgvector/Elasticsearch you already run; switch on measured need.

## Further reading

- Malkov and Yashunin, "Efficient and robust approximate nearest neighbor search using Hierarchical Navigable Small World graphs" (HNSW paper): https://arxiv.org/abs/1603.09320
- Muennighoff et al., "MTEB: Massive Text Embedding Benchmark": https://arxiv.org/abs/2210.07316 and leaderboard https://huggingface.co/spaces/mteb/leaderboard
- Kusupati et al., "Matryoshka Representation Learning": https://arxiv.org/abs/2205.13147
- Khattab and Zaharia, "ColBERT: Efficient and Effective Passage Search via Contextualized Late Interaction over BERT": https://arxiv.org/abs/2004.12832
- Subramanya et al., "DiskANN: Fast Accurate Billion-point Nearest Neighbor Search on a Single Node" (NeurIPS 2019)
- pgvector README: https://github.com/pgvector/pgvector

Next: [Module 07: RAG: retrieval-augmented generation](07-rag-retrieval-augmented-generation.md)
