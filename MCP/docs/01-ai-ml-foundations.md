# Module 01: AI and ML foundations

> **Why this matters for you:** Every GenAI and agent system sits on top of ideas from classic machine learning: data splits, loss, overfitting, metrics, drift and retraining. As a tech lead you will decide when a cheap gradient-boosted model beats an expensive LLM, and you will be asked to explain these trade-offs in interviews and to stakeholders.
> **Time:** 6-8 hours | **Prerequisites:** none (start here; see [Start here](00-START-HERE.md))

## Learning goals

- After this module you can explain AI vs ML vs deep learning vs GenAI in one minute, with examples.
- After this module you can describe supervised, unsupervised, self-supervised and reinforcement learning and pick the right one for a problem.
- After this module you can explain features, labels, train/validation/test splits, data leakage, parameters vs hyperparameters, and training vs inference.
- After this module you can diagnose overfitting and underfitting and choose a fix (more data, regularization, simpler model, early stopping).
- After this module you can explain the classic algorithms (linear/logistic regression, trees, random forest, gradient boosting, k-NN, k-means, SVM, PCA) with intuition.
- After this module you can choose the right evaluation metric, especially for imbalanced data (precision, recall, F1, PR-AUC).
- After this module you can design an ML lifecycle in production: pipelines, model registry, deployment, monitoring, drift and retraining.
- After this module you can argue, with reasons, where classic ML still beats LLMs.

## The big picture

```mermaid
flowchart LR
    A["Raw data<br/>(DB, Kafka, logs)"] --> B["Labeling and<br/>feature engineering"]
    B --> C["Train / validation / test split"]
    C --> D["Training<br/>(learn parameters)"]
    D --> E["Evaluation<br/>(metrics on test set)"]
    E --> F["Model registry"]
    F --> G["Deployment<br/>(batch or real-time)"]
    G --> H["Monitoring<br/>(drift, metrics)"]
    H -->|"retrain trigger"| D
```

- **Data is the input, a model is the output.** In ML you do not write the rules; you give examples and an algorithm learns the rules.
- **Features** are the input columns; the **label** is the answer you want to predict.
- **Training** finds the best **parameters** (weights) by minimising a **loss** function on the training data.
- **Validation** data is used to tune **hyperparameters**; **test** data is used once, at the end, to estimate real-world performance.
- **Metrics** tell you if the model is good for the business, not just "accurate".
- **Deployment** turns the model into a service (real-time API) or a job (batch scoring).
- **Monitoring** catches **drift**: the world changes, the model gets stale, you retrain. This loop is what MLOps automates.

## 1. AI, ML, deep learning and GenAI

### 1.1 The four nested terms

**In one line:** AI is the goal (machines doing tasks that need intelligence), ML is one way to get there (learn from data), deep learning is a kind of ML (many-layer neural networks), and GenAI is deep learning that generates new content (text, images, code).

**Analogy:** Think of "distributed systems" (AI) > "message-driven systems" (ML) > "Kafka-based systems" (deep learning) > "Kafka Streams apps that produce new events" (GenAI). Each is a subset of the one before.

**How it works:**
1. **AI (Artificial Intelligence):** any technique that makes a computer act "smart". Includes old rule-based expert systems, search algorithms (chess engines), and ML.
2. **ML (Machine Learning):** algorithms that improve at a task by learning patterns from data instead of following hand-written rules.
3. **Deep learning (DL):** ML using neural networks with many layers. It learns its own features from raw data (pixels, text, audio).
4. **GenAI (Generative AI):** deep learning models that produce new data: LLMs (large language models) for text and code, diffusion models for images.

**Example:**
- Rule-based AI: `if amount > 10000 and country != home_country then flag_fraud`.
- Classic ML: a gradient-boosted tree trained on 2 million past transactions with 40 features predicts fraud probability 0.87.
- Deep learning: a CNN (convolutional neural network) reads a photo of a cheque and extracts the amount.
- GenAI: an LLM writes the email explaining to the customer why their card was blocked.

**In production:**
- Most real companies run all four side by side. A bank may use rules for hard compliance limits, gradient boosting for fraud scores, a CNN for document OCR, and an LLM for customer support.
- In interviews, avoid saying "AI" when you mean "LLM". Precise language signals seniority.

### 1.2 Traditional programming vs machine learning

**In one line:** In traditional programming you write rules and the computer produces answers; in ML you give data and answers and the computer produces the rules (the model).

**Analogy:** Traditional code is like writing a Spring `@Service` with explicit `if/else` logic. ML is like having the service infer its own `if/else` tree from millions of past request/response logs.

**How it works:**
1. Traditional: `rules + data -> program -> answers`.
2. ML training: `data + answers (labels) -> learning algorithm -> model (learned rules)`.
3. ML inference: `new data -> model -> predicted answers`.

**Example:** Spam detection.
- Rules approach: maintain a list of 500 bad words and sender domains. Spammers change words every week, and the list rots.
- ML approach: train on 1 million emails labelled spam/not-spam. The model learns that combinations like "urgent" + unknown sender + many links + mismatched reply-to are spammy. Retrain weekly on new labelled data.

**In production:**
- Use rules when logic is simple, stable, explainable and must be exact (tax rules, access control).
- Use ML when patterns are complex, fuzzy, change over time, or there are too many to write by hand (fraud, recommendations, image recognition).
- A common pattern is **rules + model**: rules for hard constraints, model for the gray zone, with rules overriding the model.

## 2. Types of learning

### 2.1 Supervised learning

**In one line:** Learn a mapping from inputs to known outputs using labelled examples.

**Analogy:** Like a unit test suite: each example has an input and an expected output, and the model is "fitted" until it passes as many as possible.

**How it works:**
1. Collect examples `(x, y)` where `x` is the features and `y` is the label.
2. Choose a model family (for example logistic regression).
3. Training adjusts parameters so predictions `y_hat` get close to `y` (minimise loss).
4. At inference, give new `x`, get `y_hat`.

Two main kinds:
- **Classification:** `y` is a category. Binary (fraud / not fraud) or multi-class (cat / dog / bird).
- **Regression:** `y` is a number (house price, delivery time in minutes).

**Example:**
- Classification: predict whether a customer will churn next month (yes/no) from features like `tenure_months=4`, `support_tickets_30d=3`, `plan=basic`.
- Regression: predict order delivery time = 37 minutes from `distance_km=5.2`, `hour=19`, `restaurant_prep_avg=12`.

**In production:**
- The hardest part is usually getting good labels, not training. Labels may come late (chargebacks arrive 30-90 days after a fraudulent transaction).
- Most business ML (fraud, churn, credit risk, ETA, demand) is supervised.

### 2.2 Unsupervised learning

**In one line:** Find structure in data that has no labels.

**Analogy:** Like running `GROUP BY` without knowing which column to group on; the algorithm discovers natural groups.

**How it works:**
1. **Clustering:** group similar items together (k-means, DBSCAN, hierarchical clustering).
2. **Dimensionality reduction:** compress many features into a few while keeping most information (PCA, t-SNE, UMAP).
3. **Anomaly detection:** find points that do not fit any normal pattern (Isolation Forest, autoencoders).

**Example:** An e-commerce site has 5 million customers and no segments. k-means with k=5 on features (orders per month, average basket value, discount usage) finds groups such as "bargain hunters", "loyal high spenders", "one-time buyers". Marketing now targets each group differently.

**In production:**
- Clusters need human interpretation; the algorithm does not name them.
- Anomaly detection is widely used for infrastructure monitoring and fraud when labels are rare.
- Dimensionality reduction is often a preprocessing step, or used to visualise embeddings in 2D.

### 2.3 Self-supervised learning

**In one line:** Create labels automatically from the data itself, so you can train on huge unlabelled datasets.

**Analogy:** Like generating test cases from production logs: you hide part of a real request and check whether the system can reconstruct it.

**How it works:**
1. Take unlabelled data (for example, all of Wikipedia).
2. Hide or transform part of it: mask a word, or hide the next word.
3. Train the model to predict the hidden part. The "label" is the original data.
4. The model learns general knowledge of language, which you can then reuse for many tasks.

**Example:** The sentence "The cat sat on the ___." The model must predict "mat". GPT-style models are trained on next-token prediction; BERT-style models on masked word prediction. No human labels were needed.

**In production:**
- This is how all modern LLMs and embedding models are pretrained. It is the reason GenAI scaled: the internet is a nearly unlimited source of self-labelled data.
- You almost never do self-supervised pretraining yourself; you consume pretrained models. See [Module 03](03-nlp-embeddings-and-transformers.md) and [Module 04](04-large-language-models.md).

### 2.4 Reinforcement learning (RL)

**In one line:** An agent learns by taking actions in an environment and receiving rewards or penalties, aiming to maximise total reward over time.

**Analogy:** Like an auto-scaler that tries different scaling decisions and learns from the cost and latency outcome which actions pay off.

**How it works:**
1. The **agent** sees a **state** (for example, the game board).
2. It chooses an **action** according to its **policy**.
3. The **environment** returns a new state and a **reward** (+1 win, -1 loss, or small step rewards).
4. Over many episodes, the agent updates its policy to get more reward. It must balance **exploration** (try new actions) and **exploitation** (use what works).

**Example:** AlphaGo learned to play Go partly by playing against itself. Recommendation systems can use bandit algorithms (a simple form of RL) to choose which banner to show and learn from clicks.

**In production:**
- Full RL is rare in typical backend products because it needs a safe environment to explore and a clear reward.
- RL matters a lot for LLMs: **RLHF** (reinforcement learning from human feedback) and related methods tune models to follow instructions and be helpful. Covered in [Module 04](04-large-language-models.md).
- Multi-armed bandits are the practical RL most product teams use (A/B testing that adapts traffic automatically).

## 3. Data: features, labels, splits and leakage

### 3.1 Features, labels and datasets

**In one line:** A dataset is a table where each row is an example, feature columns are inputs, and the label column is what you predict.

**Analogy:** A feature vector is like a DTO (data transfer object) passed to a function; the label is the expected return value in a test.

**How it works:**
1. **Example / sample / row:** one entity at one point in time (one transaction, one user-day).
2. **Feature:** a measurable property (`amount`, `merchant_category`, `hour_of_day`, `txn_count_last_1h`).
3. **Label / target:** the ground truth (`is_fraud = 1`).
4. **Feature vector:** the numeric array the model actually sees, for example `[120.50, 5411, 23, 7]`.

**Example:**

```text
txn_id | amount | merchant_cat | hour | txn_count_1h | country_mismatch | is_fraud
1001   | 25.00  | grocery      | 10   | 1            | 0                | 0
1002   | 980.00 | electronics  | 3    | 6            | 1                | 1
1003   | 12.40  | coffee       | 8    | 2            | 0                | 0
```

**In production:**
- Features often come from many systems: OLTP database, Kafka event streams, third-party APIs. Joining them correctly "as of" the prediction time is the real engineering work.
- Document every feature: source, freshness, owner. Undocumented features break silently.

### 3.2 Train, validation and test split

**In one line:** Split data into three parts: train to learn, validation to tune choices, test to get an honest final score.

**Analogy:** Train is your dev environment, validation is staging, test is a production canary you look at only once before release.

**How it works:**
1. **Training set (typically 60-80%):** the model learns parameters here.
2. **Validation set (10-20%):** you compare models and tune hyperparameters here.
3. **Test set (10-20%):** used once at the end. If you tune on it, it stops being honest.
4. Use **stratified** splits for classification so class ratios stay the same in each split.
5. For time-based data, split **by time**: train on Jan-Sep, validate on Oct, test on Nov. Never train on the future.

**Example:** 100,000 transactions, 1% fraud. A random 80/10/10 split gives 80,000 train (about 800 fraud), 10,000 validation (about 100 fraud), 10,000 test (about 100 fraud). Stratification guarantees these counts rather than leaving them to luck.

**In production:**
- Time-based splits are almost always right for business data because the model will be used on future data.
- Keep a frozen "golden" test set to compare model versions fairly over months.

### 3.3 Data leakage

**In one line:** Leakage happens when training data contains information that will not be available at prediction time, so the model looks great offline and fails in production.

**Analogy:** Like a load test that hits a warm cache that will not exist in production: numbers look amazing, reality does not.

**How it works:**
1. **Target leakage:** a feature is derived from the label. Example: `chargeback_filed` used to predict fraud. A chargeback only exists after fraud is confirmed.
2. **Temporal leakage:** using future data. Example: computing "average spend over the whole month" for a transaction on the 3rd.
3. **Train-test contamination:** the same customer appears in train and test, or you fit a scaler on the full dataset before splitting.
4. **Duplicates:** near-identical rows in both train and test.

**Example:** A churn model reaches 99% accuracy. Investigation shows the feature `account_closed_date_is_null` is basically the label. Remove it, accuracy drops to 81%, which is the real number.

**In production:**
- Rule of thumb: if offline results look too good to be true, suspect leakage first.
- Use **point-in-time correct** joins (feature stores do this) so each training row only sees feature values that existed at that row's timestamp.
- Fit preprocessing (scalers, encoders) only on training data, then apply to validation and test. scikit-learn `Pipeline` helps enforce this.

## 4. Models, parameters, training and inference

### 4.1 Model, parameters and hyperparameters

**In one line:** A model is a function with adjustable numbers; **parameters** are learned from data, **hyperparameters** are set by you before training.

**Analogy:** Parameters are like the data in a cache that fills itself from traffic. Hyperparameters are the cache config you choose: TTL, max size, eviction policy.

**How it works:**
1. Model family: for example linear regression `y = w1*x1 + w2*x2 + b`.
2. Parameters: `w1`, `w2`, `b`. Training finds their values.
3. Hyperparameters: learning rate, number of trees, tree depth, regularization strength, number of clusters `k`.
4. You tune hyperparameters by training many models and comparing them on the validation set (grid search, random search, Bayesian optimisation).

**Example:** A random forest with `n_estimators=300`, `max_depth=12` (hyperparameters). After training, it holds thousands of split thresholds such as `amount > 512.3` (parameters).
- A linear model with 10 features has 11 parameters. A modern LLM has billions of parameters.

**In production:**
- Log hyperparameters with every training run (MLflow or similar) so you can reproduce a model.
- The model artifact (the saved parameters) is what you deploy, like a built JAR.

### 4.2 Training vs inference

**In one line:** Training is the expensive, offline process of learning parameters; inference is using the trained model to make predictions on new data.

**Analogy:** Training is compiling and building the artifact in CI; inference is the artifact serving requests in production.

**How it works:**
1. **Training:** loop over data, compute predictions, compute loss, update parameters. Runs minutes to weeks. Needs lots of compute.
2. **Inference:** load the fixed parameters, run one forward computation per request. Must be fast and cheap.
3. Training happens periodically (daily, weekly). Inference happens on every request.

**Example:** A fraud model trains nightly on 50 million rows in 40 minutes on a CPU cluster. In production it scores each card swipe in about 5 ms inside a payment API.

**In production:**
- The two have different SLAs, hardware and teams. Training cares about throughput and cost; inference cares about latency, availability and cost per request.
- **Training-serving skew:** if features are computed differently in training (Python/Spark) and serving (Java), predictions silently degrade. Share feature logic or use a feature store.

### 4.3 Loss functions (intro)

**In one line:** A loss function is a single number that says how wrong the model's predictions are; training tries to make it small.

**Analogy:** Like an SLO error budget: one number that summarises how far you are from where you want to be.

**How it works:**
1. For each example, compare prediction `y_hat` to truth `y`.
2. Combine errors into one number (usually the average).
3. An optimiser changes parameters to reduce this number.

Common losses:
- **MSE (mean squared error)** for regression: `mean((y - y_hat)^2)`. Punishes big errors heavily.
- **MAE (mean absolute error)** for regression: `mean(|y - y_hat|)`. More robust to outliers.
- **Log loss / binary cross-entropy** for classification: `-(y*log(p) + (1-y)*log(1-p))`. Punishes confident wrong answers.

**Example:** True delivery times `[30, 40, 50]`, predictions `[32, 37, 60]`.
- Errors: `[-2, 3, -10]`.
- MAE = (2 + 3 + 10) / 3 = 5.0 minutes.
- MSE = (4 + 9 + 100) / 3 = 37.67. The 10-minute error dominates.
- For classification: true fraud `y=1`, model says `p=0.9`: loss = `-log(0.9)` = 0.105. If `p=0.1`: loss = `-log(0.1)` = 2.303. Confident and wrong costs about 22 times more.

**In production:**
- The loss you train on is not always the metric the business cares about. You train on log loss but report precision at a fixed alert budget.
- Custom losses can encode business cost, for example weighting a missed fraud 50 times more than a false alarm.

## 5. Overfitting, underfitting and regularization

### 5.1 Overfitting and underfitting

**In one line:** Underfitting means the model is too simple to capture the pattern; overfitting means it memorised the training data, including noise, and fails on new data.

**Analogy:** Overfitting is like a test suite tuned so tightly to one dataset that any new input breaks it. Underfitting is like a service that returns the same default response to everyone.

**How it works:**
1. Watch training error and validation error.
2. **Underfitting:** both training and validation error are high. The model cannot learn the pattern.
3. **Good fit:** both are low and close to each other.
4. **Overfitting:** training error is very low, validation error is much higher. The gap is the warning sign.

**Example:**
- Underfit: linear model for house prices with only `square_feet`. Train RMSE 85k, validation RMSE 87k.
- Overfit: decision tree with unlimited depth. Train RMSE 2k (it memorised every house), validation RMSE 95k.
- Good: gradient boosting with tuned depth. Train RMSE 28k, validation RMSE 33k.

**In production:**
- Fixes for underfitting: more features, more complex model, train longer, less regularization.
- Fixes for overfitting: more data, simpler model, regularization, early stopping, feature selection, data augmentation.
- Overfitting to the validation set also happens when you try hundreds of experiments; that is why the test set is held back.

### 5.2 Bias-variance trade-off

**In one line:** Total error comes from **bias** (wrong assumptions, too simple) and **variance** (too sensitive to the specific training data), and reducing one often increases the other.

**Analogy:** Bias is a clock that is always 5 minutes slow (consistent but wrong). Variance is a clock that is right on average but jumps around randomly by plus or minus 10 minutes.

**How it works:**
1. **High bias:** model is too rigid (a straight line through curved data). Underfits.
2. **High variance:** model changes a lot if you train on slightly different data (a deep unpruned tree). Overfits.
3. Expected error = bias^2 + variance + irreducible noise.
4. The goal is the sweet spot of model complexity where the sum is lowest.

**Example:** Train a deep decision tree on five different random 80% samples of the same data. You get five very different trees and predictions that vary widely: high variance. A random forest averages 300 such trees and the variance drops sharply, which is why random forests usually beat a single tree.

**In production:**
- **Ensembles** reduce variance (bagging, random forest) or bias (boosting).
- Deep learning complicates the classic U-curve (very large models with lots of data can generalise well, sometimes called "double descent"), but the trade-off is still the right mental model for interviews.

### 5.3 Regularization

**In one line:** Regularization adds a penalty or constraint that discourages the model from becoming too complex, to reduce overfitting.

**Analogy:** Like rate limiting or quotas: you constrain the system so one noisy client (noisy feature) cannot dominate.

**How it works:**
1. **L2 regularization (Ridge, weight decay):** add `lambda * sum(w^2)` to the loss. Pushes all weights to be small. Keeps every feature but shrinks them.
2. **L1 regularization (Lasso):** add `lambda * sum(|w|)` to the loss. Pushes many weights to exactly zero, so it also does feature selection.
3. **Elastic Net:** a mix of L1 and L2.
4. **Dropout (neural networks):** randomly switch off a fraction (for example 20-50%) of neurons during each training step so the network cannot rely on any single neuron. See [Module 02](02-neural-networks-and-deep-learning.md).
5. **Early stopping:** stop training when validation loss stops improving for N rounds (patience).
6. Tree-specific: limit `max_depth`, require `min_samples_leaf`, subsample rows and columns.

**Example:** A linear model with 200 features, many useless. With L1 (`alpha=0.01`), 160 weights become exactly 0 and validation error improves from 0.42 to 0.36 log loss. With gradient boosting, early stopping stops at round 420 of a planned 2000 because validation loss has not improved for 50 rounds.

**In production:**
- `lambda` (or `alpha`, `C` in scikit-learn where `C = 1/lambda`) is a hyperparameter tuned on validation data.
- L1 is useful when features cost money to compute or fetch: zero weight means you can stop computing it.
- Early stopping is near-universal for boosting and neural nets; it also saves compute.

### 5.4 Cross-validation

**In one line:** Cross-validation trains and evaluates the model several times on different splits of the data and averages the scores, giving a more reliable estimate than one split.

**Analogy:** Like running a load test five times with different traffic samples instead of trusting a single run.

**How it works (k-fold):**
1. Split training data into k equal parts (folds), commonly k=5 or 10.
2. For each fold i: train on the other k-1 folds, evaluate on fold i.
3. Average the k scores; also look at the standard deviation.
4. **Stratified k-fold** keeps class ratios in each fold. **Time series split** always validates on later data than it trains on. **Group k-fold** keeps all rows of one customer in the same fold.

**Example:** 5-fold CV for a churn model gives F1 scores `[0.71, 0.74, 0.69, 0.73, 0.72]`. Mean 0.718, std about 0.019. A competing model gets mean 0.722 with std 0.04: the difference is within noise, so pick the simpler, cheaper one.

**In production:**
- Use CV for small and medium data. With very large data (millions of rows) a single well-designed time-based split is usually enough and much cheaper.
- Never use plain shuffled k-fold on time series; it leaks the future.

## 6. Classic algorithms with intuition

### 6.1 Linear regression

**In one line:** Predict a number as a weighted sum of features plus a bias: `y_hat = w1*x1 + w2*x2 + ... + b`.

**Analogy:** Like a pricing formula in config: base price plus per-unit costs.

**How it works:**
1. Start with random or zero weights.
2. Minimise MSE between predictions and true values (closed-form solution or gradient descent).
3. Each weight tells you how much `y` changes for a one-unit change in that feature (holding others fixed).

**Example:** House price = `150 * square_feet + 10000 * bedrooms + 50000`. A 1,200 sq ft, 3-bedroom house: `180000 + 30000 + 50000 = 260,000`.

**In production:**
- Fast, interpretable, a strong baseline. Always train a linear baseline before something fancy.
- Assumes roughly linear relationships; needs feature engineering (logs, interactions) for non-linear patterns. Sensitive to outliers and feature scale (when regularized).

### 6.2 Logistic regression

**In one line:** A linear model for classification: compute a weighted sum, then squash it through the **sigmoid** function to get a probability between 0 and 1.

**Analogy:** Like a risk score that is summed from weighted signals and then mapped to a 0-100% likelihood.

**How it works:**
1. `z = w . x + b` (a dot product, any real number).
2. `p = sigmoid(z) = 1 / (1 + e^-z)`.
3. Train by minimising log loss.
4. Predict class 1 if `p > threshold` (default 0.5, but you should tune it).

**Example:** For a transaction, `z = 0.002*amount + 1.5*country_mismatch + 0.3*txn_count_1h - 4`. With amount=900, mismatch=1, count=5: `z = 1.8 + 1.5 + 1.5 - 4 = 0.8`. `p = 1/(1+e^-0.8)` = about 0.69. With threshold 0.5, flag it.

**In production:**
- Still very common in credit scoring and ads because it is fast, stable, and explainable (regulators like coefficients).
- Outputs reasonably calibrated probabilities, useful when downstream logic needs real probabilities.

### 6.3 Decision trees

**In one line:** A tree of if/else questions on features that ends in a prediction at each leaf.

**Analogy:** Literally a nested `if/else` block, but learned from data.

**How it works:**
1. At each node, try splits like `amount > 500` on every feature.
2. Pick the split that best separates the labels (measured by Gini impurity or entropy for classification, variance reduction for regression).
3. Repeat recursively until a stopping rule (max depth, min samples per leaf).
4. Prediction = majority class (or mean value) of training rows in the leaf.

**Example:**

```text
if country_mismatch == 1:
    if amount > 500:  -> fraud (82% of 1,200 training rows were fraud)
    else:             -> not fraud (9%)
else:
    if txn_count_1h > 8: -> fraud (61%)
    else:                -> not fraud (0.3%)
```

**In production:**
- Easy to explain, handle mixed feature types, no scaling needed.
- A single deep tree overfits badly (high variance). In practice you use ensembles of trees.

### 6.4 Random forest

**In one line:** Train many decision trees on random subsets of rows and features, then average their votes.

**Analogy:** Like asking 300 independent reviewers rather than one: individual mistakes cancel out.

**How it works:**
1. **Bagging (bootstrap aggregating):** each tree trains on a random sample of rows drawn with replacement.
2. Each split considers only a random subset of features (for example sqrt of the feature count), so trees are different from each other.
3. Prediction: majority vote (classification) or average (regression).
4. Trees are independent, so training parallelises easily.

**Example:** 300 trees; 210 vote fraud, 90 vote not fraud. Predicted fraud probability = 0.70.

**In production:**
- Strong default with little tuning; robust to noisy features.
- Models can be large (hundreds of deep trees = hundreds of MB) and slower at inference than boosting with shallow trees. Watch memory and latency.

### 6.5 Gradient boosting (XGBoost, LightGBM, CatBoost)

**In one line:** Build trees one after another, where each new small tree corrects the errors of the trees so far.

**Analogy:** Like iterative bug fixing: each release targets the failures left by the previous one.

**How it works:**
1. Start with a simple prediction (for example the average).
2. Compute errors (more precisely, gradients of the loss) for every training row.
3. Fit a small tree (depth 3-8) to predict those errors.
4. Add it to the ensemble with a small weight (learning rate, for example 0.05).
5. Repeat for hundreds or thousands of rounds, with early stopping on validation data.

**Example:** House price. Start with mean 300k. Tree 1 learns "big houses are underpredicted by about 80k". Tree 2 learns "houses near the station are underpredicted by about 20k". After 500 trees the error is much smaller.

**In production:**
- Gradient boosted trees (GBDT) are the usual winner on **tabular data** (rows and columns from databases). Many winning Kaggle solutions on tabular data use XGBoost, LightGBM or CatBoost.
- Fast inference (often sub-millisecond to a few ms per row on CPU), handles missing values, gives feature importance.
- Key hyperparameters: number of trees, learning rate, max depth, subsample, column sample, min child weight. Always use early stopping.
- CatBoost handles categorical features natively; LightGBM is very fast on large data.

### 6.6 k-nearest neighbours (k-NN)

**In one line:** To classify a new point, find the k most similar training points and take a vote.

**Analogy:** "Customers who look like you bought X" based on lookup, not on a trained formula.

**How it works:**
1. Store all training data (no real training step: "lazy learner").
2. For a new point, compute distance to all points (Euclidean or cosine).
3. Take the k nearest (for example k=5).
4. Majority vote or average.

**Example:** A new customer with (age 31, spend 1,200/month). The 5 nearest customers: 4 churned, 1 stayed. Predict churn with 0.8.

**In production:**
- Inference is expensive with large data because you compare against everything, unless you use an index. This is exactly the problem **vector databases** and ANN (approximate nearest neighbour) indexes solve for embeddings. See [Module 06](06-embeddings-and-vector-databases.md).
- Requires feature scaling, otherwise large-range features dominate distance.

### 6.7 k-means clustering

**In one line:** Partition data into k clusters by repeatedly assigning points to the nearest centre and moving each centre to the mean of its points.

**Analogy:** Like placing k warehouses to minimise distance to customers, then repositioning them iteratively.

**How it works:**
1. Pick k initial centres (k-means++ chooses them smartly).
2. Assign each point to its nearest centre.
3. Move each centre to the mean of its assigned points.
4. Repeat steps 2-3 until assignments stop changing.
5. Choose k with the elbow method (plot within-cluster error vs k) or silhouette score.

**Example:** 10,000 customers with (orders/month, avg basket). k=3 gives centres roughly (0.5, 20), (3, 45), (8, 120): occasional, regular, and power buyers.

**In production:**
- Assumes roughly round, similar-size clusters; struggles with odd shapes (use DBSCAN or HDBSCAN then).
- Used in vector search too: IVF indexes cluster vectors with k-means so search only looks inside the nearest clusters.

### 6.8 Support vector machines (SVM), briefly

**In one line:** Find the boundary that separates classes with the widest possible margin.

**Analogy:** Like drawing the widest possible road between two neighbourhoods so no house sits on the road.

**How it works:**
1. Find the hyperplane that maximises the distance to the nearest points of each class (the support vectors).
2. A soft margin (`C` hyperparameter) allows some mistakes to avoid overfitting.
3. The **kernel trick** (RBF, polynomial) lets SVM learn non-linear boundaries by implicitly mapping data to higher dimensions.

**Example:** Text classification with TF-IDF features (thousands of sparse dimensions) was a classic SVM use case before deep learning.

**In production:**
- Less common today; kernel SVMs scale poorly beyond a few hundred thousand rows. Linear SVMs remain a good fast baseline for sparse text.
- Know it for interviews: margin, support vectors, kernel trick, `C`.

### 6.9 PCA (principal component analysis)

**In one line:** Rotate the data to new axes (principal components) ordered by how much variance they capture, then keep only the top few.

**Analogy:** Like compressing logs by keeping only the fields that actually vary and carry information.

**How it works:**
1. Standardise features (mean 0, std 1).
2. Compute directions of maximum variance (eigenvectors of the covariance matrix, or via SVD).
3. Project data onto the top k directions.
4. Check "explained variance ratio" to choose k (for example keep 95% of variance).

**Example:** 100 sensor features. The first 10 principal components explain 92% of the variance. You train on 10 features instead of 100: faster, less noise.

**In production:**
- Used for compression, denoising, visualisation (2D plots), and speeding up downstream models.
- Components are linear mixes of features, so they are hard to explain to business users.
- Also used to reduce embedding dimensions, though modern embedding models often support shortening directly.

### 6.10 Quick algorithm chooser

| Problem | Good first choice | Why |
|---------|-------------------|-----|
| Tabular classification/regression | Gradient boosting (LightGBM/XGBoost) | Best accuracy on tabular, fast |
| Need simple and explainable | Logistic/linear regression | Coefficients, regulator friendly |
| Quick robust baseline | Random forest | Little tuning |
| Find customer segments | k-means | Simple, scalable |
| Compress features / visualise | PCA (or UMAP for visuals) | Fast, standard |
| Similarity lookup | k-NN with ANN index | Basis of vector search |
| Images, audio, raw text | Deep learning | Learns features from raw data |

## 7. Evaluation metrics

### 7.1 Confusion matrix

**In one line:** A 2x2 table of correct and incorrect predictions for each class, from which most classification metrics are derived.

**Analogy:** Like an alerting system review: real incidents you caught, real incidents you missed, false pages, and quiet nights correctly left alone.

**How it works:**
- **TP (true positive):** predicted fraud, was fraud.
- **FP (false positive):** predicted fraud, was legit (false alarm).
- **FN (false negative):** predicted legit, was fraud (missed).
- **TN (true negative):** predicted legit, was legit.

**Example:** 10,000 transactions, 100 are fraud. The model flags 150.

```text
                 Predicted fraud   Predicted legit
Actual fraud        TP = 80           FN = 20
Actual legit        FP = 70           TN = 9,830
```

We will reuse these numbers below.

**In production:**
- Put a cost on each cell: FN = lost money (average fraud 400), FP = customer friction and analyst time (cost 5). This turns metric debates into business decisions.

### 7.2 Accuracy, precision, recall, F1

**In one line:** Accuracy is overall correctness; precision is "of what I flagged, how much was right"; recall is "of all real positives, how many did I catch"; F1 balances precision and recall.

**Analogy:** Precision = how many of your pager alerts were real incidents. Recall = how many real incidents triggered an alert.

**How it works (using the matrix above):**
1. **Accuracy** = (TP + TN) / total = (80 + 9,830) / 10,000 = **99.1%**.
2. **Precision** = TP / (TP + FP) = 80 / 150 = **53.3%**.
3. **Recall** (sensitivity, true positive rate) = TP / (TP + FN) = 80 / 100 = **80%**.
4. **F1** = 2 * P * R / (P + R) = 2 * 0.533 * 0.8 / 1.333 = **0.64**.
5. **Specificity** = TN / (TN + FP) = 9,830 / 9,900 = 99.3%.

**Example of the accuracy trap:** A model that predicts "legit" for everything gets 9,900 / 10,000 = **99% accuracy** and catches zero fraud. Accuracy is useless with imbalanced classes.

**In production:**
- High precision matters when false alarms are expensive (blocking a good customer's card, auto-banning users).
- High recall matters when misses are expensive (cancer screening, fraud, security threats).
- Precision and recall trade off through the **threshold**. Raising the threshold from 0.5 to 0.8 usually increases precision and lowers recall.
- Teams often fix one by capacity: "analysts can review 500 alerts/day, so maximise recall at 500 alerts" (precision@k / recall@k).

### 7.3 ROC-AUC and PR-AUC

**In one line:** Both summarise performance across all thresholds; ROC-AUC measures how well the model ranks positives above negatives, PR-AUC focuses on the positive class and is more informative when positives are rare.

**Analogy:** Instead of judging a load balancer at one config, you sweep all configs and measure the area under the quality curve.

**How it works:**
1. **ROC curve:** plot true positive rate (recall) vs false positive rate (FP / (FP + TN)) for every threshold.
2. **ROC-AUC:** area under it. 0.5 = random, 1.0 = perfect. It equals the probability that a random positive gets a higher score than a random negative.
3. **PR curve:** plot precision vs recall for every threshold.
4. **PR-AUC (average precision):** area under it. A random model scores about the positive rate (for 1% fraud, about 0.01).

**Example:** With 1% fraud, a model can have ROC-AUC 0.95 but PR-AUC only 0.40, because the false positive rate stays tiny even with thousands of false alarms (there are so many negatives). PR-AUC shows that half or more of the alerts may still be wrong at useful recall levels.

**In production:**
- Use ROC-AUC to compare ranking quality when classes are roughly balanced.
- Use PR-AUC (plus precision at your operating threshold) for imbalanced problems: fraud, anomaly detection, rare disease.
- AUC is threshold-free; you still need to choose a threshold for deployment, based on costs or capacity.

### 7.4 Regression metrics: MAE, RMSE, MAPE, R^2

**In one line:** MAE is the average absolute error, RMSE is the square root of the average squared error (punishes big errors), MAPE is percentage error, R^2 is the fraction of variance explained.

**Analogy:** MAE is like average latency; RMSE behaves more like a metric that reacts strongly to tail latency.

**How it works:**
1. **MAE** = `mean(|y - y_hat|)`. Same units as the target. Easy to explain.
2. **RMSE** = `sqrt(mean((y - y_hat)^2))`. Same units, but large errors weigh more.
3. **MAPE** = `mean(|y - y_hat| / |y|) * 100%`. Breaks when `y` is near 0.
4. **R^2** = `1 - SS_res / SS_tot`. 1.0 is perfect, 0 means no better than predicting the mean.

**Example:** Delivery errors in minutes: `[2, 3, 10]`. MAE = 5.0. RMSE = sqrt((4 + 9 + 100) / 3) = sqrt(37.67) = 6.14. RMSE > MAE signals at least one big error.

**In production:**
- Use MAE when all errors cost about the same per unit; RMSE when big misses are especially bad (promising 20 min and arriving in 60).
- For forecasting, also track bias (are we consistently over or under?) because inventory planning cares about direction.

### 7.5 Which metric when

| Situation | Primary metric |
|-----------|----------------|
| Balanced classes, all errors equal cost | Accuracy, F1 |
| Rare positives (fraud, anomalies) | PR-AUC, precision@k, recall at fixed FP budget |
| Ranking quality, balanced-ish | ROC-AUC |
| False alarms very costly | Precision (at chosen threshold) |
| Misses very costly | Recall |
| Need real probabilities | Log loss, calibration curve |
| Regression, explainable | MAE |
| Regression, big errors hurt | RMSE |
| Search / recommendations | NDCG, MRR, recall@k (see [Module 07](07-rag-retrieval-augmented-generation.md)) |

### 7.6 Handling imbalanced data

**In one line:** When one class is rare (for example 0.1% fraud), use the right metrics, adjust the threshold, and optionally reweight or resample the training data.

**Analogy:** Like monitoring rare but critical errors: you would not judge your alerting by "99.9% of requests were fine".

**How it works:**
1. **Metrics first:** PR-AUC, recall, precision at threshold. Never accuracy alone.
2. **Class weights:** tell the loss that a positive counts more (`class_weight="balanced"` in scikit-learn, `scale_pos_weight` in XGBoost).
3. **Resampling:** undersample the majority class, or oversample the minority (SMOTE creates synthetic minority examples). Apply only to the training set.
4. **Threshold tuning:** choose the threshold on validation data using business costs.
5. **Calibration:** if you resample, predicted probabilities shift; recalibrate (Platt scaling, isotonic regression) if you need true probabilities.

**Example:** 0.2% fraud rate. With `scale_pos_weight=499` (ratio of negatives to positives), recall at 1% FPR rises from 0.45 to 0.62 on validation.

**In production:**
- Labels for the rare class are often delayed and noisy. Invest in labeling pipelines (chargeback feeds, analyst decisions).
- Monitor positive rate in production; a sudden change can mean fraud attack or broken features.

## 8. Feature engineering, normalization and encoding

### 8.1 Feature engineering

**In one line:** Transform raw data into inputs that make patterns easy for the model to learn.

**Analogy:** Like building a materialised view or read model optimised for a specific query.

**How it works:**
1. **Aggregations:** `txn_count_last_1h`, `avg_amount_30d`, `distinct_merchants_7d`.
2. **Ratios and differences:** `amount / avg_amount_30d` (this purchase is 12x normal).
3. **Time features:** hour of day, day of week, is_holiday, time since last login.
4. **Text features:** length, keyword flags, TF-IDF, or embeddings.
5. **Domain knowledge:** `country_mismatch`, `is_new_device`.

**Example:** Raw `amount=900` is ambiguous. `amount / avg_amount_30d = 15.0` plus `is_new_device=1` is a strong fraud signal.

**In production:**
- On tabular problems, good features usually matter more than the choice of algorithm.
- Real-time aggregates (count in the last 5 minutes) need streaming infrastructure (Kafka + Flink / Kafka Streams) and a low-latency store (Redis). This is where backend engineers add huge value.

### 8.2 Normalization and scaling

**In one line:** Put numeric features on comparable scales so distance-based and gradient-based models behave well.

**Analogy:** Like normalising currencies to USD before comparing prices.

**How it works:**
1. **Standardisation (z-score):** `(x - mean) / std`. Mean 0, std 1.
2. **Min-max scaling:** `(x - min) / (max - min)`. Range 0 to 1. Sensitive to outliers.
3. **Log transform:** `log(1 + x)` for skewed values like income or amounts.
4. **Robust scaling:** uses median and IQR (interquartile range); handles outliers.

**Example:** `age` ranges 18-90, `income` ranges 10,000-500,000. Without scaling, k-NN distance is driven almost only by income. After standardisation both contribute.

**In production:**
- Needed for: linear/logistic regression with regularization, k-NN, k-means, SVM, PCA, neural networks.
- Not needed for: tree-based models (they split on thresholds).
- Save the scaler's mean and std with the model and apply the same values at serving time. Recomputing them at serving is a classic skew bug.

### 8.3 Encoding categorical features

**In one line:** Convert categories (strings) into numbers the model can use.

**Analogy:** Like mapping enum values to codes, but choosing a mapping that does not invent a fake order.

**How it works:**
1. **One-hot encoding:** one binary column per category. `color=red` becomes `[1, 0, 0]`. Good for low cardinality (under about 50 values).
2. **Ordinal encoding:** map to integers when there is a real order (`small=0, medium=1, large=2`).
3. **Target encoding:** replace a category with the average label for that category (`merchant_id -> fraud rate 0.03`). Powerful for high cardinality but leaks unless computed out-of-fold.
4. **Hashing trick:** hash category to one of N buckets. Fixed memory, some collisions.
5. **Learned embeddings:** a dense vector per category learned by a neural net (common for user IDs and item IDs in recommenders).

**Example:** `merchant_id` has 2 million values. One-hot would create 2 million columns. Target encoding or embeddings compress it into 1 or 16 numbers.

**In production:**
- Plan for **unseen categories** at serving time (new merchant). Map to an "unknown" bucket.
- Missing values: impute (median, constant) and add an `is_missing` flag; missingness itself is often predictive.

## 9. The ML lifecycle in production

### 9.1 End-to-end lifecycle

**In one line:** Production ML is a loop: collect data, label, build features, train, evaluate, register, deploy, monitor, and retrain.

**Analogy:** It is CI/CD where the "source code" includes data, and the build can go stale even if no one changes the code.

**How it works:**
1. **Problem framing:** define the business goal, the prediction target, the metric and the decision it drives. "Reduce fraud losses by 20% with at most 1% of customers falsely blocked."
2. **Data collection:** from OLTP databases, event streams (Kafka), data lake/warehouse.
3. **Labeling:** from business outcomes (chargebacks, churn), human annotators, or rules. Track label quality.
4. **Feature pipeline:** batch (Spark, SQL) and streaming (Flink, Kafka Streams) computations, ideally in a feature store.
5. **Training pipeline:** reproducible job (Airflow, Kubeflow, SageMaker Pipelines, Vertex AI Pipelines) that pulls a dataset snapshot, trains, evaluates, logs everything.
6. **Evaluation and validation gates:** compare against the current production model on the golden test set, check fairness and slices (new users, each country).
7. **Model registry:** versioned store of model artifacts with metadata (data version, code commit, metrics, stage: staging/production). MLflow Model Registry, SageMaker Model Registry, Vertex AI Model Registry.
8. **Deployment:** shadow mode, canary, A/B test, then full rollout.
9. **Monitoring:** service health (latency, errors), data quality, drift, prediction distribution, and business KPIs once labels arrive.
10. **Retraining:** on schedule (weekly) or triggered by drift/performance drops.

**Example:** A churn model: weekly Airflow DAG builds features from the warehouse, trains LightGBM, compares AUC to production (must be within 0.005 or better), registers v37, deploys to a batch job that scores 3 million customers every Monday and writes scores to a CRM table.

**In production:**
- Google's well-known paper "Hidden Technical Debt in Machine Learning Systems" argues that the model code is a small part of a real ML system; data pipelines, config, serving and monitoring dominate.
- Treat models like services: versioning, rollbacks, owners, runbooks.

### 9.2 Model registry and deployment strategies

**In one line:** A model registry is the artifact repository for models, and deployment uses the same release strategies you know from services.

**Analogy:** The registry is Nexus/Artifactory for models; deployment is blue-green or canary for model versions.

**How it works:**
1. Training job registers `fraud-model:v42` with metrics and lineage.
2. Promote to staging; integration tests check input schema and latency.
3. **Shadow deployment:** v42 scores live traffic in parallel, but its decisions are not used. Compare with v41.
4. **Canary / A/B:** route 5% of traffic to v42, compare business metrics.
5. Promote to 100% or roll back to v41 in one config change.

**Example:** v42 in shadow for 7 days shows 12% more fraud caught at the same alert volume and p99 latency of 8 ms vs 6 ms. Approved for a 10% canary.

**In production:**
- Store the exact feature list and preprocessing with the model. A model without its feature contract is like a JAR without its config.
- Common serving formats: pickled scikit-learn (Python only), ONNX (cross-language), XGBoost/LightGBM native formats, TorchScript, SavedModel.

### 9.3 Batch vs real-time inference

**In one line:** Batch inference scores many records on a schedule and stores results; real-time (online) inference scores each request as it arrives.

**Analogy:** Batch is a nightly ETL job; real-time is a synchronous REST call in the request path.

**How it works:**
1. **Batch:** Spark/SQL job loads all customers, scores them, writes to a table or cache. Latency of hours is fine. Cheap per prediction.
2. **Real-time:** model behind an API (FastAPI, Spring Boot with ONNX Runtime, SageMaker endpoint, KServe). Latency budget often 10-100 ms.
3. **Streaming (near real-time):** a consumer reads events from Kafka, scores them, and emits results to another topic within seconds.

**Example:**
- Batch: churn scores for 3 million customers every night, used by the marketing team next morning.
- Real-time: fraud score for each card authorisation, within the payment network's tight time budget.
- Streaming: score each login event from Kafka for account takeover risk, then alert within 2 seconds.

**In production:**
- Prefer batch when predictions do not need fresh inputs; it is simpler and cheaper. Many "real-time" requirements are really "fresh by tomorrow".
- Real-time needs low-latency feature lookups, autoscaling, timeouts, and a **fallback** (rules or a default score) if the model service is down.

### 9.4 Feature store

**In one line:** A feature store is a central system that computes, stores and serves features consistently for both training (historical) and inference (latest values).

**Analogy:** Like a shared data layer with a write-through cache: an offline store (warehouse) for history, an online store (Redis/DynamoDB) for low-latency reads, and the same definitions for both.

**How it works:**
1. Define features once (for example `user_txn_count_1h`) with source, transformation and freshness.
2. **Offline store:** historical values with timestamps, used to build point-in-time correct training sets.
3. **Online store:** latest values keyed by entity (user_id), read in single-digit milliseconds at inference.
4. Materialisation jobs keep the online store updated from batch or streaming pipelines.

**Example:** At training, the store returns `user_txn_count_1h` as it was at each historical transaction's timestamp. At serving, the payment API fetches the current value for `user_id=123` from Redis in about 2 ms.

**In production:**
- Popular options: Feast (open source), Tecton, Databricks Feature Store, SageMaker Feature Store, Vertex AI Feature Store. Check current product docs, offerings change.
- Main benefits: removes training-serving skew, prevents leakage via point-in-time joins, lets teams reuse features.
- Do not adopt one for a single model with simple batch features; it is real infrastructure to run.

### 9.5 Monitoring, data drift and concept drift

**In one line:** **Data drift** means the input distribution changes; **concept drift** means the relationship between inputs and the label changes. Both degrade models over time.

**Analogy:** Data drift: your traffic mix changes (more mobile users). Concept drift: the same request now needs a different correct response (business rules changed).

**How it works:**
1. **Data drift (covariate shift):** `P(x)` changes. Example: a new marketing campaign brings younger users; average age drops from 41 to 29.
2. **Concept drift:** `P(y | x)` changes. Example: fraudsters change tactics, so patterns that used to mean "legit" now mean fraud. Or COVID changed shopping behaviour overnight.
3. **Label drift / prior shift:** `P(y)` changes. Fraud rate rises from 0.2% to 0.6%.
4. Detect data drift with statistics comparing training vs live distributions: PSI (population stability index), KS test (Kolmogorov-Smirnov), Jensen-Shannon divergence.
5. Detect concept drift by tracking real performance once labels arrive, or proxy metrics (prediction distribution, override rate by analysts).

**Example:** PSI for `amount` goes from 0.02 to 0.31 after a partner integration. A common rule of thumb: PSI < 0.1 stable, 0.1-0.25 moderate shift, > 0.25 significant shift worth investigating.

**In production:**
- Monitor at three levels: system (latency, errors), data (nulls, ranges, drift per feature), model (prediction distribution, delayed accuracy), business (fraud losses, conversions).
- Many "drift" alerts are actually broken pipelines (a feature suddenly all null). Check data quality first.
- Tools: Evidently, WhyLabs, Arize, Fiddler, cloud-native model monitoring, or custom dashboards in Grafana.

### 9.6 Retraining strategies

**In one line:** Retrain on a schedule, on a trigger (drift or performance drop), or continuously, always with automated evaluation gates.

**Analogy:** Like dependency updates: scheduled upgrades plus emergency patches when something breaks.

**How it works:**
1. **Scheduled:** weekly or monthly retrain with a sliding window of data (last 12 months).
2. **Triggered:** drift above threshold or metric drop.
3. **Online learning:** update with every new labelled example (rarer; harder to control).
4. Every retrain goes through the same gates: offline metrics vs champion, slice checks, shadow, canary.

**Example:** Fraud model retrained weekly on a rolling 6-month window; an extra retrain is triggered if precision at the operating threshold falls more than 10% relative for 3 days.

**In production:**
- Automatic retrain + automatic deploy without gates is risky: a poisoned or broken dataset becomes a bad model in production.
- Keep the champion/challenger pattern: the new model must beat the current one to be promoted.

### 9.7 MLOps basics

**In one line:** MLOps applies DevOps practices (versioning, CI/CD, automation, monitoring) to the full ML lifecycle including data and models.

**Analogy:** DevOps for a system where data is also code.

**How it works:**
1. **Version everything:** code (git), data (DVC, lakeFS, Delta Lake time travel, or snapshot tables), models (registry), config.
2. **Experiment tracking:** MLflow, Weights & Biases. Every run logs params, metrics, artifacts.
3. **Pipelines:** Airflow, Kubeflow Pipelines, SageMaker/Vertex Pipelines, Dagster.
4. **CI/CD for ML:** unit tests for feature code, data validation tests (Great Expectations, schema checks), model quality gates, automated deployment.
5. **Serving:** KServe, Seldon, BentoML, SageMaker endpoints, Vertex AI endpoints, or plain FastAPI/Spring services.
6. **Monitoring and alerting:** as above.

Maturity levels (from Google's MLOps guidance, simplified):
- Level 0: manual notebooks, manual deploys.
- Level 1: automated training pipeline, continuous training.
- Level 2: automated CI/CD of the pipeline itself.

**Example:** A merged pull request changes a feature definition. CI runs unit tests and data validation on a sample, triggers the training pipeline, compares the new model with production, and opens a deployment request with a metrics report attached.

**In production:**
- Most teams are at level 0-1. As a tech lead, the biggest wins are usually reproducible training and basic monitoring, not fancy platforms.
- LLMOps (Module 15) extends these ideas to prompts, retrieval and LLM evaluation.

## 10. Where classic ML still beats LLMs

### 10.1 The tech lead decision

**In one line:** For structured, tabular, high-volume, low-latency prediction problems, classic ML is usually cheaper, faster, more accurate and easier to govern than an LLM.

**Analogy:** You would not use a full-text search engine to do a primary-key lookup. Use the right tool for the data shape.

**How it works (why classic ML wins):**
1. **Data shape:** fraud, credit risk, churn, pricing, ranking features are numbers and categories in tables. GBDTs are built for this; LLMs are built for text.
2. **Latency:** GBDT inference is typically around a millisecond or less on CPU. An LLM call is usually hundreds of milliseconds to seconds.
3. **Cost:** scoring 100 million transactions a day with an LLM API would cost orders of magnitude more than a CPU-hosted tree model.
4. **Accuracy:** trained on your labelled outcomes, a supervised model directly optimises your target. An LLM prompted with a row of numbers is not well suited to precise numeric reasoning over millions of rows.
5. **Calibration and explainability:** you get probabilities, feature importance, SHAP values; regulators and auditors can review them.
6. **Determinism and stability:** same input, same output; easy to test and version.

**Example:** Fraud scoring at 5,000 transactions per second with a 50 ms budget: LightGBM on a few CPU pods. An LLM would add latency, cost, and non-determinism with no accuracy benefit.

Where classic ML is the default:
- **Fraud and risk scoring.**
- **Ranking and recommendations** (learning-to-rank with GBDTs, two-tower retrieval models).
- **Forecasting** (demand, capacity, sales): gradient boosting, classical time series (ARIMA, ETS), Prophet, or specialised deep models.
- **Pricing, ETA, churn, lead scoring, anomaly detection on metrics.**

Where LLMs shine:
- Unstructured text, documents, code, conversation, summarisation, extraction, flexible reasoning, zero-shot tasks with no labelled data.

**In production:**
- The strongest architectures combine both: an LLM extracts structured features from text (complaint category, sentiment, entities) and a GBDT uses them with tabular features to make the decision. Or the GBDT scores, and an LLM explains the decision to a human analyst.
- Interview tip: when asked "would you use an LLM for X?", answer with data shape, latency, volume, cost, accuracy, explainability, then propose a hybrid if it fits.

## How it works in production

A realistic real-time fraud detection system at a payments company, the kind of system you might lead.

```mermaid
flowchart LR
    A["Payment API<br/>(Spring Boot)"] -->|"txn event"| K["Kafka"]
    K --> S["Stream features<br/>(Flink / Kafka Streams)"]
    S --> R["Online feature store<br/>(Redis)"]
    A -->|"score request"| M["Model service<br/>(ONNX Runtime / FastAPI)"]
    R --> M
    M -->|"score + reason codes"| A
    K --> L["Data lake / warehouse"]
    L --> T["Training pipeline<br/>(Airflow + LightGBM)"]
    T --> REG["Model registry<br/>(MLflow)"]
    REG --> M
    M --> MON["Monitoring<br/>(drift, latency, score dist)"]
    CB["Chargebacks / analyst labels"] --> L
```

- **Request path:** the payment API calls the model service with `txn_id`, `user_id`, amount, merchant. The model service fetches about 50 precomputed features from Redis (about 2-5 ms), runs LightGBM via ONNX Runtime (about 1 ms), returns a score and top reason codes. Total p99 budget: about 30 ms.
- **Decision layer:** score > 0.9 blocks, 0.6-0.9 triggers step-up authentication (OTP), < 0.6 approves. Hard rules (sanctioned country, card reported stolen) run before the model and always win.
- **Streaming features:** Kafka Streams or Flink computes `txn_count_5m`, `amount_sum_1h`, `distinct_merchants_24h` per user and card and writes to Redis. The same definitions are replayed over history to build training data.
- **Labels:** chargebacks arrive 30-90 days later; analyst decisions arrive in hours. The training set uses only transactions old enough to have mature labels.
- **Training:** weekly Airflow DAG, rolling 6 months, about 200 million rows, time-based split, LightGBM with early stopping. Gates: PR-AUC must not drop, recall at a fixed 0.5% alert rate must not drop, slice checks per country and per new-vs-existing user.
- **Deployment:** registry promotion, 7 days shadow, 10% canary, full rollout. Rollback = flip the model version in config.
- **Monitoring:** p50/p99 latency and error rate; feature null rates and PSI per feature; daily score distribution and block rate; weekly precision/recall once labels mature; fraud losses in currency.
- **Failure modes and handling:**
  - Model service down: circuit breaker falls back to the rules engine and a conservative default.
  - Redis feature missing (new user): use defaults plus an `is_new_user` flag the model was trained with.
  - Block rate doubles overnight: first check a broken upstream feature, then a real fraud attack, then drift. Have a runbook and a kill switch to revert to the previous model.
  - Fraudsters adapt (concept drift): weekly retraining plus analyst feedback loop.
- **Cost:** a handful of CPU pods serve thousands of requests per second. No GPUs are needed for this kind of model.

## Common mistakes and anti-patterns

- **Judging an imbalanced model by accuracy.** 99% accuracy can mean zero fraud caught. Use PR-AUC, recall and precision at the operating threshold.
- **Random splits on time-dependent data.** It leaks the future and inflates metrics. Split by time.
- **Fitting scalers/encoders on the full dataset before splitting.** Subtle leakage. Fit on train only, use pipelines.
- **Features that are not available at prediction time.** Offline magic, production failure. Ask "would I know this value at the exact moment of prediction?" for every feature.
- **Tuning on the test set.** The test score becomes optimistic. Use validation for tuning; touch test once.
- **Training-serving skew.** Python computes `avg_30d` one way, Java another. Share feature definitions or use a feature store, and log serving features to compare.
- **Skipping the baseline.** Jumping to deep learning before trying logistic regression or LightGBM wastes weeks. Baselines also tell you whether ML is worth it at all.
- **No monitoring after deployment.** Models decay silently. Monitor data, predictions and outcomes.
- **Using a default 0.5 threshold.** The threshold should come from business costs or capacity.
- **Using an LLM for tabular prediction because it is fashionable.** Higher cost and latency, worse accuracy, harder governance.
- **Automatic retrain and deploy with no gates.** A broken data day becomes a broken model in production.
- **Ignoring label quality.** Noisy or delayed labels cap model quality no matter which algorithm you use.

## Tech lead lens

- **Decide whether ML is needed at all.** Start with: can rules or a SQL query solve 80% of it? What is the cost of errors? Is there labelled data?
- **Frame the problem precisely.** Target, prediction time, decision it drives, metric, and an acceptable error budget agreed with the business.
- **Own the metric choice.** Translate the confusion matrix into money and customer impact. Stakeholders understand "we catch 80% of fraud and wrongly block 7 in 10,000 customers" better than "F1 = 0.64".
- **Build vs buy.** Managed platforms (SageMaker, Vertex AI, Databricks) speed up a small team; open source (MLflow, Feast, KServe) gives control. Pick based on team size, cloud commitment and compliance needs.
- **Staff the boring parts.** Data pipelines, labeling, feature freshness and monitoring are where projects fail. Backend engineers are well suited to own these.
- **Plan for governance.** Model cards, lineage (which data and code produced this model), explainability for regulated decisions, fairness checks per segment.
- **Measure:** offline metric vs champion, online business KPI via A/B test, latency and cost per 1,000 predictions, time from data to deployed model, number of incidents caused by model changes.
- **Classic ML vs LLM.** Be the voice in the room who asks about data shape, volume, latency and cost before choosing an LLM.

## Hands-on lab

**Goal:** Train a classifier on a public dataset, evaluate it properly, and serve it behind a FastAPI endpoint. Then see how a Java service could serve the same model.

**Dataset:** scikit-learn's built-in breast cancer dataset (569 rows, 30 numeric features, binary label). It is small, public and needs no download.

**Step 1: set up**

```bash
python -m venv .venv && source .venv/bin/activate
pip install scikit-learn pandas joblib fastapi uvicorn skl2onnx onnxruntime
```

**Step 2: train and evaluate (`train.py`)**

```python
import joblib
import numpy as np
from sklearn.datasets import load_breast_cancer
from sklearn.model_selection import train_test_split, cross_val_score
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import StandardScaler
from sklearn.linear_model import LogisticRegression
from sklearn.ensemble import RandomForestClassifier
from sklearn.metrics import (classification_report, confusion_matrix,
                             roc_auc_score, average_precision_score)

data = load_breast_cancer()
X, y = data.data, data.target          # in this dataset 1 = benign, 0 = malignant
y = 1 - y                              # make 1 = malignant (the class we want to catch)

# Stratified split: train 80%, test 20%
X_train, X_test, y_train, y_test = train_test_split(
    X, y, test_size=0.2, stratify=y, random_state=42)

# Pipeline: the scaler is fitted on training folds only, which avoids leakage
logreg = Pipeline([
    ("scaler", StandardScaler()),
    ("clf", LogisticRegression(C=1.0, max_iter=1000)),
])
rf = RandomForestClassifier(n_estimators=300, max_depth=8, random_state=42)

for name, model in [("logreg", logreg), ("random_forest", rf)]:
    scores = cross_val_score(model, X_train, y_train, cv=5, scoring="average_precision")
    print(f"{name}: 5-fold PR-AUC mean={scores.mean():.3f} std={scores.std():.3f}")

# Pick logistic regression as the simpler model if scores are close
model = logreg.fit(X_train, y_train)
proba = model.predict_proba(X_test)[:, 1]

for threshold in [0.5, 0.3]:
    pred = (proba >= threshold).astype(int)
    print(f"\nThreshold {threshold}")
    print(confusion_matrix(y_test, pred))
    print(classification_report(y_test, pred, digits=3))

print("ROC-AUC:", round(roc_auc_score(y_test, proba), 3))
print("PR-AUC :", round(average_precision_score(y_test, proba), 3))

joblib.dump({"model": model, "features": list(data.feature_names)}, "model.joblib")
```

**Expected result:**
- Both models reach high cross-validated PR-AUC on this easy dataset (typically well above 0.9); exact numbers vary slightly by version.
- Lowering the threshold from 0.5 to 0.3 should increase recall for the malignant class (fewer missed cancers) at the cost of some precision. Write down the confusion matrices and explain the trade-off in one sentence.

**Step 3: serve with FastAPI (`serve.py`)**

```python
import joblib
import numpy as np
from fastapi import FastAPI, HTTPException
from pydantic import BaseModel

bundle = joblib.load("model.joblib")
model, features = bundle["model"], bundle["features"]
THRESHOLD = 0.3
MODEL_VERSION = "logreg-v1"

app = FastAPI()

class PredictRequest(BaseModel):
    values: list[float]   # 30 features in the training order

@app.get("/health")
def health():
    return {"status": "ok", "model_version": MODEL_VERSION}

@app.post("/predict")
def predict(req: PredictRequest):
    if len(req.values) != len(features):
        raise HTTPException(400, f"expected {len(features)} features")
    p = float(model.predict_proba(np.array([req.values]))[0, 1])
    return {"probability": p, "malignant": p >= THRESHOLD,
            "threshold": THRESHOLD, "model_version": MODEL_VERSION}
```

```bash
uvicorn serve:app --port 8000
# In another terminal, send the first test row:
python -c "from sklearn.datasets import load_breast_cancer as l; import json; print(json.dumps({'values': l().data[0].tolist()}))" \
  | curl -s -X POST localhost:8000/predict -H 'Content-Type: application/json' -d @-
```

**Expected result:** a JSON response with a probability, a boolean decision, the threshold and the model version. Notice the production habits: input validation, version in every response, threshold as config.

**Step 4: export to ONNX for Java serving**

```python
import joblib
from skl2onnx import convert_sklearn
from skl2onnx.common.data_types import FloatTensorType

model = joblib.load("model.joblib")["model"]
onnx_model = convert_sklearn(model, initial_types=[("input", FloatTensorType([None, 30]))])
open("model.onnx", "wb").write(onnx_model.SerializeToString())
```

**Java options:**
- **ONNX Runtime Java API** (`com.microsoft.onnxruntime:onnxruntime`): load `model.onnx` once at startup in a Spring `@Bean`, run inference in-process with no Python sidecar.
- **DJL (Deep Java Library)** from AWS: a Java-native API that can load ONNX, PyTorch and other engines.
- XGBoost and LightGBM also have Java bindings (XGBoost4J, LightGBM's Java wrapper) if you train those models.

```java
// Sketch: Spring service using ONNX Runtime
@Service
public class CancerModel {
    private final OrtEnvironment env = OrtEnvironment.getEnvironment();
    private final OrtSession session;

    public CancerModel() throws OrtException {
        this.session = env.createSession("model.onnx", new OrtSession.SessionOptions());
    }

    public float[][] predictProba(float[] features) throws OrtException {
        try (OnnxTensor input = OnnxTensor.createTensor(env, new float[][]{features});
             OrtSession.Result result = session.run(Map.of("input", input))) {
            // Output names and shapes depend on the converter; inspect session.getOutputInfo()
            return extractProbabilities(result);
        }
    }
}
```

## Interview questions and answers

### Basic

**Q1. What is the difference between AI, machine learning, deep learning and generative AI?** `Basic`

<details><summary>Answer</summary>

- They are nested: AI contains ML, ML contains deep learning, and GenAI is a part of deep learning.
- AI: any technique that makes machines act intelligently, including rule-based systems and search.
- ML: systems that learn patterns from data instead of hand-written rules.
- Deep learning: ML with multi-layer neural networks that learn features from raw data.
- GenAI: deep learning models that generate new content (LLMs, diffusion models).
- Example: a fraud rule engine is AI but not ML; a LightGBM fraud model is ML; a CNN reading cheques is deep learning; an LLM drafting the customer email is GenAI.

**What the interviewer looks for:** Clear nesting, concrete examples, and not using "AI" as a synonym for "LLM".
**Likely follow-up:** "Is a recommendation system AI?" Yes; usually classic ML or deep learning, not GenAI.

</details>

**Q2. Explain supervised, unsupervised, self-supervised and reinforcement learning with an example each.** `Basic`

<details><summary>Answer</summary>

- Supervised: learn from labelled examples. Example: predict churn from past customers labelled churned/stayed.
- Unsupervised: find structure without labels. Example: k-means customer segments.
- Self-supervised: create labels from the data itself. Example: predicting the next token in text, which is how LLMs are pretrained.
- Reinforcement learning: learn actions from rewards. Example: a game-playing agent, or RLHF tuning an LLM toward preferred answers.

**What the interviewer looks for:** Correct definitions and the link from self-supervised learning to LLMs.
**Likely follow-up:** "Why did self-supervised learning matter so much for GenAI?" Because it removes the labeling bottleneck, so models can train on internet-scale data.

</details>

**Q3. What is the difference between parameters and hyperparameters?** `Basic`

<details><summary>Answer</summary>

- Parameters are learned from data during training (weights, biases, tree split thresholds).
- Hyperparameters are set before training and control the learning process or model shape (learning rate, number of trees, max depth, regularization strength, k in k-means).
- Hyperparameters are tuned by comparing models on a validation set (grid, random or Bayesian search).
- Example: in `RandomForestClassifier(n_estimators=300, max_depth=8)`, 300 and 8 are hyperparameters; the thousands of split values inside the trees are parameters.

**What the interviewer looks for:** Clear distinction and knowing where each is decided.
**Likely follow-up:** "Is the number of layers in a neural network a parameter?" No, it is a hyperparameter (architecture choice).

</details>

**Q4. Why do we split data into train, validation and test sets?** `Basic`

<details><summary>Answer</summary>

- Train: fit parameters.
- Validation: compare models and tune hyperparameters.
- Test: estimate performance on unseen data, used once at the end.
- If you tune on the test set it becomes part of training, and your estimate becomes optimistic.
- Typical split 70/15/15 or 80/10/10; stratify for classification; split by time for time-dependent data.

**What the interviewer looks for:** Understanding of honest evaluation, and time-based splitting for real business data.
**Likely follow-up:** "When would you not use a random split?" Time series, or when the same user appears many times (use group splits).

</details>

**Q5. What are overfitting and underfitting, and how do you detect them?** `Basic`

<details><summary>Answer</summary>

- Underfitting: model too simple; high error on both training and validation.
- Overfitting: model memorised training data; low training error, much higher validation error.
- Detect by comparing training and validation curves over training time or model complexity.
- Example: unlimited-depth tree with train RMSE 2k and validation RMSE 95k is overfitting.
- Fixes for overfitting: more data, regularization, simpler model, early stopping. Fixes for underfitting: more features, more capacity, less regularization.

**What the interviewer looks for:** The train/validation gap as the key signal, and fixes for each case.
**Likely follow-up:** "Can you overfit the validation set?" Yes, by running many experiments against it; that is why the test set exists.

</details>

**Q6. What is the difference between training and inference?** `Basic`

<details><summary>Answer</summary>

- Training: learning parameters from data. Offline, compute-heavy, runs periodically.
- Inference: using the fixed trained model to predict on new inputs. Online or batch, must be fast and cheap.
- Different SLAs: training optimises throughput and cost; inference optimises latency and availability.
- Example: nightly 40-minute training job vs 5 ms scoring per payment request.
- Risk: training-serving skew if features are computed differently in the two paths.

**What the interviewer looks for:** The operational difference and awareness of skew.
**Likely follow-up:** "Which costs more over a model's lifetime?" For high-traffic models inference often dominates, especially for LLMs.

</details>

**Q7. Why is accuracy a bad metric for imbalanced data?** `Basic`

<details><summary>Answer</summary>

- With 1% positives, predicting "negative" for everything gives 99% accuracy and catches nothing.
- Accuracy hides performance on the rare class, which is usually the one you care about.
- Use precision, recall, F1, PR-AUC, and precision or recall at a fixed operating threshold.
- Example: 10,000 transactions, 100 fraud. A do-nothing model: 99% accuracy, 0% recall.

**What the interviewer looks for:** The trivial-classifier example and the right alternative metrics.
**Likely follow-up:** "ROC-AUC or PR-AUC for fraud?" PR-AUC, because ROC-AUC can look great when there are many easy negatives.

</details>

### Intermediate

**Q8. What is data leakage? Give three examples and how you prevent it.** `Intermediate`

<details><summary>Answer</summary>

- Leakage: training uses information not available at prediction time, so offline metrics are inflated and production performance collapses.
- Target leakage: `chargeback_filed` used to predict fraud.
- Temporal leakage: monthly averages including days after the prediction time; random splits on time data.
- Preprocessing leakage: fitting a scaler or target encoder on the whole dataset before splitting.
- Prevention: point-in-time correct feature joins, time-based splits, pipelines that fit preprocessing on train folds only, group splits per entity, and a "too good to be true" review.

**What the interviewer looks for:** Real examples, especially temporal leakage, and systematic prevention.
**Likely follow-up:** "How does a feature store help?" Point-in-time joins return feature values as they were at each training example's timestamp.

</details>

**Q9. Explain precision, recall and F1 with numbers.** `Intermediate`

<details><summary>Answer</summary>

- Precision = TP / (TP + FP): of flagged items, how many were correct.
- Recall = TP / (TP + FN): of real positives, how many were caught.
- F1 = harmonic mean = 2PR / (P + R).
- Example: 100 fraud cases, model flags 150, 80 are real. Precision = 80/150 = 0.533, recall = 80/100 = 0.80, F1 = 0.64.
- They trade off via the threshold; pick based on cost of false positives vs false negatives.

**What the interviewer looks for:** Correct formulas, quick arithmetic, and the business link.
**Likely follow-up:** "Why harmonic mean, not arithmetic?" It punishes imbalance: P=1.0, R=0.0 gives F1=0, not 0.5.

</details>

**Q10. Explain the bias-variance trade-off.** `Intermediate`

<details><summary>Answer</summary>

- Expected error = bias^2 + variance + irreducible noise.
- Bias: error from too-simple assumptions (underfitting).
- Variance: error from sensitivity to the particular training sample (overfitting).
- Increasing complexity lowers bias and raises variance; the best model balances both.
- Example: a single deep tree has low bias, high variance. A random forest averages many trees to cut variance. Boosting adds trees sequentially to cut bias.

**What the interviewer looks for:** The decomposition and how ensembles map onto it.
**Likely follow-up:** "Does this hold for huge neural networks?" Mostly as intuition; very large models with enough data and regularization can generalise well beyond the classic U-curve (double descent).

</details>

**Q11. Compare L1 and L2 regularization.** `Intermediate`

<details><summary>Answer</summary>

- Both add a penalty on weight size to the loss to reduce overfitting.
- L2 (Ridge, weight decay): penalty `lambda * sum(w^2)`. Shrinks all weights smoothly; rarely exactly zero.
- L1 (Lasso): penalty `lambda * sum(|w|)`. Drives many weights to exactly zero, so it selects features.
- Elastic Net mixes both; useful with correlated features.
- Example: 200 features, L1 zeroes 160, which also means 160 features no longer need computing at serving time.

**What the interviewer looks for:** Sparsity from L1, and the practical serving-cost benefit.
**Likely follow-up:** "Why does L1 produce zeros?" Its penalty has a constant gradient magnitude near zero, so small weights get pushed all the way to zero; L2's gradient shrinks as the weight shrinks.

</details>

**Q12. How does a random forest differ from gradient boosting?** `Intermediate`

<details><summary>Answer</summary>

- Random forest: many deep trees trained independently on bootstrapped samples and random feature subsets; predictions averaged. Reduces variance. Parallel training.
- Gradient boosting: shallow trees trained sequentially, each fitting the errors (gradients) of the current ensemble. Reduces bias. Needs a learning rate and early stopping.
- Boosting usually gives higher accuracy on tabular data; random forest is more robust with little tuning.
- Example: XGBoost/LightGBM are the default choice for fraud, credit risk and ranking features.

**What the interviewer looks for:** Bagging vs boosting, variance vs bias, and practical defaults.
**Likely follow-up:** "Which is more prone to overfitting?" Boosting, if you run too many rounds without early stopping or with deep trees.

</details>

**Q13. What is cross-validation and when would you not use standard k-fold?** `Intermediate`

<details><summary>Answer</summary>

- k-fold: split training data into k folds, train k times holding out one fold each time, average the scores.
- Gives a more stable estimate plus a variance, useful for small data and model comparison.
- Do not use shuffled k-fold for time series (use expanding-window time series splits).
- Do not use it when the same entity appears in many rows (use group k-fold so a user is in only one fold).
- On very large data a single time-based holdout is often enough and much cheaper.

**What the interviewer looks for:** Knowing the leakage traps of naive k-fold.
**Likely follow-up:** "What does a high std across folds tell you?" The estimate is noisy or data is heterogeneous; differences between models smaller than the std may not be real.

</details>

**Q14. When would you use ROC-AUC vs PR-AUC?** `Intermediate`

<details><summary>Answer</summary>

- ROC-AUC: TPR vs FPR across thresholds; equals the chance a random positive scores above a random negative. Good for roughly balanced classes and ranking quality.
- PR-AUC: precision vs recall across thresholds; baseline equals the positive rate. Better for rare positives.
- With 1% positives, many false positives barely move FPR because negatives are huge, so ROC-AUC looks great while precision is poor.
- In practice report PR-AUC plus precision and recall at the chosen operating threshold.

**What the interviewer looks for:** The reason ROC-AUC is misleading under imbalance.
**Likely follow-up:** "What is a random model's PR-AUC with 0.5% positives?" About 0.005.

</details>

**Q15. How do you handle categorical features with very high cardinality, like merchant_id with 2 million values?** `Intermediate`

<details><summary>Answer</summary>

- One-hot is impractical (2 million sparse columns).
- Target encoding: replace with the historical label rate per category, computed out-of-fold and smoothed toward the global mean for rare categories.
- Frequency or count encoding: how often the category appears.
- Hashing trick: map to a fixed number of buckets.
- Learned embeddings in a neural network, or CatBoost's native categorical handling.
- Always have an "unknown" bucket for unseen values at serving time.

**What the interviewer looks for:** Options with trade-offs and awareness of target-encoding leakage.
**Likely follow-up:** "Why smooth target encoding?" A merchant with 2 transactions and 1 fraud would get 50% fraud rate, which is pure noise.

</details>

**Q16. What is the difference between data drift and concept drift, and how do you detect each?** `Intermediate`

<details><summary>Answer</summary>

- Data drift: input distribution `P(x)` changes (new user demographics, new device mix).
- Concept drift: relationship `P(y|x)` changes (fraudsters change tactics; COVID changes buying patterns).
- Detect data drift without labels: PSI, KS test, JS divergence per feature, compared with training data.
- Detect concept drift with labels: track precision/recall over time; use proxies (analyst override rate, score distribution) while labels are delayed.
- Response: investigate pipeline bugs first, then retrain, add features or change the model.

**What the interviewer looks for:** Correct definitions, label-free vs label-based detection, and "check the pipeline first".
**Likely follow-up:** "Can data drift happen without hurting accuracy?" Yes, if the shift is in regions the model already handles well; that is why you also monitor performance.

</details>

**Q17. Batch vs real-time inference: how do you choose?** `Intermediate`

<details><summary>Answer</summary>

- Batch: score everything on a schedule, store results. Cheap, simple, tolerant of slow models. Works when inputs do not need to be fresh.
- Real-time: score per request in the critical path. Needed when the decision depends on fresh inputs (the current transaction).
- Streaming: score events from Kafka within seconds; good for alerts.
- Questions to ask: how fresh must the inputs be, how many entities, latency budget, cost, what happens if the model is down.
- Example: churn scores nightly in batch; fraud per payment in real time; login risk via streaming.

**What the interviewer looks for:** A decision framework, not a preference.
**Likely follow-up:** "Can you mix them?" Yes: precompute heavy features in batch, compute a few fresh features and score in real time.

</details>

### Advanced

**Q18. What is training-serving skew, and how do you prevent it?** `Advanced`

<details><summary>Answer</summary>

- Skew: the model sees different feature values or distributions in serving than in training, so production quality drops without any error.
- Causes: different code paths (Spark in training, Java in serving), different time windows, stale online features, different default handling for nulls, different library versions.
- Prevention: single feature definitions used in both paths (feature store), packaging preprocessing with the model (pipeline or ONNX graph), logging served features and replaying them through the training pipeline to compare, schema and range checks at serving.
- Example: training used `avg_amount_30d` including the current transaction; serving excluded it. Model consistently underestimated risk.

**What the interviewer looks for:** Concrete causes and an engineering solution, not just "be careful".
**Likely follow-up:** "How do you detect it after the fact?" Log serving features, recompute them offline for the same events, and diff the distributions.

</details>

**Q19. Explain how gradient boosting works at the algorithm level.** `Advanced`

<details><summary>Answer</summary>

- Start with a constant prediction (for example, the log-odds of the base rate for classification).
- Each round: compute the gradient of the loss with respect to current predictions for each row (for MSE this is the residual).
- Fit a small regression tree to the negative gradients.
- Add the tree's output, scaled by a learning rate (for example 0.05), to the ensemble.
- XGBoost also uses second-order (Hessian) information and regularizes leaf weights and tree size; LightGBM uses histogram-based splits and leaf-wise growth for speed.
- Stop with early stopping on a validation set.

**What the interviewer looks for:** Fitting to gradients, shrinkage, and regularization knobs.
**Likely follow-up:** "Why a small learning rate?" Smaller steps generalise better but need more trees; trade-off between quality and training/inference time.

</details>

**Q20. How do you choose a classification threshold for a production fraud model?** `Advanced`

<details><summary>Answer</summary>

- The threshold is a business decision, not 0.5 by default.
- Option 1, cost-based: assign costs (missed fraud = 400, false block = 5 plus churn risk) and pick the threshold that minimises expected cost on validation data.
- Option 2, capacity-based: analysts can review 500 cases a day, so set the threshold to produce about 500 alerts and maximise recall within that.
- Option 3, policy-based: false positive rate must stay under 0.5% of customers.
- Use multiple bands (approve, step-up auth, block) rather than one threshold.
- Recheck the threshold after retraining because score distributions shift between model versions.

**What the interviewer looks for:** Connecting the threshold to cost and capacity, plus multi-band decisions.
**Likely follow-up:** "What if the model's probabilities are not calibrated?" Calibrate with Platt or isotonic regression, or choose the threshold by alert-rate percentile instead of raw probability.

</details>

**Q21. What is model calibration and when does it matter?** `Advanced`

<details><summary>Answer</summary>

- A model is calibrated if among cases it scores 0.8, about 80% are actually positive.
- Matters when probabilities feed downstream decisions: expected loss calculations, pricing, combining multiple models, or showing risk to users.
- Boosted trees and neural networks are often miscalibrated; resampling and class weights shift probabilities.
- Measure with a reliability diagram, Brier score or expected calibration error.
- Fix with Platt scaling (logistic fit on scores) or isotonic regression, fitted on a held-out set.

**What the interviewer looks for:** Knowing ranking quality (AUC) and calibration are different things.
**Likely follow-up:** "Can a model have high AUC and bad calibration?" Yes; AUC only checks ordering, not the probability values.

</details>

**Q22. Design a monitoring strategy for a model whose labels arrive 60 days late.** `Advanced`

<details><summary>Answer</summary>

- System level: latency, error rate, throughput, fallback rate.
- Input level: null rates, ranges, schema, PSI per feature vs training baseline, daily.
- Output level: score distribution, decision rate (block/approve), compared to baseline; alert on sudden shifts.
- Proxy labels: fast but partial signals such as analyst decisions, customer disputes within 7 days, or step-up authentication failures.
- Delayed labels: compute true precision/recall on cohorts once they mature; trend over time.
- Business: losses, customer complaints.
- Response playbook: pipeline check first, then rollback to previous model, then retrain.

**What the interviewer looks for:** Layered monitoring and the use of proxy labels.
**Likely follow-up:** "How do you set alert thresholds?" From historical variation (for example 3 standard deviations of the daily block rate) and tune to avoid alert fatigue.

</details>

**Q23. When would classic ML beat an LLM, and when would you combine them?** `Advanced`

<details><summary>Answer</summary>

- Classic ML wins for tabular, high-volume, low-latency, labelled problems: fraud, credit risk, ranking, forecasting, ETA, churn.
- Reasons: accuracy on structured data, millisecond CPU inference, very low cost per prediction, calibrated probabilities, explainability (SHAP), determinism.
- LLMs win for unstructured text, documents, code, conversation and zero-shot tasks with no labels.
- Combine: an LLM extracts structured features from text (complaint topic, urgency) that feed a GBDT; or the GBDT decides and an LLM explains the decision to an analyst; or an LLM labels data to bootstrap a cheap classifier (distillation).
- Example: support ticket routing at 1 million tickets/day: LLM-labelled 20k tickets train a small classifier that runs cheaply on every ticket; the LLM handles only low-confidence cases.

**What the interviewer looks for:** Judgment grounded in data shape, latency, volume, cost and governance.
**Likely follow-up:** "What is the risk of LLM-generated labels?" Systematic errors and bias get copied into the classifier; audit a sample with humans.

</details>

**Q24. How do you make ML training reproducible?** `Advanced`

<details><summary>Answer</summary>

- Version code (git commit), data (snapshot ID, Delta/Iceberg time travel, DVC), config and hyperparameters, environment (container image, library versions).
- Fix random seeds; note that some GPU operations are non-deterministic unless configured.
- Log everything to experiment tracking (MLflow, W&B) and link the registered model to its run.
- Run training as a pipeline job, not from a notebook.
- Example: model v42 in the registry points to commit `a1b2c3`, dataset snapshot `2026-11-01`, image `train:1.8`, and its metrics.

**What the interviewer looks for:** Data versioning, not just code, and lineage from model to inputs.
**Likely follow-up:** "Why does lineage matter beyond debugging?" Audits and regulation: you must show which data trained a model that made a decision.

</details>

### Scenario and system-design

**Q25. Your fraud model had 0.92 PR-AUC offline but catches far less fraud in production. How do you debug it?** `Scenario`

<details><summary>Answer</summary>

- **Check leakage first:** does any feature use information only known after the transaction (chargebacks, final status, future windows)? Was the split random instead of time-based?
- **Check training-serving skew:** log served features for a sample, recompute offline for the same transactions, diff them. Look for nulls, default values, different windows, unit mismatches.
- **Check feature freshness:** are streaming features lagging (Kafka consumer lag) so serving sees stale counts?
- **Check the threshold:** was it tuned on validation with a different score distribution?
- **Check drift:** PSI on key features; has the fraud pattern changed since training?
- **Check label definition:** offline labels may include fraud types the production metric excludes or vice versa.
- **Fix:** remove leaking features, unify feature computation, retrain on a time-based split, re-tune threshold, shadow deploy before rollout.

**What the interviewer looks for:** A structured order (leakage, skew, freshness, threshold, drift) rather than random guessing.
**Likely follow-up:** "How would you prevent this next time?" Point-in-time feature store, shadow deployment gate, served-feature logging.

</details>

**Q26. Product wants to use an LLM to score loan applications from the applicant's form data. What do you recommend?** `Scenario`

<details><summary>Answer</summary>

- **Clarify the data:** form fields are mostly structured (income, employment length, existing debt) plus maybe free text.
- **Recommend classic ML for the decision:** logistic regression or GBDT trained on historical outcomes, calibrated, with SHAP-based reason codes. Credit decisions are typically regulated and need explainability, consistency and fairness testing.
- **Concerns with LLM scoring:** non-deterministic outputs, hard to explain and audit, no direct optimisation on repayment outcomes, prompt sensitivity, higher cost and latency, fairness risks.
- **Where an LLM can help:** extract fields from uploaded documents (payslips), summarise the case for an underwriter, draft the adverse-action explanation from the model's reason codes.
- **Plan:** baseline GBDT, fairness checks by segment, human review band, model card, monitoring.

**What the interviewer looks for:** Pushing back with reasons and offering a constructive hybrid.
**Likely follow-up:** "What if there is no labelled history?" Start with rules from credit policy plus manual decisions, collect outcomes, then train; or use bureau scores as a starting signal.

</details>

**Q27. A churn model that worked well for a year is suddenly predicting twice as many churners. What do you do?** `Scenario`

<details><summary>Answer</summary>

- **Triage:** is it real (more customers about to churn) or a bug?
- **Pipeline check:** compare feature distributions today vs last month. Look for nulls, new default values, a schema change upstream (a column renamed, a unit changed from days to hours).
- **Drift check:** PSI per feature; any business change (price increase, new plan, marketing campaign bringing new kinds of users)?
- **Label check:** once available, does actual churn rise too? If yes, the model may be right.
- **Action:** if bug, fix pipeline and backfill; if data drift without concept change, monitor; if concept drift, retrain on recent data; if business impact is large meanwhile, roll back or cap actions (for example retention offers) by budget.
- **Prevent:** data contracts with upstream teams, feature validation tests, alerts on prediction rate.

**What the interviewer looks for:** "Bug before drift" thinking and data contracts as a backend-style fix.
**Likely follow-up:** "What is a data contract?" An agreed, versioned schema and semantics between producer and consumer, enforced in CI or at the topic/table level.

</details>

**Q28. Design the ML system for estimated delivery time (ETA) in a food delivery app.** `Scenario`

<details><summary>Answer</summary>

- **Target:** minutes from order placed to delivered. Regression. Metric: MAE plus percentage of orders late by more than 10 minutes (business cares about big misses, so also watch RMSE or P90 error).
- **Features:** distance, restaurant historical prep time, current restaurant queue length, courier availability nearby, time of day, day of week, weather, live traffic estimates.
- **Model:** GBDT (LightGBM) as the main model; possibly separate models for prep time and travel time combined.
- **Serving:** real-time at checkout and updated during delivery. Latency budget about 50 ms. Real-time features (queue length, couriers nearby) from a streaming pipeline into Redis.
- **Training:** daily retrain on recent weeks; time-based split; slice evaluation by city and hour.
- **Monitoring:** live MAE as deliveries complete (labels arrive within an hour, which is lucky), bias (always late?), feature freshness.
- **Product angle:** asymmetric loss; underestimating annoys customers more than overestimating, so train with a quantile loss or add a buffer.
- **Fallback:** heuristic `prep_avg + distance / avg_speed` if the model is unavailable.

**What the interviewer looks for:** End-to-end thinking: target, metric, features, freshness, serving, monitoring, fallback.
**Likely follow-up:** "Why quantile loss?" It lets you predict, for example, the 80th percentile time, so most promises are kept.

</details>

**Q29. Your team has one data scientist and four backend engineers. Leadership wants "AI-powered" lead scoring in a quarter. How do you plan it?** `Scenario`

<details><summary>Answer</summary>

- **Week 1-2, framing:** define "good lead" (converted to paid within 90 days), the decision (sales prioritisation), and the success metric (conversion rate in the top 20% scored leads vs today).
- **Week 2-4, data:** backend engineers build a clean training table from CRM, product usage events and marketing data with point-in-time correctness. Data scientist explores and builds a logistic regression baseline.
- **Week 4-7, model:** LightGBM, time-based validation, calibrated scores, reason codes for sales reps.
- **Week 6-9, platform:** batch scoring job daily (no need for real time), scores written to the CRM, MLflow for tracking and registry, simple drift dashboard.
- **Week 9-12, rollout:** A/B test (half the sales team uses scores), measure conversion uplift, iterate.
- **Avoid:** building a feature store or real-time serving before it is needed; using an LLM for the core score.
- **Use an LLM optionally:** summarise the lead's activity for the sales rep.

**What the interviewer looks for:** Pragmatic scoping, using backend strengths, measurable outcome, and not over-engineering.
**Likely follow-up:** "How do you show ROI?" Compare conversion and revenue per rep-hour between A/B groups.

</details>

**Q30. Your model shows strong overall metrics, but a regulator asks whether it treats customer groups fairly. How do you respond?** `Scenario`

<details><summary>Answer</summary>

- **Slice evaluation:** compute precision, recall, false positive rate and approval rate per protected or sensitive group (as permitted by law and data policy) and per proxy segments (region, age band).
- **Check proxies:** features like postcode can act as proxies for protected attributes; test their impact.
- **Choose a fairness definition with legal/compliance:** equal opportunity (similar recall), similar false positive rates, or demographic parity; they can conflict.
- **Mitigate:** remove or constrain proxy features, reweight training data, set group-aware thresholds only if legally allowed, add human review for borderline cases.
- **Document:** model card with intended use, data, metrics per slice, limitations; lineage for audits.
- **Monitor:** fairness metrics in production dashboards, not just at launch.

**What the interviewer looks for:** Slice metrics, awareness that fairness definitions trade off, and governance artifacts.
**Likely follow-up:** "Is removing the protected attribute enough?" No, correlated proxies can still encode it.

</details>

## Cheat sheet

- AI contains ML contains deep learning; GenAI is deep learning that generates content.
- Traditional code: rules + data -> answers. ML: data + answers -> rules (model).
- Supervised = labels; unsupervised = no labels; self-supervised = labels from the data itself (how LLMs pretrain); RL = rewards.
- Parameters are learned; hyperparameters are chosen and tuned on validation.
- Train to fit, validation to tune, test once. Split by time for business data.
- Leakage: any information not available at prediction time. Too-good results mean suspect leakage first.
- Overfitting = low train error, high validation error. Underfitting = both high.
- Error = bias^2 + variance + noise. Bagging cuts variance, boosting cuts bias.
- L1 makes weights zero (feature selection); L2 shrinks all weights; early stopping and dropout also regularize.
- Gradient boosting (XGBoost/LightGBM/CatBoost) is the default for tabular data.
- Scaling matters for linear models, k-NN, k-means, SVM, PCA, neural nets; not for trees.
- Precision = TP/(TP+FP); recall = TP/(TP+FN); F1 = 2PR/(P+R).
- Imbalanced data: use PR-AUC and precision/recall at threshold; never accuracy alone.
- ROC-AUC = probability a random positive outranks a random negative; 0.5 is random.
- MAE is robust; RMSE punishes big errors.
- Threshold comes from business costs or review capacity, not 0.5.
- Data drift = P(x) changes; concept drift = P(y|x) changes. PSI > 0.25 is a common "significant shift" rule of thumb.
- Feature store = offline (history, point-in-time) + online (low-latency) with shared definitions.
- Deploy models like services: registry, shadow, canary, rollback, fallback.
- Classic ML beats LLMs on tabular, high-volume, low-latency, regulated decisions.

## Further reading

- "Hands-On Machine Learning with Scikit-Learn, Keras, and TensorFlow" by Aurelien Geron (book).
- scikit-learn User Guide: https://scikit-learn.org/stable/user_guide.html
- "Hidden Technical Debt in Machine Learning Systems", Sculley et al., NeurIPS 2015.
- "Rules of Machine Learning: Best Practices for ML Engineering" by Martin Zinkevich (Google): https://developers.google.com/machine-learning/guides/rules-of-ml
- Google Cloud, "MLOps: Continuous delivery and automation pipelines in machine learning" (architecture guide).
- XGBoost paper: "XGBoost: A Scalable Tree Boosting System", Chen and Guestrin, KDD 2016.

Next: [Module 02: Neural networks and deep learning](02-neural-networks-and-deep-learning.md)
