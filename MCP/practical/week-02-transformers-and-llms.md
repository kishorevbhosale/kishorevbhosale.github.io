# Week 2: Transformers and LLMs (hands-on)

**Theory:** [Module 03](../docs/03-nlp-embeddings-and-transformers.md), [Module 04](../docs/04-large-language-models.md)  
**Time:** 5–7 hours  
**Output:** Tokenization demo + sampling comparison script

## Step 1: Tokenization

Create `workspace/week02/tokenize_demo.py`:

```python
from transformers import AutoTokenizer

MODEL = "Qwen/Qwen2.5-0.5B-Instruct"
tok = AutoTokenizer.from_pretrained(MODEL)

samples = [
    "Refund policy is 30 days.",
    "def hello(): print('world')",
    "Price: ₹4,999 for Pro plan",
]

for text in samples:
    ids = tok.encode(text)
    pieces = tok.convert_ids_to_tokens(ids)
    print(f"\nTEXT: {text}")
    print(f"tokens ({len(ids)}): {pieces[:20]}{'...' if len(pieces) > 20 else ''}")
```

```bash
pip install transformers
python week02/tokenize_demo.py
```

**Verify:** code and currency tokenize differently; token count ≠ word count.

## Step 2: Tiny attention visualization (educational)

Create `week02/attention_toy.py`:

```python
import numpy as np

# Toy single-head attention on 3 tokens
np.random.seed(0)
d = 4
X = np.random.randn(3, d)
Wq = Wk = Wv = np.eye(d)
Q, K, V = X @ Wq, X @ Wk, X @ Wv
scores = (Q @ K.T) / np.sqrt(d)
weights = np.exp(scores - scores.max(axis=-1, keepdims=True))
weights /= weights.sum(axis=-1, keepdims=True)
out = weights @ V

print("Attention weights (rows attend to columns):")
print(np.round(weights, 3))
print("Output shape:", out.shape)
```

**Verify:** each row of weights sums to 1.

## Step 3: LLM API — temperature and max tokens

Create `week02/sampling_demo.py`:

```python
import os
from openai import OpenAI

client = OpenAI(
    api_key=os.environ.get("OPENAI_API_KEY", "ollama"),
    base_url=os.environ.get("OPENAI_BASE_URL"),
)
MODEL = os.environ.get("LLM_MODEL", "gpt-4o-mini")

PROMPT = "List exactly three risks of deploying an LLM on the payment hot path."

for temp in [0.0, 0.7, 1.0]:
  resp = client.chat.completions.create(
      model=MODEL,
      temperature=temp,
      max_tokens=120,
      messages=[{"role": "user", "content": PROMPT}],
  )
  text = resp.choices[0].message.content
  print(f"\n--- temperature={temp} ---\n{text}\n")
```

```bash
python week02/sampling_demo.py
```

**Verify:** temp 0 is most stable; higher temp more varied wording.

## Step 4: Context window exercise

Create `week02/context_budget.py` — estimate tokens for a fake system prompt + 5 retrieved chunks:

```python
import os
from transformers import AutoTokenizer

tok = AutoTokenizer.from_pretrained("Qwen/Qwen2.5-0.5B-Instruct")
system = open("week02/fixtures/system.txt").read() if os.path.exists("week02/fixtures/system.txt") else "You are a support bot."
chunks = ["chunk " + str(i) + " " * 200 for i in range(5)]
full = system + "\n" + "\n".join(chunks)
print("approx tokens:", len(tok.encode(full)))
```

Add `week02/fixtures/system.txt` with your own 500-word policy text.

**Verify:** you can state how many tokens remain for a 8k context model.

## Step 5: Cursor drill

Prompt: *"Add a markdown table to week02/RUN-RESULTS.md comparing the three temperature runs and one sentence on when to use temp=0 in production."*

## Expert checkpoint

Explain: pretraining (next-token), SFT, why RLHF/DPO exists; sampling parameters; hallucination when context is empty.

**Next:** [Week 3: Prompts & embeddings](week-03-prompts-and-embeddings.md)