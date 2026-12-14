# AttentionLab

![DistilGPT2](https://img.shields.io/badge/DistilGPT2-82M-017568)
![PyTorch](https://img.shields.io/badge/PyTorch-2.15-EE4C2C?logo=pytorch&logoColor=white)
![Hugging Face Transformers](https://img.shields.io/badge/Transformers-4.57-FFD21E?logo=huggingface&logoColor=black)
![FastAPI](https://img.shields.io/badge/FastAPI-0.168-009688?logo=fastapi&logoColor=white)
![Next.js](https://img.shields.io/badge/Next.js-16-171717?logo=nextdotjs&logoColor=white)
![React](https://img.shields.io/badge/React-19-087EA4?logo=react&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=white)

**What does each attention head pick up in the same sentence?** Run DistilGPT2 locally, compare its 72 attention heads, then change the math yourself in an interactive studio.

![AttentionLab gallery showing first-layer heatmaps for The cat sat on the mat.](docs/images/hero.png)

**Discover.** Take the seven tokens in “The cat sat on the mat.” Head 2 puts most of its weight on the diagonal. Head 3 favors the first token. Both heatmaps use the same 0–1 scale, and the striped cells mark positions hidden by the causal mask.

- **Inspect a measurement.** Choose a head and a query token to see the weights returned by a real model forward pass. These weights alone cannot explain why the model made a prediction.
- **Try a simulation.** Studio and Learn run in the browser with small, editable matrices. They work even when the Python server is offline.
- **Keep prompts local.** After setup, inference runs on your CPU. No API key or cloud inference service is required.

## Quick start

Tested on Apple Silicon with Node 22.21.0, npm 10.9.4, Python 3.13.1, uv, torch 2.15.0, Transformers 4.57.3, FastAPI 0.168.0 and Next 16.5.1. Run commands from this directory.

### One-time setup with internet

```sh
npm ci
uv venv --python python3.13 .venv
uv pip install --only-binary :all: -r backend/requirements.txt
HF_HUB_DISABLE_TELEMETRY=1 HF_HUB_DISABLE_XET=1 .venv/bin/python backend/setup_model.py
npm run build
```

The pinned distilbert/distilgpt2 snapshot lives in .model and includes approximately 336 MiB of safetensors weights. The DM Sans package supplies local fonts. See public/DM-Sans-LICENSE.txt.

### Run offline

In separate terminals, run

```sh
.venv/bin/uvicorn backend.api:app --host 127.0.0.1 --port 8000 --workers 1
```

```sh
npm start
```

Open http://127.0.0.1:3000/heads and click Analyze. For development use npm run dev instead of npm start. For another backend port change --port and set MODEL_PORT on the Next process. Use one worker. No external model service is used. Landing, Studio and Learn only need Next. Health does not initialize weights.

## Screens

![Connections from the final punctuation token in layer 1, head 2](docs/images/explore.png)

**Explore.** Select the final period as the query. In this head it assigns about 98.5% of its weight to itself. Switch to Numbers to inspect the full matrix, or raise the threshold to hide faint connections without changing their weights.

![Studio with editable query, key and value vectors and intermediate calculations](docs/images/studio.png)

**Studio.** Change one value in V while leaving Q and K fixed. The output vector changes, but the attention weights stay the same. Toggle the causal mask to see which positions become available.

![Causal masking lesson with a four-token simulated heatmap](docs/images/learn.png)

**Learn.** Select the first token in the masking lesson. Its only available key is itself, so its weight is always one. That is why the gallery skips this row when scoring patterns.

## Stack

| Area | Technology | Role |
| --- | --- | --- |
| Pretrained model | [DistilGPT2](https://huggingface.co/distilbert/distilgpt2) | Six layers, twelve heads per layer and a hidden width of 768 |
| Tokenization and model loading | Hugging Face Transformers | Maps exact input to token IDs and loads the pinned model with eager attention |
| Inference | PyTorch | Runs a CPU forward pass in evaluation and inference modes |
| Numerical analysis | NumPy | Checks causal weights, computes pattern scores and stores contiguous FP32 arrays |
| Local service | Python, FastAPI, Uvicorn | Serializes inference and serves cached layers |
| Web app | Next.js App Router, React, TypeScript, Zod | Routes same-origin requests and validates responses |
| Interface | Tailwind CSS, Canvas, SVG | Renders comparable heatmaps and token connections |
| Tests | Pytest, Vitest, Playwright | Checks real inference, browser math and interactions |

## How the app connects to the model

```mermaid
flowchart TD
    Browser["Discover and Explore"] -->|Analyze or request a layer| Next["Next.js on port 3000"]
    Next -->|Loopback HTTP| API["FastAPI on port 8000"]
    API -->|New text| HF["Transformers tokenizer"]
    HF -->|Token IDs| Model["DistilGPT2 in PyTorch"]
    Model -->|Attention tensors| NP["NumPy validation and metrics"]
    NP --> Cache["In-memory FP32 cache"]
    API -->|Repeat input or layer request| Cache
    Cache -->|Summary or one layer| API
    API -->|JSON| Next
    Next -->|Validated response| Browser
    Studio["Home, Studio and Learn"] --> Math["TypeScript simulation"]
    Math --> Views["Heatmaps and connections"]
    Browser --> Views
```

## How an analysis works

```mermaid
flowchart TD
    Input["Submit exact text"] --> Check{"Cached analysis?"}
    Check -->|Yes| Summary["Return tokens, analysis ID and head scores"]
    Check -->|No| Tokens["Tokenize without truncation"]
    Tokens --> Limit{"At most 128 tokens?"}
    Limit -->|No| Edit["Ask for shorter input"]
    Limit -->|Yes| Pass["Extract attention with dropout and gradients off"]
    Pass --> Valid{"Finite causal rows summing to one?"}
    Valid -->|No| Error["Report extraction failure"]
    Valid -->|Yes| Score["Skip first query and compute concentrations and normalized entropy"]
    Score --> Store["Cache all layers locally"]
    Store --> Summary
    Summary --> Layer["Fetch the selected layer"]
    Layer --> Inspect["Filter, sort or inspect without another forward pass"]
```

## Behavior

- POST /api/analyze accepts a JSON object with a single text string. Target 64 tokens, max 128 and 8192 UTF-8 bytes. GET /api/health and /api/model return runtime status and dimensions when loaded. GET /api/analyses/{id}/layers/{layer} returns one layer in head, query, key order. All API indexes start at zero. Displayed positions, layers and heads start at one. Token vocabulary IDs are unchanged.
- CPU eager inference runs in eval and inference mode without KV caching. Timing includes tensor creation, forward pass, FP32 conversion and sanity checks, excluding tokenization, model loading and summaries. Cached times refer to the original measurement. Tolerance is 1e-4. A busy server rejects competing work. Aborting a browser request does not stop CPU work.
- One fixed revision and configuration per process. Exact text identifies cache entries within that process. Restart after changing model files. LRU limits are four entries, 32 MiB of FP32 payload and ten minutes from creation. Three layers can remain in browser memory. Reload clears active results. The latest 50 heart bookmarks store exact input and settings locally in plain text. Remove them with the heart or clear site storage.
- Exclude the forced first row. Average diagonal, previous and first weights over remaining rows. Previous and first coincide on query two. Entropy is the mean of each row’s Shannon entropy divided by ln(valid key count), with zero contribution for zero weights. Concentration ≥ 0.50 and entropy ≥ 0.75 are overlapping heuristics. One token gives no scores. Weights alone do not establish causal importance or explain reasoning.
- GPT-2 uses byte-level token pieces. The UI marks spaces and line breaks. Inspect raw pieces and IDs for exact data. Non-English fragments may span multiple tokens.

## Checks

```sh
npm run lint
npx tsc --noEmit
npm test
.venv/bin/python -m pytest -q backend
npm run build
# With both servers running and Google Chrome installed
node tests/smoke.mjs
node tests/errors.mjs
```

Pytest includes a real local model test. The first Playwright script runs real inference and writes desktop and mobile screenshots under /tmp. The second intercepts API requests with offline and expiry fixtures.
