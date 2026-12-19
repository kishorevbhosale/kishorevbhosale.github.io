# Module 02: Neural networks and deep learning

> **Why this matters for you:** Every LLM, embedding model and image model is a neural network trained with gradient descent and backpropagation on GPUs. If you understand loss, gradients, memory and precision, you can reason about GPU sizing, training cost, fine-tuning failures and inference speed, which is exactly what senior AI interviews probe.
> **Time:** 7-9 hours | **Prerequisites:** [Module 01: AI and ML foundations](01-ai-ml-foundations.md)

## Learning goals

- After this module you can explain a neuron, weights, bias and activation functions, and why non-linearity is required.
- After this module you can walk through a forward pass, a loss calculation, and backpropagation with real numbers.
- After this module you can explain gradient descent, learning rate, SGD, mini-batches, Adam and AdamW.
- After this module you can diagnose vanishing/exploding gradients and explain the fixes (ReLU, normalization, residual connections, good initialization, gradient clipping).
- After this module you can describe CNNs and RNN/LSTM/GRU, and explain why transformers replaced RNNs.
- After this module you can estimate GPU memory and compute for a model, and explain FP32, FP16, BF16 and mixed precision.
- After this module you can write and explain a PyTorch training loop and describe data, tensor, pipeline parallelism and ZeRO/FSDP.
- After this module you can describe how training jobs run in production: checkpoints, experiment tracking, spot instances and cost control.

## The big picture

```mermaid
flowchart LR
    X["Input batch<br/>(tensor)"] --> F["Forward pass<br/>(layers + activations)"]
    F --> P["Predictions"]
    P --> L["Loss<br/>(MSE / cross-entropy)"]
    Y["Labels"] --> L
    L --> B["Backpropagation<br/>(gradients via chain rule)"]
    B --> O["Optimizer step<br/>(SGD / AdamW)"]
    O -->|"updated weights"| F
```

- A **neural network** is a stack of layers; each layer is a matrix multiplication plus a non-linear activation.
- The **forward pass** turns inputs into predictions.
- The **loss** measures how wrong the predictions are.
- **Backpropagation** computes, for every weight, how much the loss would change if that weight changed (the gradient).
- The **optimizer** nudges every weight a little in the direction that lowers the loss.
- Repeat over many **mini-batches** and **epochs** until validation loss stops improving.
- All of this is mostly **matrix multiplication**, which is why GPUs (thousands of parallel cores) dominate deep learning.

## 1. The neuron and activation functions

### 1.1 The artificial neuron

**In one line:** A neuron computes a weighted sum of its inputs, adds a bias, and passes the result through an activation function.

**Analogy:** Like a scoring function in a rules engine: each signal has a weight, you add them up with a base offset, then apply a cutoff or squashing function.

**How it works:**
1. Inputs `x1, x2, ..., xn` (features or outputs of the previous layer).
2. Weights `w1, ..., wn` say how important each input is. Bias `b` shifts the result.
3. Pre-activation `z = w1*x1 + w2*x2 + ... + wn*xn + b` (a dot product `w . x + b`).
4. Output `a = activation(z)`.

**Example:** Inputs `x = [2.0, 3.0]`, weights `w = [0.5, -1.0]`, bias `b = 1.0`.
- `z = 0.5*2 + (-1.0)*3 + 1 = 1 - 3 + 1 = -1.0`.
- With ReLU: `a = max(0, -1) = 0`.
- With sigmoid: `a = 1 / (1 + e^1) = 0.269`.

**In production:**
- A real layer computes thousands of neurons at once as one matrix multiplication: `A = activation(X @ W + b)` where `X` is `[batch, in_features]` and `W` is `[in_features, out_features]`.
- A neuron with sigmoid and no hidden layers is exactly logistic regression from [Module 01](01-ai-ml-foundations.md).

### 1.2 Why non-linearity is required

**In one line:** Without non-linear activations, any stack of layers collapses into a single linear function, so depth adds nothing.

**Analogy:** Composing several pure "multiply by a constant" functions is still just one multiply. You need a branch (`if`) somewhere to get interesting behaviour.

**How it works:**
1. Layer 1: `h = W1 x`. Layer 2: `y = W2 h = W2 W1 x = W x`. One matrix.
2. Insert a non-linearity: `y = W2 * relu(W1 x)`. Now it cannot be simplified.
3. With enough neurons and a non-linearity, a network can approximate essentially any continuous function (the universal approximation theorem).

**Example:** XOR: inputs (0,0) -> 0, (0,1) -> 1, (1,0) -> 1, (1,1) -> 0. No single straight line separates the 1s from the 0s, so a linear model fails. A network with one hidden layer of 2 ReLU neurons can solve it.

**In production:**
- This is why every transformer feed-forward block has an activation (GELU, SwiGLU and similar) between its two linear layers.

### 1.3 Common activation functions

**In one line:** Activation functions add non-linearity; the choice affects gradient flow, speed and output range.

**Analogy:** Like choosing a response transform in an API: clamp negatives (ReLU), map to a percentage (sigmoid), or normalise to a probability distribution (softmax).

**How it works:**
1. **ReLU:** `max(0, z)`. Fast, gradient 1 for positive values, 0 for negative. Default for hidden layers in many networks. Risk: "dead ReLU" neurons that always output 0.
2. **Leaky ReLU:** `z if z > 0 else 0.01*z`. Keeps a small gradient for negatives.
3. **Sigmoid:** `1 / (1 + e^-z)`, output 0 to 1. Used for binary probabilities and gates. Saturates: for large `|z|` the gradient is near 0. Max gradient is 0.25.
4. **Tanh:** output -1 to 1, zero-centred. Also saturates. Used inside LSTM/GRU.
5. **GELU:** a smooth ReLU-like curve, `z * Phi(z)` where `Phi` is the normal CDF. Used in BERT and GPT-style transformers.
6. **Softmax:** turns a vector of scores (logits) into probabilities that sum to 1: `softmax(z_i) = e^z_i / sum(e^z_j)`. Used on the output layer for multi-class classification and inside attention.

**Example:** Softmax of logits `[2.0, 1.0, 0.1]`:
- `e^2.0 = 7.389`, `e^1.0 = 2.718`, `e^0.1 = 1.105`. Sum = 11.212.
- Probabilities = `[0.659, 0.242, 0.099]`.

**In production:**
- Hidden layers: ReLU or GELU (or gated variants like SwiGLU in many modern LLMs). Output layer: sigmoid for binary/multi-label, softmax for single-label multi-class, nothing (linear) for regression.
- Softmax is computed in a numerically stable way by subtracting the max logit first; frameworks do this for you inside `cross_entropy`.
- In LLMs, the final softmax over the vocabulary turns logits into next-token probabilities; temperature divides logits before softmax (see [Module 04](04-large-language-models.md)).

## 2. Layers, forward pass and loss

### 2.1 Layers and the forward pass

**In one line:** A network is a chain of layers; the forward pass pushes inputs through each layer in order to produce predictions.

**Analogy:** Like a request passing through a filter chain or middleware pipeline, each stage transforming the payload.

**How it works:**
1. **Input layer:** the raw feature tensor, for example a 28x28 image flattened to 784 numbers.
2. **Hidden layers:** `h1 = relu(x @ W1 + b1)`, `h2 = relu(h1 @ W2 + b2)`.
3. **Output layer:** `logits = h2 @ W3 + b3`, then softmax for probabilities.
4. "Dense" or "fully connected" (PyTorch `nn.Linear`) means every input connects to every output.

**Example:** MNIST MLP (multi-layer perceptron) `784 -> 128 -> 10`.
- Layer 1 parameters: `784*128 + 128 = 100,480`.
- Layer 2 parameters: `128*10 + 10 = 1,290`.
- Total: `101,770` parameters. Each image produces 10 logits, one per digit.

**In production:**
- Parameter count drives memory: 101,770 FP32 parameters = about 0.4 MB. A 7-billion-parameter model in FP16 is about 14 GB just for weights.
- Shapes are the most common source of bugs. Print tensor shapes at each layer when debugging.

### 2.2 Loss functions: MSE and cross-entropy

**In one line:** MSE is the standard loss for regression; cross-entropy is the standard loss for classification and for language models.

**Analogy:** MSE is like penalising latency deviation squared; cross-entropy is like penalising how surprised you were by the actual outcome.

**How it works:**
1. **MSE:** `mean((y - y_hat)^2)`. Gradient is proportional to the error.
2. **Binary cross-entropy:** `-(y*log(p) + (1-y)*log(1-p))` with `p = sigmoid(z)`.
3. **Categorical cross-entropy:** `-log(p_correct_class)` with `p = softmax(logits)`. Only the probability of the true class matters.
4. Cross-entropy is minimised when predicted probabilities match the true labels.

**Example:** 3 classes, true class is index 0.
- Model A probabilities `[0.659, 0.242, 0.099]`: loss = `-ln(0.659)` = 0.417.
- Model B probabilities `[0.10, 0.80, 0.10]`: loss = `-ln(0.10)` = 2.303.
- Model B is confidently wrong and pays about 5.5 times more.

**In production:**
- LLM pretraining minimises cross-entropy of the next token. **Perplexity** = `e^(average cross-entropy)`; lower is better. A loss of 2.0 corresponds to perplexity of about 7.4: roughly as uncertain as choosing among 7.4 equally likely tokens.
- In PyTorch, `nn.CrossEntropyLoss` expects raw logits (it applies log-softmax internally). Applying softmax yourself first is a classic bug.

## 3. Gradient descent and optimizers

### 3.1 Gradient descent intuition

**In one line:** Gradient descent repeatedly moves the weights a small step in the direction that reduces the loss the fastest.

**Analogy:** You are on a foggy hill and want to reach the valley. You cannot see far, but you can feel the slope under your feet. You take a step downhill, feel again, step again. The **gradient** is the slope; the **learning rate** is your step size.

**How it works:**
1. Compute the loss for current weights.
2. Compute the gradient `dL/dw` for each weight: how much the loss changes if `w` increases slightly.
3. Update: `w = w - learning_rate * dL/dw`.
4. Repeat until the loss stops decreasing.

**Example:** Loss `L(w) = (w - 3)^2`, start at `w = 0`, learning rate 0.1.
- Gradient `dL/dw = 2(w - 3) = -6`. New `w = 0 - 0.1 * (-6) = 0.6`.
- Next: gradient `2(0.6 - 3) = -4.8`, `w = 0.6 + 0.48 = 1.08`.
- After about 20 steps `w` is close to 3, the minimum.

**In production:**
- Real loss surfaces have millions or billions of dimensions, but the same step rule applies to every weight in parallel.
- Training curves (loss vs step) are your main health dashboard, like a latency graph for a service.

### 3.2 Learning rate

**In one line:** The learning rate controls step size; too high diverges, too low crawls, and schedules change it during training.

**Analogy:** Like an autoscaler's step size: too aggressive and it oscillates, too timid and it never catches up.

**How it works:**
1. **Too high:** loss jumps around or becomes NaN (not a number).
2. **Too low:** loss decreases very slowly; wastes GPU hours.
3. **Warmup:** start small and increase over the first few hundred or thousand steps, to stabilise early training.
4. **Decay schedule:** reduce the rate over time (cosine decay, linear decay, step decay) to settle into a good minimum.

**Example:** With the `(w - 3)^2` example, learning rate 1.1 gives gradient steps that overshoot: `w` goes 0 -> 6.6 -> -1.32 -> 8.18 -> ... and diverges, because each step overshoots by more than the last. Learning rate 0.001 needs thousands of steps.

**In production:**
- Typical starting points: Adam/AdamW around `1e-3` for small networks; fine-tuning pretrained transformers often uses much smaller rates (roughly `1e-5` to `5e-5` for full fine-tuning; LoRA often uses larger, around `1e-4` to `2e-4`). Always validate on your setup.
- Warmup + cosine decay is a common default for transformer training.
- A loss spike to NaN is often a learning rate that is too high, or an FP16 overflow.

### 3.3 Batch, mini-batch and stochastic gradient descent

**In one line:** Instead of computing the gradient on all data (slow) or one example (noisy), we use mini-batches of examples.

**Analogy:** Like batching writes to a database: one row at a time is slow, all rows at once does not fit in memory, a batch of 64-512 is the practical middle.

**How it works:**
1. **Batch gradient descent:** gradient over the full dataset per step. Accurate but slow and memory-heavy.
2. **Stochastic gradient descent (SGD):** one example per step. Fast but noisy.
3. **Mini-batch SGD:** gradient averaged over a batch (for example 32-1024 examples). This is what everyone uses; people often still call it "SGD".
4. The noise from mini-batches actually helps escape poor regions and can improve generalisation.

**Example:** 60,000 training images, batch size 64: one epoch = 60,000 / 64 = 937.5, so **938 iterations** (the last batch is partial unless you drop it).

**In production:**
- Batch size is usually limited by GPU memory. Use **gradient accumulation** to simulate a larger batch: run 8 batches of 32, accumulate gradients, then step once (effective batch 256).
- Larger batches often need a larger learning rate (with warmup).

### 3.4 Epochs, batch size and iterations

**In one line:** An iteration (step) processes one batch; an epoch is one full pass over the training data.

**Analogy:** An epoch is one full table scan; an iteration is one page of that scan.

**How it works:**
1. `iterations_per_epoch = ceil(dataset_size / batch_size)`.
2. `total_steps = iterations_per_epoch * epochs`.
3. Classic deep learning trains for several to hundreds of epochs. Large LLM pretraining often does about one pass (or a little more) over a huge dataset and is measured in tokens rather than epochs.

**Example:** 1,000,000 examples, batch 256, 10 epochs: `ceil(1,000,000 / 256) = 3,907` steps per epoch, `39,070` steps total.

**In production:**
- Use early stopping on validation loss instead of a fixed large epoch count.
- Shuffle data every epoch so batches differ.

### 3.5 Momentum, Adam and AdamW

**In one line:** Adam adapts the step size per weight using running averages of gradients and squared gradients; AdamW fixes how weight decay is applied and is the default for transformers.

**Analogy:** Plain SGD is walking downhill step by step. Momentum is a ball that builds speed in consistent directions. Adam is a ball that also gets a per-dimension speed limit based on how bumpy that direction has been.

**How it works:**
1. **SGD with momentum:** keep a running average of gradients `v = 0.9*v + g`, update `w = w - lr*v`. Smooths noise, speeds up consistent directions.
2. **Adam:** keep `m` (average gradient, first moment) and `v` (average squared gradient, second moment). Update `w = w - lr * m_hat / (sqrt(v_hat) + eps)`. Weights with large, noisy gradients get smaller steps. Default betas `0.9` and `0.999`.
3. **AdamW:** applies weight decay directly to the weights (`w = w - lr*lambda*w`) instead of adding L2 to the gradient, which interacts badly with Adam's scaling. Introduced in "Decoupled Weight Decay Regularization" (Loshchilov and Hutter).

**Example:** For a weight with gradients `[10, -9, 11, -10]` (noisy, sign flipping), momentum mostly cancels out and Adam's large `v` shrinks the step. For a weight with gradients `[0.1, 0.1, 0.1, 0.1]` (small but consistent), Adam's step is relatively large because `m / sqrt(v)` is close to 1.

**In production:**
- AdamW is the default optimizer for transformers and most fine-tuning.
- Adam stores two extra values per parameter (`m` and `v`), so optimizer state is 2x the parameter count. This is a major part of training memory (see section 7.3).
- Memory-saving variants exist (8-bit optimizers, Adafactor) when memory is tight.

## 4. Backpropagation

### 4.1 What backpropagation does

**In one line:** Backpropagation uses the chain rule to compute the gradient of the loss with respect to every weight, layer by layer, from the output back to the input.

**Analogy:** Like distributed tracing in reverse: the final error is attributed back through each service (layer) according to how much each contributed.

**How it works:**
1. **Forward pass:** compute and store each layer's outputs (activations).
2. **Loss:** compare output to label.
3. **Backward pass:** start with `dL/d(output)`, then for each layer going backwards use the chain rule: `dL/dw = dL/d(out) * d(out)/dw`.
4. Each layer passes `dL/d(input)` to the layer before it.
5. The optimizer then updates all weights.

**Example:** See the numeric walk-throughs below.

**In production:**
- Frameworks do this automatically (PyTorch autograd records operations during the forward pass and replays them backwards when you call `loss.backward()`).
- Storing activations for the backward pass is a major memory cost. **Activation checkpointing** (gradient checkpointing) discards some and recomputes them during backward: less memory, about 20-30% more compute is a commonly cited ballpark.

### 4.2 Tiny numeric example: one weight

**In one line:** One weight, one bias, one example, one update, with real numbers.

**Analogy:** Like stepping through a single request in a debugger before trusting the whole system.

**How it works:**
1. Model: `y_hat = w*x + b`. Loss: `L = (y_hat - y)^2`.
2. Start: `x = 2`, `y = 3`, `w = 0.5`, `b = 0`, learning rate `0.1`.
3. Forward: `y_hat = 0.5*2 + 0 = 1.0`. Loss: `(1 - 3)^2 = 4.0`.
4. Backward:
   - `dL/dy_hat = 2*(y_hat - y) = 2*(1 - 3) = -4`.
   - `dy_hat/dw = x = 2`, so `dL/dw = -4 * 2 = -8`.
   - `dy_hat/db = 1`, so `dL/db = -4`.
5. Update:
   - `w = 0.5 - 0.1*(-8) = 1.3`.
   - `b = 0 - 0.1*(-4) = 0.4`.
6. New forward: `y_hat = 1.3*2 + 0.4 = 3.0`. Loss = 0.

**Example:** That is the full example above. In real training the loss does not drop to zero in one step; this toy was chosen so the arithmetic is clean.

**In production:**
- The sign tells the direction: negative gradient means "increase this weight to reduce loss".
- The magnitude depends on both the error and the input; large inputs produce large gradients, one reason we normalise features.

### 4.3 Tiny numeric example: two layers with ReLU

**In one line:** The chain rule passes the error through the second layer's weight and the ReLU to reach the first layer's weight.

**Analogy:** Like blame flowing upstream: the downstream service passes the error back, scaled by how much it amplified the upstream input.

**How it works:**
1. Model: `z1 = w1*x`, `h = relu(z1)`, `y_hat = w2*h`. Loss: `L = 0.5*(y_hat - y)^2`.
2. Start: `x = 1`, `y = 2`, `w1 = 0.5`, `w2 = 2.0`, learning rate `0.1`.
3. Forward:
   - `z1 = 0.5*1 = 0.5`, `h = relu(0.5) = 0.5`.
   - `y_hat = 2.0*0.5 = 1.0`.
   - `L = 0.5*(1.0 - 2)^2 = 0.5`.
4. Backward:
   - `dL/dy_hat = y_hat - y = -1.0`.
   - `dL/dw2 = dL/dy_hat * h = -1.0 * 0.5 = -0.5`.
   - `dL/dh = dL/dy_hat * w2 = -1.0 * 2.0 = -2.0`.
   - `dh/dz1 = 1` (because `z1 > 0`; it would be 0 if `z1 < 0`).
   - `dL/dz1 = -2.0 * 1 = -2.0`.
   - `dL/dw1 = dL/dz1 * x = -2.0 * 1 = -2.0`.
5. Update:
   - `w2 = 2.0 - 0.1*(-0.5) = 2.05`.
   - `w1 = 0.5 - 0.1*(-2.0) = 0.7`.
6. New forward: `h = 0.7`, `y_hat = 2.05*0.7 = 1.435`, `L = 0.5*(1.435 - 2)^2 = 0.160`. Loss dropped from 0.5 to 0.16.

**Example:** Notice how `w1`'s gradient was multiplied by `w2` (2.0) and the ReLU derivative (1). If the ReLU input had been negative, `w1` would get zero gradient: that is the "dead ReLU" problem in miniature.

**In production:**
- In a deep network, the gradient for an early layer is a long product of such factors. If they are mostly below 1, the product vanishes; if mostly above 1, it explodes. That leads to the next section.

## 5. Training stability: gradients, normalization, residuals, initialization, dropout

### 5.1 Vanishing and exploding gradients

**In one line:** In deep networks, gradients are products of many per-layer factors; they can shrink to almost zero (vanishing) or grow huge (exploding), stopping or destabilising learning.

**Analogy:** Like retry amplification across many services: a small factor per hop compounds into a huge storm, or a small loss per hop compounds into nothing reaching the end.

**How it works:**
1. Backprop multiplies derivatives layer by layer.
2. Sigmoid's derivative is at most 0.25. Across 10 sigmoid layers: `0.25^10` is about `9.5e-7`. Early layers barely learn.
3. If weights are too large, factors above 1 compound: `1.5^50` is about `6.4e8`. Updates blow up, loss becomes NaN.
4. RNNs suffer badly because they apply the same weights at every time step, so long sequences mean long products.

**Example:** A 20-layer sigmoid network trained on MNIST: the last layers learn, the first layers' weights barely change, accuracy stalls. Switch to ReLU + good initialization + normalization and it trains normally.

**In production:**
- Fixes: ReLU/GELU activations, careful initialization, normalization layers, residual connections, **gradient clipping** (cap the global gradient norm, for example at 1.0), lower learning rate.
- Monitor gradient norms per layer in your experiment tracker; a sudden spike often precedes a loss spike.

### 5.2 Batch normalization and layer normalization

**In one line:** Normalization layers rescale activations to a stable range (mean 0, variance 1, then learned scale and shift), making deep networks train faster and more reliably.

**Analogy:** Like normalising message sizes or rate limits between pipeline stages so one stage's spikes do not overwhelm the next.

**How it works:**
1. **Batch norm:** for each feature, compute mean and variance **across the batch**, normalise, then apply learned `gamma` (scale) and `beta` (shift). At inference it uses running averages collected during training.
2. **Layer norm:** for each example, compute mean and variance **across its features**, normalise, then scale and shift. No dependence on batch size.
3. **RMSNorm:** a simpler variant of layer norm that only rescales by the root mean square (no mean subtraction). Used in many modern LLMs.

**Example:** One token's hidden vector `[2.0, 4.0, 6.0, 8.0]`. Layer norm: mean 5.0, variance 5.0, std about 2.236. Normalised: `[-1.342, -0.447, 0.447, 1.342]`, then multiplied by `gamma` and shifted by `beta`.

**In production:**
- CNNs often use batch norm. Transformers use layer norm or RMSNorm because sequence lengths vary and batch statistics are awkward for text and for small or variable batches.
- Batch norm bug: forgetting `model.eval()` at inference means batch statistics of the current request are used, so predictions change with batch composition.

### 5.3 Residual (skip) connections

**In one line:** A residual connection adds a layer's input to its output (`out = x + f(x)`), giving gradients a shortcut path and making very deep networks trainable.

**Analogy:** Like a bypass lane on a highway: traffic (gradient) can skip congested junctions and still reach early layers.

**How it works:**
1. Instead of learning `out = f(x)`, the layer learns the change: `out = x + f(x)`.
2. During backprop, the derivative of `x + f(x)` includes a `+1` term, so the gradient can flow straight through even if `f`'s gradient is tiny.
3. Introduced by ResNet (He et al., 2015), which trained networks with over 100 layers.

**Example:** A 56-layer plain CNN can perform worse than a 20-layer plain CNN even on training data (the "degradation" problem reported in the ResNet paper). With residual connections, deeper networks train better.

**In production:**
- Every transformer block uses two residual connections (around attention and around the feed-forward layer). Without them, stacking dozens of layers would not train reliably.

### 5.4 Weight initialization

**In one line:** Initial weights must be random (to break symmetry) and scaled to the layer size so that activations and gradients neither vanish nor explode at the start.

**Analogy:** Like setting sensible default timeouts and pool sizes: bad defaults make the system unstable before it ever handles real load.

**How it works:**
1. **All zeros is wrong:** every neuron in a layer computes the same thing and receives the same gradient forever.
2. **Xavier/Glorot init:** variance about `2 / (fan_in + fan_out)`; suited to tanh/sigmoid.
3. **He/Kaiming init:** variance about `2 / fan_in`; suited to ReLU.
4. Frameworks apply sensible defaults per layer type.

**Example:** A layer with 784 inputs using He init draws weights from a normal distribution with std `sqrt(2/784)`, about 0.0505.

**In production:**
- You rarely set this by hand; you mostly start from **pretrained** weights, which is the best initialization of all (transfer learning, section 6.4).

### 5.5 Dropout

**In one line:** During training, randomly set a fraction of activations to zero so the network cannot rely on any single neuron; at inference, use all neurons.

**Analogy:** Like chaos engineering: randomly kill instances during testing so the system learns not to depend on any one of them.

**How it works:**
1. With dropout rate `p = 0.2`, each activation is zeroed with probability 0.2 on each training step.
2. Surviving activations are scaled by `1 / (1 - p)` so the expected value stays the same ("inverted dropout").
3. At inference (`model.eval()`), dropout is switched off.

**Example:** Hidden vector `[1.0, 2.0, 3.0, 4.0, 5.0]` with `p = 0.2`. Random mask drops index 2: `[1.25, 2.5, 0, 5.0, 6.25]`.

**In production:**
- Common in MLPs and older networks with rates 0.1-0.5. Many large LLMs are pretrained with little or no dropout because the dataset is so large that overfitting is less of a concern; it may be used during fine-tuning (for example LoRA dropout).
- Forgetting `model.eval()` keeps dropout active at inference and makes predictions random.

## 6. Architectures: CNNs, RNNs and transfer learning

### 6.1 Convolutional neural networks (CNNs)

**In one line:** CNNs slide small learned filters across an image to detect local patterns (edges, textures, shapes), sharing the same weights at every position.

**Analogy:** Like a regex or pattern matcher sliding over a log stream: the same pattern is checked at every position, and matches anywhere count.

**How it works:**
1. **Convolution:** a small kernel (for example 3x3) is multiplied element-wise with each 3x3 patch and summed, producing a **feature map**. Many kernels = many feature maps (channels).
2. **Weight sharing:** the same kernel is used at all positions, so far fewer parameters than a dense layer and built-in translation tolerance.
3. **Pooling:** downsample (for example 2x2 max pooling keeps the largest of each 4 values), halving width and height.
4. **Stacking:** early layers detect edges, middle layers textures and parts, later layers objects.
5. **Output size:** `(W - K + 2P) / S + 1` for width `W`, kernel `K`, padding `P`, stride `S`.

**Example:** MNIST image 28x28x1.
- Conv 3x3, 32 filters, padding 1, stride 1: output 28x28x32. Parameters: `3*3*1*32 + 32 = 320`.
- Max pool 2x2: 14x14x32.
- Conv 3x3, 64 filters, padding 1: 14x14x64. Parameters: `3*3*32*64 + 64 = 18,496`.
- Compare: a dense layer from 784 pixels to 32 units already has 25,120 parameters and ignores spatial structure.

**In production:**
- Use cases: image classification, object detection, OCR, medical imaging, defect detection in manufacturing, also 1D convolutions on audio and time series.
- Well-known families: ResNet, EfficientNet, MobileNet (for mobile/edge). Vision transformers (ViT) now compete with or beat CNNs at large scale, but CNNs remain strong and efficient, especially on smaller data and edge devices.

### 6.2 RNNs, LSTMs and GRUs

**In one line:** Recurrent neural networks process sequences one step at a time, carrying a hidden state as memory; LSTMs and GRUs add gates to remember information for longer.

**Analogy:** Like a stateful stream processor that reads events one by one and updates a running state object.

**How it works:**
1. **RNN:** `h_t = tanh(W_x * x_t + W_h * h_{t-1} + b)`. The same weights are used at every time step.
2. Problem: gradients through many time steps vanish or explode, so plain RNNs forget long-range information.
3. **LSTM (long short-term memory):** adds a **cell state** plus three gates (forget, input, output) that decide what to keep, add and expose. Gradients flow better through the cell state.
4. **GRU (gated recurrent unit):** a simpler variant with two gates (update, reset); often similar quality with fewer parameters.

**Example:** Sentiment of "The movie was not good at all". An RNN reads word by word; to get it right it must remember "not" when it reaches "good". LSTMs handle this much better than plain RNNs.

**In production:**
- LSTMs powered speech recognition, machine translation and text models in the mid-2010s.
- Still used in some time-series and streaming/edge scenarios where step-by-step state is natural and cheap.

### 6.3 Why transformers replaced RNNs

**In one line:** Transformers process all tokens in parallel with attention, which trains much faster on GPUs and connects distant words directly, while RNNs must go step by step.

**Analogy:** RNN = processing a Kafka partition strictly one message at a time. Transformer = loading the whole batch and letting every message look up any other message directly.

**How it works:**
1. **Sequential bottleneck:** an RNN cannot compute step 100 before step 99. Training cannot use GPU parallelism across time.
2. **Long-range memory:** information from token 1 must survive 99 updates to reach token 100. Attention connects them in one step.
3. **Scaling:** transformers scale smoothly with more data, parameters and compute; this enabled modern LLMs.
4. Trade-off: attention cost grows quadratically with sequence length, while RNN cost grows linearly. Long-context techniques address this (see [Module 03](03-nlp-embeddings-and-transformers.md)).

**Example:** Translating a 50-word sentence: an RNN encoder needs 50 sequential steps; a transformer encoder processes all 50 tokens in one parallel pass per layer.

**In production:**
- Some newer architectures (state-space models such as Mamba, and hybrids) revisit recurrence for long sequences with linear cost. Treat these as an active research area; transformers are still the mainstream for LLMs.

### 6.4 Transfer learning and pretrained models

**In one line:** Start from a model already trained on a large dataset and adapt it to your task, instead of training from scratch.

**Analogy:** Like hiring an experienced engineer and onboarding them to your domain rather than training someone from zero.

**How it works:**
1. **Pretrain:** a large model learns general features on huge data (ImageNet images, internet text).
2. **Feature extraction:** freeze the pretrained layers, train only a new small head on your data.
3. **Fine-tuning:** unfreeze some or all layers and train with a small learning rate.
4. **Parameter-efficient fine-tuning (PEFT):** train only small added parameters such as LoRA adapters (see [Module 08](08-fine-tuning-and-model-adaptation.md)).

**Example:** Detect damaged packages from 2,000 labelled photos. Training a CNN from scratch overfits. Take a ResNet pretrained on ImageNet, replace the final layer with a 2-class head, train for a few epochs: strong accuracy with a fraction of the data and compute.

**In production:**
- Default approach for vision, NLP and audio. Hugging Face Hub and framework model zoos host many pretrained models.
- Check the license and the training data provenance of pretrained models before shipping.
- LLM usage is the extreme form: you usually use the pretrained model through prompting or RAG and only fine-tune when needed.

## 7. Hardware, tensors and precision

### 7.1 Tensors

**In one line:** A tensor is a multi-dimensional array of numbers with a shape and a data type; it is the data structure of deep learning.

**Analogy:** Like a typed, multi-dimensional `float[][][]` array with metadata (shape, dtype, device), similar to how a ByteBuffer has a size and byte order.

**How it works:**
1. Scalar: shape `[]`. Vector: `[768]`. Matrix: `[32, 768]`. 3D: `[batch, seq_len, hidden]` such as `[8, 512, 768]`.
2. Every tensor has a dtype (`float32`, `bfloat16`, `int8`) and a device (`cpu`, `cuda:0`).
3. Operations broadcast and batch automatically.

**Example:** A batch of 8 text sequences, 512 tokens each, hidden size 768: tensor `[8, 512, 768]` = 3,145,728 numbers = about 12.6 MB in FP32 or 6.3 MB in BF16.

**In production:**
- Mismatched devices (`cpu` vs `cuda`) and shapes are the most common runtime errors.
- Data loading (moving tensors from CPU to GPU) can bottleneck training; use multiple data loader workers and pinned memory.

### 7.2 Why GPUs and TPUs: matrix multiplication and FLOPs

**In one line:** Neural networks are dominated by matrix multiplications, which are massively parallel, and GPUs/TPUs are built to do thousands of multiply-adds at once.

**Analogy:** A CPU is a few very fast senior engineers; a GPU is thousands of junior engineers doing the same simple task in parallel. For bulk arithmetic, the crowd wins.

**How it works:**
1. Multiplying an `[m, k]` matrix by a `[k, n]` matrix takes about `2*m*k*n` FLOPs (floating point operations: one multiply and one add per term).
2. GPUs have thousands of cores and special **tensor cores** for low-precision matrix math. TPUs (Google's tensor processing units) use systolic arrays specialised for matrix multiplication.
3. Speed is limited by either compute (FLOPs per second) or **memory bandwidth** (bytes per second moving weights and activations). Many inference workloads are memory-bandwidth bound.
4. A rough rule for transformer training compute: about `6 * N * D` FLOPs, where `N` is parameters and `D` is training tokens (from scaling-law work by Kaplan et al.). Forward is about `2N` per token, backward about `4N`.

**Example:** One `nn.Linear(4096, 4096)` applied to a batch of 1,024 tokens: `2 * 1024 * 4096 * 4096` = about `3.4e10` FLOPs (34 GFLOPs). A model with 7 billion parameters trained on 1 trillion tokens: `6 * 7e9 * 1e12 = 4.2e22` FLOPs.

**In production:**
- Check vendor spec sheets for current GPU FLOPs, memory and bandwidth; they change each generation and depend on precision.
- **GPU utilisation** and **MFU** (model FLOPs utilisation: achieved vs theoretical FLOPs) are key efficiency metrics. Low utilisation often means the data loader or communication is the bottleneck.

### 7.3 Memory: weights, gradients, optimizer state and activations

**In one line:** Training memory = weights + gradients + optimizer state + activations, and with Adam this is many times the size of the weights alone.

**Analogy:** Like JVM heap sizing: the object you care about (weights) is only part of the footprint; buffers and caches (optimizer state, activations) often dominate.

**How it works:**
1. **Inference (weights only, plus KV cache for LLMs):** parameters * bytes per parameter. FP16/BF16 = 2 bytes, INT8 = 1 byte, 4-bit = 0.5 bytes.
2. **Training with Adam in mixed precision**, a commonly used estimate per parameter:
   - BF16/FP16 weights: 2 bytes.
   - BF16/FP16 gradients: 2 bytes.
   - FP32 master copy of weights: 4 bytes.
   - Adam `m` and `v` in FP32: 4 + 4 bytes.
   - Total: about **16 bytes per parameter**, before activations.
3. **Activations** scale with batch size, sequence length, hidden size and number of layers.

**Example:** A 7B-parameter model.
- Inference in BF16: `7e9 * 2 = 14 GB` for weights.
- Full fine-tuning with Adam in mixed precision: `7e9 * 16 = 112 GB` before activations. That does not fit on a single 80 GB GPU, which is why people use multiple GPUs with ZeRO/FSDP, or parameter-efficient methods like LoRA/QLoRA.

**In production:**
- Levers to cut memory: smaller batch with gradient accumulation, activation checkpointing, mixed precision, 8-bit optimizers, sharding (ZeRO/FSDP), LoRA/QLoRA.
- Out-of-memory (OOM) errors are the most common training failure; estimate memory before requesting hardware.

### 7.4 Mixed precision: FP32, FP16, BF16

**In one line:** Train with 16-bit numbers for speed and memory, while keeping critical values in 32-bit for numerical stability.

**Analogy:** Like storing most metrics at lower resolution but keeping financial totals in exact `BigDecimal`.

**How it works:**
1. **FP32:** 32 bits (1 sign, 8 exponent, 23 mantissa). Wide range, high precision. 4 bytes.
2. **FP16:** 16 bits (1 sign, 5 exponent, 10 mantissa). Good precision, but small range (max about 65,504), so small gradients can underflow to 0 and large values overflow. Needs **loss scaling**.
3. **BF16 (bfloat16):** 16 bits (1 sign, 8 exponent, 7 mantissa). Same range as FP32, less precision. Usually no loss scaling needed. Preferred on hardware that supports it.
4. **Mixed precision:** compute matrix multiplications in 16-bit on tensor cores, keep a master FP32 copy of the weights and do sensitive operations (softmax, normalization, loss, optimizer update) in FP32.
5. Lower precisions (FP8 for training on newer hardware; INT8/INT4 for inference via quantization) push further; see [Module 12](12-llm-inference-serving-and-optimization.md).

**Example:** A gradient of `1e-8` underflows to 0 in FP16 (smallest subnormal is about `6e-8`). With loss scaling by 1024, it becomes about `1e-5`, which FP16 can represent (as a subnormal); gradients are unscaled before the update. BF16 represents `1e-8` without scaling thanks to its 8-bit exponent.

**In production:**
- In PyTorch use `torch.autocast` (and `GradScaler` for FP16). BF16 is the common choice for LLM training on modern NVIDIA and TPU hardware.
- Mixed precision often gives a large speedup on tensor-core GPUs and halves activation memory. Watch for NaN losses as a symptom of FP16 overflow.

## 8. Frameworks and the training loop

### 8.1 PyTorch vs TensorFlow vs JAX

**In one line:** PyTorch dominates research and most LLM work, TensorFlow/Keras remains in many existing production stacks, and JAX is popular for large-scale TPU training and research.

**Analogy:** Like choosing between Spring Boot (dominant, flexible), Java EE (mature, still in many enterprises), and a newer functional framework (powerful, smaller community).

**How it works:**
1. **PyTorch:** eager (define-by-run) execution, Pythonic, huge ecosystem (Hugging Face Transformers, PEFT, vLLM, Lightning). `torch.compile` adds graph compilation for speed.
2. **TensorFlow/Keras:** graph execution with `tf.function`, TF Serving, TFLite for mobile. Keras 3 can run on multiple backends.
3. **JAX:** NumPy-like functional API with `jit`, `grad`, `vmap`, `pmap`, strong XLA compilation, common on TPUs (Flax for networks).
4. **Interop and serving:** export to ONNX, TorchScript or framework-specific formats for serving; use inference servers (Triton, TorchServe, vLLM for LLMs).

**Example:** Most open-weight LLMs on Hugging Face ship PyTorch-compatible weights (often in the `safetensors` format).

**In production:**
- For a new team, PyTorch is the safe default because of ecosystem and hiring.
- Java teams typically do not train in Java; they serve via ONNX Runtime, DJL, or call a Python/Triton/vLLM service.

### 8.2 The PyTorch training loop

**In one line:** Every PyTorch training loop repeats five steps per batch: forward, loss, zero gradients, backward, optimizer step.

**Analogy:** Like a consumer loop: poll a batch, process, compute error, commit offsets (update weights), repeat.

**How it works:**
1. `pred = model(x)` (forward).
2. `loss = loss_fn(pred, y)`.
3. `optimizer.zero_grad()` (PyTorch accumulates gradients by default, so clear them).
4. `loss.backward()` (autograd computes gradients).
5. `optimizer.step()` (update weights).
6. Periodically: `model.eval()` + `torch.no_grad()` for validation, then `model.train()` again.

**Example:**

```python
for epoch in range(num_epochs):
    model.train()
    for x, y in train_loader:
        x, y = x.to(device), y.to(device)
        logits = model(x)
        loss = loss_fn(logits, y)
        optimizer.zero_grad()
        loss.backward()
        torch.nn.utils.clip_grad_norm_(model.parameters(), max_norm=1.0)
        optimizer.step()
    model.eval()
    with torch.no_grad():
        val_loss = sum(loss_fn(model(xv.to(device)), yv.to(device)).item()
                       for xv, yv in val_loader) / len(val_loader)
    print(epoch, val_loss)
```

**In production:**
- Classic bugs: forgetting `zero_grad()` (gradients accumulate across steps), forgetting `model.eval()` (dropout and batch norm behave wrongly), computing validation without `no_grad()` (wastes memory), applying softmax before `CrossEntropyLoss`.
- Higher-level wrappers (PyTorch Lightning, Hugging Face `Trainer`, Accelerate) handle device placement, mixed precision, checkpointing and distributed training.

## 9. Distributed training

### 9.1 Data parallelism

**In one line:** Copy the full model to every GPU, give each GPU a different slice of the batch, then average gradients across GPUs before each update.

**Analogy:** Like horizontally scaling stateless consumers in a Kafka consumer group: same code everywhere, different partitions of data, then a sync step.

**How it works:**
1. Each of N GPUs holds a full model copy.
2. Each processes its own mini-batch and computes gradients.
3. **All-reduce** averages gradients across GPUs (over NVLink/InfiniBand).
4. Every GPU applies the same update, so copies stay identical.
5. PyTorch: `DistributedDataParallel` (DDP).

**Example:** 8 GPUs, per-GPU batch 32: effective batch 256, roughly up to 8x throughput minus communication overhead.

**In production:**
- Simple and efficient while the model (plus gradients and optimizer state) fits on one GPU.
- Network bandwidth between GPUs and nodes becomes the bottleneck at scale.

### 9.2 Model, tensor and pipeline parallelism

**In one line:** When the model is too big for one GPU, split the model itself: by tensor (split each layer's matrices across GPUs) or by pipeline (different layers on different GPUs).

**Analogy:** Tensor parallel is like sharding a single huge table across nodes; pipeline parallel is like an assembly line of microservices where each stage owns some layers.

**How it works:**
1. **Tensor parallelism:** a large matrix multiplication is split across GPUs (each holds a slice of the weight matrix) and results are combined. Needs very fast interconnect, so usually within one node (Megatron-LM popularised this).
2. **Pipeline parallelism:** layers 1-12 on GPU 0, 13-24 on GPU 1, and so on. Micro-batches flow through like an assembly line to reduce idle "bubbles".
3. **3D parallelism:** combine data + tensor + pipeline parallelism for the largest models.
4. "Model parallelism" is the umbrella term for splitting the model.

**Example:** A model whose layers do not fit on one GPU: tensor-parallel over 8 GPUs inside a node, pipeline-parallel over 4 nodes, and data-parallel replicas of that whole setup.

**In production:**
- Most teams never configure this by hand; frameworks such as DeepSpeed, Megatron-LM, PyTorch FSDP and managed cloud training services handle it.
- Tensor parallelism is also used at **inference** to serve models too large for one GPU (for example in vLLM).

### 9.3 ZeRO and FSDP

**In one line:** ZeRO (DeepSpeed) and FSDP (PyTorch Fully Sharded Data Parallel) are data parallelism without full replication: optimizer state, gradients and even weights are sharded across GPUs and gathered only when needed.

**Analogy:** Like moving from every node caching the full dataset to a distributed cache where each node holds one shard and fetches others on demand.

**How it works:**
1. **ZeRO stage 1:** shard optimizer state across GPUs.
2. **ZeRO stage 2:** also shard gradients.
3. **ZeRO stage 3 / FSDP full sharding:** also shard the weights; each layer's weights are all-gathered just before use and released after.
4. Optional CPU/NVMe offload trades speed for even more memory headroom.

**Example:** Full fine-tuning a 7B model needs about 112 GB of weights + gradients + Adam state (section 7.3). With ZeRO-3 across 8 GPUs, that is about 14 GB per GPU before activations.

**In production:**
- FSDP or DeepSpeed ZeRO is the common way to fine-tune or pretrain models larger than one GPU.
- More sharding means more communication; it needs good interconnect to stay efficient.

## 10. Training jobs in production

### 10.1 Checkpoints, experiment tracking and reproducibility

**In one line:** Long training jobs save checkpoints regularly so they can resume after failure, and log every run to an experiment tracker so results are comparable and reproducible.

**Analogy:** Checkpoints are like Kafka consumer offsets plus state snapshots in Flink: after a crash you resume from the last snapshot, not from the beginning.

**How it works:**
1. **Checkpoint:** save model weights, optimizer state, learning-rate scheduler state, step number, random states and data loader position every N steps or minutes to durable storage (S3, GCS).
2. **Resume:** on restart, load the latest checkpoint and continue.
3. **Experiment tracking (MLflow, Weights & Biases):** log hyperparameters, code version, dataset version, loss curves, gradient norms, GPU utilisation, evaluation metrics and artifacts.
4. Keep the best checkpoint by validation metric, not just the last one.

**Example:** A 3-day fine-tuning run on 8 GPUs checkpoints every 30 minutes. A node fails at hour 40; the job restarts from the hour-39.5 checkpoint and loses only 30 minutes.

**In production:**
- Optimizer state makes checkpoints large (for Adam, about 3x the FP32 weights), so plan storage and upload time.
- Use async or sharded checkpoint saving for big models so GPUs do not sit idle.

### 10.2 Spot instances, cost and scheduling

**In one line:** Training cost is GPU-hours times price; spot/preemptible instances can be much cheaper but can be reclaimed at any time, so jobs must checkpoint and resume automatically.

**Analogy:** Like running batch workloads on preemptible nodes in Kubernetes: cheap capacity as long as your job is idempotent and restartable.

**How it works:**
1. Estimate compute: FLOPs needed / (GPU FLOPs per second * expected utilisation).
2. Choose instance type by memory first (does it fit?), then throughput.
3. Use spot/preemptible capacity with frequent checkpoints and automatic restart; on-demand or reserved capacity for deadlines.
4. Schedule with Kubernetes (Kubeflow Training Operator, Volcano), Slurm, Ray, or managed services (SageMaker Training, Vertex AI Training, Azure ML).

**Example:** A fine-tuning job needs 8 GPUs for 24 hours = 192 GPU-hours. Multiply by the current price per GPU-hour from your cloud's pricing page. Spot discounts vary by provider, region and GPU type, so check current pricing; plan for preemptions to add some extra wall-clock time.

**In production:**
- Common wastes: GPUs idle waiting on data loading, oversized instances, forgotten notebook GPUs left running, hyperparameter sweeps without early stopping.
- Track cost per experiment in the experiment tracker; set budgets and alerts.
- Before training anything, ask whether a pretrained model plus prompting, RAG or LoRA is enough. It usually costs far less.

## How it works in production

A realistic setup: a team fine-tunes a pretrained vision model (defect detection on a factory line) and occasionally fine-tunes a small open-weight language model. The same platform pattern applies to both.

```mermaid
flowchart LR
    D["Labelled data<br/>(S3 / GCS, versioned)"] --> J["Training job<br/>(K8s / SageMaker / Vertex)"]
    C["Code + config<br/>(git, container image)"] --> J
    J -->|"metrics, params"| T["Experiment tracker<br/>(MLflow / W&B)"]
    J -->|"every 30 min"| CK["Checkpoints<br/>(object storage)"]
    CK -->|"resume on preemption"| J
    J --> E["Evaluation job<br/>(held-out test set)"]
    E -->|"passes gates"| R["Model registry"]
    R --> S["Serving<br/>(Triton / TorchServe / ONNX Runtime)"]
    S --> M["Monitoring<br/>(latency, drift, accuracy)"]
```

- **Data:** images or text in object storage, versioned by snapshot ID; a manifest file lists the exact files and labels used per run.
- **Job definition:** a container image with pinned PyTorch/CUDA versions, a YAML config with hyperparameters, launched on a GPU node pool. Spot instances for experiments, on-demand for release candidates.
- **Training:** pretrained backbone, AdamW, warmup + cosine schedule, BF16 mixed precision, gradient clipping at 1.0, early stopping on validation loss. DDP across the GPUs of one node; FSDP if the model is too big.
- **Observability during training:** loss curves (train and validation), learning rate, gradient norm, GPU utilisation and memory, throughput (images or tokens per second), cost so far.
- **Checkpointing:** every 30 minutes and at each epoch end; keep the best 3 by validation metric; automatic resume on preemption.
- **Evaluation gates:** accuracy/F1 on a frozen test set, per-slice checks (each camera, each product type), latency on target hardware, comparison against the current production model.
- **Serving:** export to ONNX or TorchScript, serve with Triton or ONNX Runtime on GPU (or CPU for small models); dynamic batching to improve GPU throughput; quantization (INT8) if latency or cost requires.
- **Failure modes and handling:**
  - Loss becomes NaN: lower learning rate, check FP16 overflow (switch to BF16 or enable loss scaling), check for bad input data (NaN pixels, empty text).
  - OOM: reduce batch size and use gradient accumulation, enable activation checkpointing, shard with FSDP.
  - Validation loss rises while training loss falls: overfitting; stop early, add augmentation, more data or regularization.
  - GPU utilisation at 30%: data loading bottleneck; more workers, faster storage, preprocessing offline.
  - Results not reproducible: pin seeds, versions, data snapshot; log everything.
- **Numbers to know:** a 7B model needs about 14 GB in BF16 just for weights; full fine-tuning with Adam needs about 16 bytes per parameter before activations; checkpoints with optimizer state are several times the weight size.

## Common mistakes and anti-patterns

- **Applying softmax before `CrossEntropyLoss`.** PyTorch's loss expects raw logits; double softmax makes training slow and wrong.
- **Forgetting `optimizer.zero_grad()`.** Gradients accumulate across steps and updates explode.
- **Forgetting `model.eval()` at inference.** Dropout stays on and batch norm uses batch statistics; predictions become random or batch-dependent.
- **Learning rate copied from a blog without a sweep.** Too high gives NaN; too low wastes GPU-days. Do a quick learning-rate range test.
- **Training from scratch when a pretrained model exists.** Wastes data, money and time. Start from pretrained weights.
- **No checkpointing on spot instances.** One preemption loses days of work.
- **Ignoring GPU utilisation.** Paying for expensive GPUs that wait on a slow data loader.
- **Requesting hardware without a memory estimate.** OOM on day one, or overpaying for idle memory. Estimate weights, gradients, optimizer state and activations first.
- **Only watching training loss.** It always goes down. Validation loss and task metrics decide.
- **Evaluating on augmented or leaked data.** Same leakage rules as Module 01 apply to deep learning.
- **Using FP16 without loss scaling.** Small gradients underflow to zero; prefer BF16 where supported.

## Tech lead lens

- **Train, fine-tune or just use?** Most product teams should use pretrained models via APIs or open weights, adapt with prompting/RAG, and fine-tune only with a clear eval showing the gap. Pretraining from scratch is rarely justified outside large labs.
- **Hardware budget.** Estimate memory (bytes per parameter) and compute (`6 * N * D` for training) before asking for GPUs. Present cost as GPU-hours times the current price, with spot vs on-demand options.
- **Platform choices.** Managed training (SageMaker, Vertex AI, Azure ML) vs Kubernetes + Kubeflow/Ray vs Slurm. Managed is faster to start; self-managed is cheaper at scale and more flexible.
- **Team skills.** Backend engineers can own data pipelines, job orchestration, checkpointing, serving and monitoring. You need at least one person who can debug training dynamics (loss curves, learning rates, NaNs).
- **What to measure:** time-to-train, cost per experiment, GPU utilisation/MFU, validation metric vs baseline, inference latency and cost per 1,000 predictions.
- **How to explain to stakeholders:** "Training is a one-off build cost; inference is the running cost. We will reuse a pretrained model to cut build cost by orders of magnitude and size the serving fleet for our traffic."
- **Risk management:** pin versions, keep reproducible runs, keep the previous model deployable for instant rollback.

## Hands-on lab

**Goal:** Train a small MLP on MNIST (handwritten digits, 60,000 training and 10,000 test images of 28x28 pixels) with PyTorch, and understand every line.

**Step 1: set up**

```bash
python -m venv .venv && source .venv/bin/activate
pip install torch torchvision
```

**Step 2: the full script (`mnist_mlp.py`)**

```python
import torch
from torch import nn
from torch.utils.data import DataLoader, random_split
from torchvision import datasets, transforms

torch.manual_seed(42)                                     # 1. reproducibility
device = "cuda" if torch.cuda.is_available() else (
    "mps" if torch.backends.mps.is_available() else "cpu")  # 2. pick hardware

transform = transforms.Compose([
    transforms.ToTensor(),                                # 3. image -> tensor in [0, 1], shape [1, 28, 28]
    transforms.Normalize((0.1307,), (0.3081,)),           # 4. standardise with MNIST mean/std
])
full_train = datasets.MNIST("data", train=True, download=True, transform=transform)
test_ds = datasets.MNIST("data", train=False, download=True, transform=transform)
train_ds, val_ds = random_split(full_train, [54_000, 6_000])  # 5. hold out validation

train_loader = DataLoader(train_ds, batch_size=64, shuffle=True)   # 6. mini-batches, shuffled
val_loader = DataLoader(val_ds, batch_size=256)
test_loader = DataLoader(test_ds, batch_size=256)

class MLP(nn.Module):
    def __init__(self):
        super().__init__()
        self.net = nn.Sequential(
            nn.Flatten(),                 # 7. [B, 1, 28, 28] -> [B, 784]
            nn.Linear(784, 128),          # 8. 100,480 parameters
            nn.ReLU(),                    # 9. non-linearity
            nn.Dropout(0.2),              # 10. regularization (training only)
            nn.Linear(128, 10),           # 11. 1,290 parameters -> 10 logits
        )
    def forward(self, x):
        return self.net(x)                # 12. raw logits, no softmax

model = MLP().to(device)
print("parameters:", sum(p.numel() for p in model.parameters()))   # expect 101,770

loss_fn = nn.CrossEntropyLoss()           # 13. applies log-softmax internally
optimizer = torch.optim.AdamW(model.parameters(), lr=1e-3, weight_decay=0.01)  # 14.

def evaluate(loader):
    model.eval()                          # 15. dropout off
    correct, total, loss_sum = 0, 0, 0.0
    with torch.no_grad():                 # 16. no gradient tracking -> less memory
        for x, y in loader:
            x, y = x.to(device), y.to(device)
            logits = model(x)
            loss_sum += loss_fn(logits, y).item() * len(y)
            correct += (logits.argmax(dim=1) == y).sum().item()
            total += len(y)
    return loss_sum / total, correct / total

best_val, patience, bad_epochs = float("inf"), 2, 0
for epoch in range(10):
    model.train()                         # 17. dropout on
    for x, y in train_loader:             # 18. about 844 iterations per epoch (54,000 / 64)
        x, y = x.to(device), y.to(device)
        logits = model(x)                 # 19. forward pass
        loss = loss_fn(logits, y)         # 20. loss
        optimizer.zero_grad()             # 21. clear old gradients
        loss.backward()                   # 22. backpropagation
        optimizer.step()                  # 23. update weights
    val_loss, val_acc = evaluate(val_loader)
    print(f"epoch {epoch+1}: val_loss={val_loss:.4f} val_acc={val_acc:.4f}")
    if val_loss < best_val:               # 24. early stopping + best checkpoint
        best_val, bad_epochs = val_loss, 0
        torch.save(model.state_dict(), "best_mlp.pt")
    else:
        bad_epochs += 1
        if bad_epochs >= patience:
            print("early stopping")
            break

model.load_state_dict(torch.load("best_mlp.pt"))
test_loss, test_acc = evaluate(test_loader)   # 25. test set used once
print(f"test_acc={test_acc:.4f}")
```

**Line-by-line notes on the important parts:**
- Lines 3-4: normalising inputs keeps gradients well scaled (section 4.2: input size affects gradient size).
- Line 5: validation split is separate from the test set; we tune and early-stop on validation only.
- Line 12: return logits; `CrossEntropyLoss` does log-softmax for numerical stability.
- Line 14: AdamW with a common default learning rate for small networks.
- Lines 15-16 and 17: switching between `eval()` and `train()` changes dropout behaviour.
- Lines 19-23: the five-step loop from section 8.2.
- Line 24: save the best checkpoint by validation loss, the same habit used for large jobs.

**Expected result:**
- Parameter count printed: 101,770.
- Validation accuracy above 95% after the first epoch and typically around 97-98% after a few epochs. Exact values vary by seed and hardware.
- Runs in a few minutes on a laptop CPU.

**Experiments to build intuition:**
1. Set `lr=1.0`. Watch loss jump or become NaN. Set `lr=1e-5`. Watch it crawl.
2. Remove `nn.ReLU()`. Accuracy drops toward that of a linear model (roughly low 90s), showing why non-linearity matters.
3. Remove `optimizer.zero_grad()`. Training degrades because gradients accumulate.
4. Replace the MLP with a small CNN (two `Conv2d` + `MaxPool2d` layers). Accuracy typically rises to around 99%.
5. Add `with torch.autocast(device_type="cuda", dtype=torch.bfloat16):` around the forward pass on a GPU and compare speed.

**Java note:** export with `torch.onnx.export(model, torch.randn(1, 1, 28, 28), "mnist.onnx")` and serve it from Spring Boot with ONNX Runtime Java or DJL, as shown in [Module 01](01-ai-ml-foundations.md).

## Interview questions and answers

### Basic

**Q1. What is an artificial neuron?** `Basic`

<details><summary>Answer</summary>

- A function that computes a weighted sum of inputs plus a bias, then applies an activation: `a = f(w . x + b)`.
- Weights express importance of each input; the bias shifts the threshold.
- Example: `x = [2, 3]`, `w = [0.5, -1]`, `b = 1` gives `z = -1`; ReLU outputs 0, sigmoid outputs 0.269.
- In practice a layer computes many neurons at once as a matrix multiplication.

**What the interviewer looks for:** The formula, and the link to matrix multiplication.
**Likely follow-up:** "How is this related to logistic regression?" A single neuron with a sigmoid activation is logistic regression.

</details>

**Q2. Why do neural networks need non-linear activation functions?** `Basic`

<details><summary>Answer</summary>

- Without them, stacked linear layers collapse into one linear transformation (`W2 W1 x = W x`).
- Non-linearity lets networks model complex functions such as XOR, image features and language.
- Common choices: ReLU and GELU in hidden layers, softmax or sigmoid on outputs.

**What the interviewer looks for:** The collapse argument.
**Likely follow-up:** "Why is ReLU popular?" Cheap to compute, gradient 1 for positive inputs, which reduces vanishing gradients.

</details>

**Q3. What is the difference between an epoch, a batch and an iteration?** `Basic`

<details><summary>Answer</summary>

- Batch: the group of examples processed together in one step.
- Iteration (step): one forward + backward + update on one batch.
- Epoch: one full pass over the training dataset.
- Example: 60,000 examples, batch 64: 938 iterations per epoch; 10 epochs = 9,380 steps.

**What the interviewer looks for:** Correct arithmetic.
**Likely follow-up:** "How do LLM teams measure training length?" Usually in tokens processed, often close to one pass over the data.

</details>

**Q4. Explain gradient descent in simple terms.** `Basic`

<details><summary>Answer</summary>

- Training minimises the loss. The gradient says which direction increases the loss fastest.
- Step in the opposite direction: `w = w - lr * gradient`.
- Repeat over many mini-batches.
- Analogy: walking down a foggy hill by feeling the slope.
- Example: `L = (w - 3)^2`, `w = 0`, `lr = 0.1`: gradient -6, new `w = 0.6`, moving toward 3.

**What the interviewer looks for:** Intuition plus the update rule.
**Likely follow-up:** "What happens if the learning rate is too high?" The steps overshoot, loss oscillates or diverges to NaN.

</details>

**Q5. What is the difference between MSE and cross-entropy loss, and when do you use each?** `Basic`

<details><summary>Answer</summary>

- MSE: `mean((y - y_hat)^2)` for regression (predicting numbers).
- Cross-entropy: `-log(p_true_class)` for classification; punishes confident wrong predictions heavily.
- Example: true class probability 0.66 gives loss 0.42; probability 0.10 gives loss 2.30.
- LLMs are trained with cross-entropy on the next token.

**What the interviewer looks for:** Correct pairing with task type.
**Likely follow-up:** "Why not use MSE for classification?" With sigmoid/softmax outputs it gives weak gradients when predictions are confidently wrong, so learning is slow; cross-entropy gives strong gradients there.

</details>

**Q6. What is transfer learning and why is it the default?** `Basic`

<details><summary>Answer</summary>

- Reuse a model pretrained on large data and adapt it to your task.
- Options: freeze the backbone and train a new head, fine-tune all or some layers, or use parameter-efficient methods (LoRA).
- Needs far less data and compute than training from scratch.
- Example: ImageNet-pretrained ResNet fine-tuned on 2,000 defect photos.

**What the interviewer looks for:** Understanding of why pretrained features generalise.
**Likely follow-up:** "When would you train from scratch?" When your data is very different from anything pretrained models saw and you have lots of it, or for licensing/control reasons.

</details>

### Intermediate

**Q7. Walk me through backpropagation with a small example.** `Intermediate`

<details><summary>Answer</summary>

- Forward: `y_hat = w*x + b` with `x = 2`, `w = 0.5`, `b = 0` gives `y_hat = 1`; target `y = 3`; loss `(1 - 3)^2 = 4`.
- Backward with the chain rule: `dL/dy_hat = 2*(1 - 3) = -4`; `dL/dw = -4 * x = -8`; `dL/db = -4`.
- Update with `lr = 0.1`: `w = 1.3`, `b = 0.4`; new prediction 3.0.
- In deep networks, each layer passes `dL/d(input)` backwards and multiplies by its local derivative.
- Frameworks implement this with autograd.

**What the interviewer looks for:** Chain rule, the role of stored activations, and correct signs.
**Likely follow-up:** "Why does backprop need a lot of memory?" It must keep forward activations to compute gradients; activation checkpointing trades compute for memory.

</details>

**Q8. Compare SGD, SGD with momentum, Adam and AdamW.** `Intermediate`

<details><summary>Answer</summary>

- SGD: `w -= lr * g`. Simple, can generalise well, needs careful tuning.
- Momentum: running average of gradients smooths noise and accelerates consistent directions.
- Adam: per-parameter adaptive steps using first and second moments of gradients; fast and robust defaults (`beta1 = 0.9`, `beta2 = 0.999`).
- AdamW: Adam with weight decay decoupled from the gradient update; standard for transformers.
- Memory: Adam/AdamW store two extra values per parameter.

**What the interviewer looks for:** Adaptive learning rates and why AdamW exists.
**Likely follow-up:** "Why is L2 in Adam not the same as weight decay?" Adam rescales gradients per parameter, so an L2 term added to the gradient is also rescaled and regularizes unevenly; AdamW applies decay directly to the weights.

</details>

**Q9. What causes vanishing and exploding gradients, and how do you fix them?** `Intermediate`

<details><summary>Answer</summary>

- Backprop multiplies many per-layer derivatives; products of values below 1 shrink to zero, above 1 blow up.
- Sigmoid derivative max is 0.25; `0.25^10` is about `1e-6`.
- Fixes: ReLU/GELU, He/Xavier initialization, normalization layers, residual connections, gradient clipping, gated RNNs (LSTM/GRU) or transformers, lower learning rate.
- Detect by logging gradient norms per layer.

**What the interviewer looks for:** The multiplicative cause and several practical fixes.
**Likely follow-up:** "What is gradient clipping?" Rescale the gradient vector if its global norm exceeds a threshold (for example 1.0), preventing huge updates.

</details>

**Q10. Batch norm vs layer norm: what is the difference and why do transformers use layer norm?** `Intermediate`

<details><summary>Answer</summary>

- Batch norm normalises each feature across the batch; needs running statistics for inference; depends on batch size.
- Layer norm normalises each example across its features; independent of batch size and sequence length.
- Transformers use layer norm (or RMSNorm) because text batches have variable lengths, small per-device batches, and autoregressive inference processes one token at a time.
- Example: layer norm of `[2, 4, 6, 8]` gives about `[-1.34, -0.45, 0.45, 1.34]` before scale and shift.

**What the interviewer looks for:** The axis of normalization and the practical reason.
**Likely follow-up:** "What is RMSNorm?" Layer norm without mean subtraction; scales by root mean square; cheaper and used in many modern LLMs.

</details>

**Q11. Why do residual connections help deep networks train?** `Intermediate`

<details><summary>Answer</summary>

- Output is `x + f(x)`, so each layer learns a correction to its input.
- The gradient of `x + f(x)` includes an identity term, giving gradients a direct path to early layers.
- Enabled very deep networks (ResNet with 100+ layers) and is used in every transformer block.
- Example: without residuals, a 56-layer plain CNN trained worse than a 20-layer one in the ResNet paper.

**What the interviewer looks for:** The gradient highway explanation.
**Likely follow-up:** "Where are residuals in a transformer block?" Around the attention sub-layer and around the feed-forward sub-layer.

</details>

**Q12. How does a CNN work and why does it suit images?** `Intermediate`

<details><summary>Answer</summary>

- Small learned kernels slide over the image to detect local patterns; the same weights are reused everywhere (weight sharing).
- Pooling downsamples to build larger receptive fields; deeper layers detect higher-level features.
- Fewer parameters than dense layers and built-in tolerance to translation.
- Example: 3x3 conv with 32 filters on a grayscale image has `3*3*1*32 + 32 = 320` parameters.
- Output size formula: `(W - K + 2P) / S + 1`.

**What the interviewer looks for:** Local connectivity, weight sharing, hierarchy of features.
**Likely follow-up:** "Do vision transformers replace CNNs?" At large scale ViTs are competitive or better; CNNs remain efficient for smaller data and edge devices.

</details>

**Q13. Why did transformers replace RNNs and LSTMs for language?** `Intermediate`

<details><summary>Answer</summary>

- RNNs process tokens sequentially, so training cannot parallelise across time.
- Long-range dependencies must survive many recurrent steps; gradients vanish.
- Transformers use attention to connect any two tokens directly, and process all tokens in parallel during training, which suits GPUs.
- Transformers scale predictably with data and compute.
- Trade-off: attention costs grow quadratically with sequence length.

**What the interviewer looks for:** Parallelism and long-range dependency arguments, plus the trade-off.
**Likely follow-up:** "Is generation also parallel?" No; autoregressive generation is still one token at a time, which is why inference optimizations like KV caching matter.

</details>

**Q14. What is mixed precision training? Compare FP16 and BF16.** `Intermediate`

<details><summary>Answer</summary>

- Do most math in 16-bit for speed and memory; keep a master FP32 copy of weights and sensitive ops in FP32.
- FP16: 5 exponent bits, 10 mantissa bits; small range (max about 65,504) so it needs loss scaling to avoid gradient underflow.
- BF16: 8 exponent bits (same range as FP32), 7 mantissa bits; usually no loss scaling needed.
- Benefits: uses tensor cores, roughly halves activation memory, often large speedups.
- Watch for NaN losses (FP16 overflow).

**What the interviewer looks for:** Range vs precision trade-off and loss scaling.
**Likely follow-up:** "Why is BF16 preferred for LLM training?" Its FP32-like range avoids overflow/underflow issues with large models while keeping 16-bit efficiency.

</details>

### Advanced

**Q15. Estimate the GPU memory needed to fully fine-tune a 7B model with AdamW.** `Advanced`

<details><summary>Answer</summary>

- Mixed precision with Adam is commonly estimated at about 16 bytes per parameter: 2 (BF16 weights) + 2 (gradients) + 4 (FP32 master weights) + 8 (Adam m and v in FP32).
- `7e9 * 16 = 112 GB` before activations.
- Activations add more, depending on batch size, sequence length and layers; activation checkpointing reduces them.
- Does not fit on one 80 GB GPU. Options: ZeRO-3/FSDP across GPUs (112 / 8 = 14 GB per GPU for states), 8-bit optimizers, or LoRA/QLoRA (train small adapters; base weights frozen and possibly 4-bit).
- Inference only: about 14 GB in BF16, plus KV cache.

**What the interviewer looks for:** A structured breakdown, not a guess, and knowing the levers.
**Likely follow-up:** "How much does QLoRA need?" The 4-bit base model is about 3.5 GB of weights plus small adapter states and activations, so a single consumer or mid-range GPU can often fit it.

</details>

**Q16. Explain data, tensor and pipeline parallelism, and ZeRO/FSDP.** `Advanced`

<details><summary>Answer</summary>

- Data parallel: full model on each GPU, different data, all-reduce gradients. Simple; needs model to fit on one GPU.
- Tensor parallel: split individual weight matrices across GPUs; needs very fast interconnect; usually within a node.
- Pipeline parallel: different layers on different GPUs; micro-batches reduce idle bubbles.
- ZeRO/FSDP: data parallel that shards optimizer state (stage 1), gradients (stage 2) and weights (stage 3) across GPUs, gathering weights just in time.
- Large training combines them (3D parallelism).

**What the interviewer looks for:** When each is used and the communication cost trade-offs.
**Likely follow-up:** "Which would you use to fine-tune a 13B model on 8 GPUs in one node?" FSDP or ZeRO-3 data parallel is the simplest; add tensor parallelism only if needed.

</details>

**Q17. Estimate the compute to train a model and turn it into time and cost.** `Advanced`

<details><summary>Answer</summary>

- Rule of thumb: training FLOPs is about `6 * N * D` (N parameters, D tokens).
- Example: 1B parameters on 100B tokens: `6 * 1e9 * 1e11 = 6e20` FLOPs.
- Time = FLOPs / (number of GPUs * peak FLOPs per GPU * utilisation). Utilisation (MFU) of around 30-50% is a commonly reported range for well-tuned large jobs; check your own.
- Cost = GPU-hours * current price per GPU-hour from the provider.
- Add overhead for evaluation, restarts and failed experiments.

**What the interviewer looks for:** A transparent method with explicit assumptions instead of memorised prices.
**Likely follow-up:** "Why is inference cost different?" Inference is about `2N` FLOPs per token and is often memory-bandwidth bound, so it is sized by tokens per second and latency, not total FLOPs.

</details>

**Q18. Your training loss suddenly spikes and becomes NaN after 20,000 steps. What could cause it?** `Advanced`

<details><summary>Answer</summary>

- Learning rate too high for this phase (schedule bug, warmup too short).
- FP16 overflow; no or broken loss scaling. Switch to BF16 or fix the scaler.
- Bad data batch: NaN/inf values, empty sequences, extreme outliers, corrupted file.
- Exploding gradients: no gradient clipping.
- Numerical instability in custom code (log of 0, division by 0, softmax without max subtraction).
- Fix: resume from the last good checkpoint, skip or inspect the offending batch, lower learning rate, enable clipping, log gradient norms.

**What the interviewer looks for:** A systematic list and the checkpoint-based recovery.
**Likely follow-up:** "How do you find the bad batch?" Log batch IDs with loss and grad norm; replay the batch from the checkpoint and check inputs.

</details>

**Q19. What is activation (gradient) checkpointing and when would you use it?** `Advanced`

<details><summary>Answer</summary>

- Normally forward activations are stored for backprop; this dominates memory for long sequences and big batches.
- Checkpointing stores only some activations (for example at block boundaries) and recomputes the rest during the backward pass.
- Saves a lot of memory for extra compute (a commonly cited ballpark is around 20-30% more).
- Use when OOM limits batch size or sequence length; common in LLM fine-tuning.

**What the interviewer looks for:** The memory-for-compute trade.
**Likely follow-up:** "How does it differ from gradient accumulation?" Accumulation reduces per-step batch memory by splitting the batch; checkpointing reduces activation memory within a step. They are often combined.

</details>

**Q20. How does GPU memory bandwidth vs compute affect training and inference?** `Advanced`

<details><summary>Answer</summary>

- A workload is compute-bound if the GPU is busy doing math, and memory-bound if it waits for data to move from GPU memory.
- Arithmetic intensity = FLOPs per byte moved. Large matrix multiplications (training with big batches) have high intensity and are compute-bound.
- LLM decoding at small batch sizes reads all weights for each generated token but does little math per byte, so it is memory-bandwidth bound.
- That is why batching requests, quantization (fewer bytes) and KV-cache optimizations speed up inference.
- Example: a 7B BF16 model moves about 14 GB of weights per decoding step at batch 1; tokens per second is roughly bandwidth divided by bytes read.

**What the interviewer looks for:** Understanding of the roofline idea and its link to LLM serving.
**Likely follow-up:** "Why does batching help inference throughput?" The same weights read from memory serve many requests at once, raising arithmetic intensity.

</details>

### Scenario and system-design

**Q21. Your model's training loss keeps going down but validation accuracy stopped improving after epoch 3. What do you do?** `Scenario`

<details><summary>Answer</summary>

- **Diagnosis:** classic overfitting; the model memorises the training set.
- **Immediate:** early stopping at the best validation epoch; keep that checkpoint.
- **Regularize:** dropout, weight decay, data augmentation (for images: flips, crops, colour jitter), smaller model, fewer trainable layers when fine-tuning.
- **Data:** more or more diverse labelled data; check for label noise; ensure validation matches production distribution.
- **Check leakage the other way:** make sure validation is not drawn from a different distribution by mistake.
- **Measure:** plot train vs validation curves after each change.

**What the interviewer looks for:** Recognising overfitting from curves and prioritising cheap fixes.
**Likely follow-up:** "What if both train and validation loss are high?" That is underfitting: increase capacity, train longer, lower regularization, check the learning rate.

</details>

**Q22. A fine-tuning job on spot GPUs keeps getting preempted and has not finished in a week. How do you fix the platform?** `Scenario`

<details><summary>Answer</summary>

- **Checkpoint frequently** (every 15-30 minutes) to durable storage, including optimizer, scheduler, step and data loader position.
- **Auto-resume:** the job controller restarts on a new node and loads the latest checkpoint (Kubernetes Job with restart policy, SageMaker managed spot training, Ray).
- **Mixed fleet:** fall back to on-demand capacity after N preemptions or near a deadline; diversify across instance types and zones.
- **Shorter jobs:** split into resumable chunks; make each step idempotent.
- **Reduce compute need:** LoRA instead of full fine-tuning, mixed precision, better data loading to raise utilisation.
- **Measure:** preemptions per day, wall-clock vs GPU time, cost vs on-demand.

**What the interviewer looks for:** Treating training like a fault-tolerant batch system, which is a backend strength.
**Likely follow-up:** "What does 'data loader position' mean?" Which samples were already consumed in the current epoch, so resuming does not repeat or skip data.

</details>

**Q23. GPU utilisation during training is about 30%. How do you find and fix the bottleneck?** `Scenario`

<details><summary>Answer</summary>

- **Profile first:** PyTorch profiler or `nvidia-smi` plus step timing; check whether time is spent in data loading, CPU preprocessing, host-to-device copy, communication, or compute.
- **Data loading:** increase `num_workers`, use `pin_memory`, prefetch, store preprocessed data (tokenised text, resized images) in fast formats close to the GPUs.
- **Small batches:** increase batch size to use the GPU fully; use mixed precision to free memory.
- **Communication:** in multi-node training, check interconnect; use gradient bucketing, overlap compute and communication, reduce sync frequency with gradient accumulation.
- **Compile:** `torch.compile` and fused kernels can raise throughput.
- **Measure** samples or tokens per second and cost per epoch before and after.

**What the interviewer looks for:** Profiling before guessing, and knowledge of the usual suspects.
**Likely follow-up:** "How would you know it is the data loader?" Step time drops sharply when you feed synthetic random tensors instead of real data.

</details>

**Q24. Your team wants to build an image classifier for 50 product categories with 500 labelled images per category. Plan it.** `Scenario`

<details><summary>Answer</summary>

- **Approach:** transfer learning from a pretrained CNN or ViT; replace the head with 50 outputs.
- **Data:** stratified train/validation/test split; augmentation; check label quality and class balance; hold out images from different photo sessions to avoid near-duplicate leakage.
- **Training:** first train only the head, then unfreeze upper layers with a lower learning rate; AdamW, cosine schedule, early stopping, mixed precision.
- **Metrics:** macro-F1 (treats each class equally), per-class confusion to find confused pairs, top-3 accuracy if the UI shows suggestions.
- **Serving:** export to ONNX, serve on CPU or a small GPU with batching; latency target from product.
- **Production:** monitor prediction distribution and low-confidence rate; human review for low-confidence predictions; feed corrections back as new labels.
- **Alternative to compare:** a zero-shot vision-language model as a baseline; it may be good enough for some categories without training.

**What the interviewer looks for:** Pretrained-first thinking, right metrics, data leakage awareness and a feedback loop.
**Likely follow-up:** "How do you handle a new category next month?" Add data and retrain the head (or fine-tune briefly); keep the label set versioned with the model.

</details>

**Q25. Leadership asks why the training bill tripled this quarter. How do you investigate and control it?** `Scenario`

<details><summary>Answer</summary>

- **Attribute cost:** tag every job with team, project and experiment; break down GPU-hours by job type (sweeps, full runs, notebooks).
- **Find waste:** idle notebooks with attached GPUs, low-utilisation jobs, sweeps without early stopping, repeated runs from failed preemptions without checkpoints, oversized instances.
- **Technical fixes:** spot with checkpoint/resume, mixed precision, LoRA instead of full fine-tuning, smaller models for experiments, early stopping, better data loading.
- **Process fixes:** budgets and quotas per team, approval for large runs, automatic shutdown of idle resources, a "smallest model that works" rule.
- **Report:** cost per experiment and cost per point of metric improvement; show the trend after fixes.

**What the interviewer looks for:** FinOps thinking applied to ML, combining technical and process levers.
**Likely follow-up:** "What is one metric you would put on a dashboard?" GPU utilisation weighted by cost, alongside cost per successful model release.

</details>

**Q26. A teammate's model gives different predictions for the same input depending on whether it is sent alone or in a batch. What is wrong?** `Scenario`

<details><summary>Answer</summary>

- **Most likely:** the model is still in training mode at inference. Batch norm uses current batch statistics and dropout is active. Fix: call `model.eval()` and use `torch.no_grad()`.
- **Other causes:** padding not masked in variable-length batches (text), non-deterministic GPU kernels causing tiny numeric differences, different preprocessing in batch vs single paths.
- **Verify:** run the same input alone and in a batch after `eval()`; differences should vanish or be at floating-point noise level.
- **Prevent:** an integration test in CI that checks batch vs single consistency for the serving wrapper.

**What the interviewer looks for:** Knowing train vs eval mode behaviour and turning the fix into a test.
**Likely follow-up:** "Can tiny differences remain after eval()?" Yes, floating-point ordering in batched kernels can cause very small differences; they should not change decisions.

</details>

## Cheat sheet

- Neuron: `a = f(w . x + b)`. A layer is `activation(X @ W + b)`.
- No non-linearity means stacked layers collapse into one linear map.
- ReLU/GELU for hidden layers; sigmoid for binary/multi-label; softmax for multi-class.
- MSE for regression; cross-entropy for classification and LLM next-token training. Perplexity = `e^loss`.
- Gradient descent: `w = w - lr * dL/dw`. Too high lr diverges, too low crawls; warmup + cosine decay is a common schedule.
- Mini-batch SGD is the norm; iterations per epoch = `ceil(N / batch_size)`.
- AdamW is the default optimizer for transformers; Adam keeps 2 extra values per parameter.
- Backprop = chain rule from loss back to every weight; needs stored activations.
- Vanishing/exploding gradients: fix with ReLU, good init, normalization, residuals, clipping.
- Batch norm normalises across the batch; layer norm across features (transformers); RMSNorm skips mean subtraction.
- Residual: `out = x + f(x)`; gradient highway.
- Dropout off and batch norm uses running stats in `model.eval()`.
- CNN = local filters + weight sharing + pooling. Output size `(W - K + 2P)/S + 1`.
- RNN/LSTM are sequential; transformers parallelise and connect any two tokens directly.
- Matmul `[m,k] x [k,n]` is about `2mkn` FLOPs; training is about `6 * N * D` FLOPs.
- Memory: BF16 = 2 bytes/param; full Adam training about 16 bytes/param before activations. 7B: 14 GB to serve, about 112 GB to fully fine-tune.
- BF16 has FP32 range; FP16 needs loss scaling.
- DDP replicates the model; FSDP/ZeRO shards it; tensor/pipeline parallelism split layers.
- Checkpoint often, track every experiment, use spot with auto-resume.

## Further reading

- "Deep Learning" by Ian Goodfellow, Yoshua Bengio and Aaron Courville (book): https://www.deeplearningbook.org/
- PyTorch tutorials: https://pytorch.org/tutorials/
- "Deep Residual Learning for Image Recognition", He et al., 2015.
- "Adam: A Method for Stochastic Optimization", Kingma and Ba, 2014; "Decoupled Weight Decay Regularization", Loshchilov and Hutter.
- "ZeRO: Memory Optimizations Toward Training Trillion Parameter Models", Rajbhandari et al., 2019.
- "Scaling Laws for Neural Language Models", Kaplan et al., 2020.

Next: [Module 03: NLP, embeddings and transformers](03-nlp-embeddings-and-transformers.md)
