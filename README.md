# MiniBPE

An interactive **byte-level Byte Pair Encoding (BPE)** tokenizer built with Python, FastAPI, and React — complete with a showcase web UI for visualizing tokens, UTF-8 byte mappings, merge rules, step-by-step merge playback, and lossless round-trip decoding.

## Features

### Tokenizer Engine (`tokenizer/core.py`)
- Byte-level UTF-8 vocabulary (`0–255` base bytes + learned merged tokens)
- Pre-tokenization with regex `\S+|\s+` to preserve whitespace cleanly
- Handles Unicode, emojis, newlines, tabs, repeated characters, and unseen text with lossless encode/decode
- Special tokens: `<PAD>`, `<BOS>`, `<EOS>` (assigned right after the learned vocabulary)
- Sequence padding via `pad(ids, max_length)`
- JSON serialization via `save(path)` and `load(path)`

### FastAPI Backend (`api/main.py`)
- Trains a `MiniBPE(num_merges=10)` model and persists it to `tokenizer.json`
- Loads an existing `tokenizer.json`
- Encodes text into hex-encoded byte tokens and integer IDs (with `<BOS>` and `<EOS>`)
- Decodes token IDs back to UTF-8 text (skipping special tokens)
- Exposes the full vocabulary and ordered merge rules

### Interactive Frontend (`frontend/`)
- **Playground** — Live/debounced encoding, KPI strip (vocab size, merges, token count, compression ratio), 4 synchronized views (**Text**, **Pills**, **IDs**, **Table**), whitespace markers, hover/click **Token Inspector** (ID, hex/dec/binary bytes, UTF-8 validity, merge recipe), composition breakdown, and round-trip decode check
- **Merges & Playback** — Step-by-step merge simulator matching `tokenizer/core.py` with Play/Pause/Step/Slider controls, SVG token-count reduction curve, merge cards, and rule table
- **Vocabulary Explorer** — Searchable and filterable view across base bytes, learned merges, and special tokens
- **Decode Lab** — Compose or paste token ID sequences, append special tokens, preview byte mappings live, and decode via `POST /decode`
- **Train & Load Studio** — Paste text or upload a `.txt` corpus, load preset sample corpora (including `data/input.txt`), preview top Pass-1 byte pairs, train/save `tokenizer.json`, or load an existing model
- **Light & Dark Themes** — Persisted in `localStorage`

## Project Structure

```text
bpetokens/
├── api/
│   └── main.py              # FastAPI server exposing tokenizer endpoints
├── data/
│   └── input.txt            # Default sample training corpus
├── frontend/
│   ├── src/
│   │   ├── components/      # Playground, Merges, Vocab, Decode Lab, Train views
│   │   ├── utils/           # API client, UTF-8/byte helpers, merge simulator, samples
│   │   ├── App.jsx          # Main workspace state orchestration
│   │   ├── App.css          # Showcase design & component styles
│   │   └── index.css        # Light/dark theme tokens & typography
│   ├── index.html
│   ├── package.json
│   └── vite.config.js       # Dev proxy (/api -> http://127.0.0.1:8000)
├── tests/
│   └── test_tokenizer.py    # Pytest suite for MiniBPE
├── tokenizer/
│   └── core.py              # Core MiniBPE implementation
└── main.py                  # Interactive CLI runner
```

## Getting Started

### 1. Install Dependencies

**Backend (Python 3.10+):**

```bash
pip install fastapi uvicorn pydantic pytest
```

**Frontend (Node.js 18+):**

```bash
cd frontend
npm install
cd ..
```

### 2. Run the Backend API

From the repository root:

```bash
uvicorn api.main:app --reload
```

The API runs at `http://127.0.0.1:8000`.

### 3. Run the Frontend

In a second terminal:

```bash
cd frontend
npm run dev
```

Open the URL printed by Vite (default `http://localhost:5173`). Vite automatically proxies `/api` requests to `http://127.0.0.1:8000` during development.

Once open, click **Load `tokenizer.json`** or **Train on `input.txt`** in the top banner — or paste/upload any custom corpus to train directly from the UI.

## API Endpoints

| Method | Endpoint | Request Body | Description |
| --- | --- | --- | --- |
| `GET` | `/` | — | Health check |
| `POST` | `/train` | `{ "text": "..." }` | Train tokenizer on `text` and save `tokenizer.json` |
| `POST` | `/load` | — | Load saved `tokenizer.json` |
| `POST` | `/encode` | `{ "text": "..." }` | Encode text into hex tokens and integer IDs (with `<BOS>`/`<EOS>`) |
| `POST` | `/decode` | `{ "ids": [267, ...] }` | Decode token IDs to UTF-8 text (special tokens skipped) |
| `GET` | `/vocab` | — | Return `vocab_size` and hex-to-ID vocabulary map |
| `GET` | `/merges` | — | Return ordered list of `{ "first", "second" }` hex merge pairs |

## CLI Usage

To run the standalone terminal workflow:

```bash
python main.py
```

Choose `1` to train on `data/input.txt` (saves `tokenizer.json`) or `2` to load an existing `tokenizer.json`, then enter text to inspect tokens, IDs, decoded output, and exact round-trip match.

## Running Tests

```bash
pytest
```

The test suite covers basic encoding/decoding, Unicode and emoji handling, whitespace preservation, save/load consistency, unseen text, empty strings, repeated characters, and special characters.

## Frontend Scripts

```bash
npm --prefix frontend run dev      # Start Vite dev server
npm --prefix frontend run build    # Build production bundle
npm --prefix frontend run lint     # Run ESLint
npm --prefix frontend run preview  # Preview production build
```

## How It Works

1. Input text is split into whitespace and non-whitespace chunks using `\S+|\s+`.
2. Each chunk is converted into raw UTF-8 bytes (`0–255`).
3. During training, the most frequent adjacent byte pair is merged repeatedly until `num_merges` rules are learned.
4. Each newly merged byte sequence receives the next integer token ID starting at `256`.
5. `<PAD>`, `<BOS>`, and `<EOS>` are assigned immediately after the last learned vocabulary ID.
6. Decoding concatenates byte sequences for all non-special token IDs and decodes back to UTF-8.
