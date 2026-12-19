# Week 1: ML foundations and neural nets (hands-on)

**Theory:** [Module 01](../docs/01-ai-ml-foundations.md), [Module 02](../docs/02-neural-networks-and-deep-learning.md)  
**Time:** 6–8 hours across 4–5 sessions  
**Output:** Trained classifier + FastAPI `/predict` + written note on threshold trade-off

## Learning objectives

After this week you can train a sklearn pipeline, pick metrics for imbalanced data, and serve a model like any microservice.

## Step 1: Create `workspace/week01/`

In Cursor terminal:

```bash
cd MCP/practical/workspace
mkdir -p week01
```

## Step 2: Train and evaluate

Create `week01/train.py` — same logic as Module 01 lab (breast cancer dataset, logistic regression pipeline, 5-fold PR-AUC, threshold 0.5 vs 0.3):

```python
import joblib
import numpy as np
from sklearn.datasets import load_breast_cancer
from sklearn.model_selection import train_test_split, cross_val_score
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import StandardScaler
from sklearn.linear_model import LogisticRegression
from sklearn.ensemble import RandomForestClassifier
from sklearn.metrics import classification_report, confusion_matrix, roc_auc_score, average_precision_score

data = load_breast_cancer()
X, y = data.data, data.target
y = 1 - y  # label 1 = malignant (class we want to catch)

X_train, X_test, y_train, y_test = train_test_split(
    X, y, test_size=0.2, stratify=y, random_state=42
)

logreg = Pipeline([
    ("scaler", StandardScaler()),
    ("clf", LogisticRegression(C=1.0, max_iter=1000)),
])
rf = RandomForestClassifier(n_estimators=300, max_depth=8, random_state=42)

for name, model in [("logreg", logreg), ("random_forest", rf)]:
    scores = cross_val_score(model, X_train, y_train, cv=5, scoring="average_precision")
    print(f"{name}: 5-fold PR-AUC mean={scores.mean():.3f} std={scores.std():.3f}")

model = logreg.fit(X_train, y_train)
proba = model.predict_proba(X_test)[:, 1]

for threshold in [0.5, 0.3]:
    pred = (proba >= threshold).astype(int)
    print(f"\nThreshold {threshold}")
    print(confusion_matrix(y_test, pred))
    print(classification_report(y_test, pred, digits=3))

print("ROC-AUC:", round(roc_auc_score(y_test, proba), 3))
print("PR-AUC :", round(average_precision_score(y_test, proba), 3))

joblib.dump({"model": model, "features": list(data.feature_names)}, "week01/model.joblib")
```

Run:

```bash
python week01/train.py
```

**Verify:** PR-AUC high on both models; at threshold 0.3 recall for malignant class increases.

## Step 3: Serve with FastAPI

Create `week01/serve.py`:

```python
import joblib
import numpy as np
from fastapi import FastAPI, HTTPException
from pydantic import BaseModel

bundle = joblib.load("week01/model.joblib")
model, features = bundle["model"], bundle["features"]
THRESHOLD = 0.3
MODEL_VERSION = "logreg-v1"

app = FastAPI()

class PredictRequest(BaseModel):
    values: list[float]

@app.get("/health")
def health():
    return {"status": "ok", "model_version": MODEL_VERSION}

@app.post("/predict")
def predict(req: PredictRequest):
    if len(req.values) != len(features):
        raise HTTPException(400, f"expected {len(features)} features")
    p = float(model.predict_proba(np.array([req.values]))[0, 1])
    return {
        "probability": p,
        "malignant": p >= THRESHOLD,
        "threshold": THRESHOLD,
        "model_version": MODEL_VERSION,
    }
```

```bash
uvicorn week01.serve:app --port 8001 --app-dir .
```

Test (use first row from sklearn in a small script or Python one-liner).

## Step 4: Neural net intuition (no full training required)

Create `week01/gradient_steps.py` — manual gradient descent on \(y = wx + b\):

```python
import numpy as np

x = np.array([1.0, 2.0, 3.0, 4.0])
y = np.array([2.1, 4.2, 5.9, 8.1])
w, b, lr = 0.0, 0.0, 0.01

for step in range(200):
    pred = w * x + b
    loss = ((pred - y) ** 2).mean()
    dw = (2 / len(x)) * ((pred - y) * x).sum()
    db = (2 / len(x)) * (pred - y).sum()
    w -= lr * dw
    b -= lr * db
    if step % 50 == 0:
        print(f"step {step} loss={loss:.4f} w={w:.3f} b={b:.3f}")
```

**Verify:** loss decreases; `w` near ~2, `b` near ~0.

## Step 5: Cursor drill

Ask Agent: *"Add pytest for week01/serve.py: health returns 200, predict rejects wrong feature count."*

Run: `pytest week01/ -q`

## Step 6: Write `week01/LEARNING-NOTES.md` (5 bullets)

- Train vs inference
- Why stratified split
- PR-AUC vs accuracy for rare positive class
- What lowering threshold does to recall/precision
- Backend analogy: model version in health check like app deployment tag

## Expert checkpoint

Explain out loud: backprop is chain rule on the loss; GPUs help because training is huge matrix multiply; overfitting = great train, poor validation.

**Next:** [Week 2: Transformers & LLMs](week-02-transformers-and-llms.md)