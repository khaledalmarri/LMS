# Ask Fenn: on-device study assistant

A side chatbot on every page (except `/admin`). It summarizes a PDF or
PowerPoint the visitor attaches, answers follow-up questions about it, and
answers questions about SkillX. The model runs **in the visitor's browser**:
files and messages are never sent to SkillX, OpenAI or anyone else, and nothing
is stored. No server, API or database changes were needed.

## Model

| Choice | Model (WebLLM id) | First download | Notes |
| --- | --- | --- | --- |
| Standard (default) | `Qwen2.5-1.5B-Instruct-q4f16_1-MLC` | about 1 GB | Better summaries; multilingual, including Arabic |
| Lite (default on phones/low-memory devices) | `Qwen2.5-0.5B-Instruct-q4f16_1-MLC` | about 300 MB | Faster, less accurate |

- Runs with [WebLLM](https://github.com/mlc-ai/web-llm) `0.2.87` on WebGPU,
  inside a Web Worker so the page stays responsive.
- If the GPU lacks `shader-f16`, the matching `q4f32_1` build is used instead.
- Weights come from Hugging Face and the compiled model library from GitHub the
  first time; the browser keeps them (Cache Storage) for later visits. The panel
  shows when a model is already on the device.
- Both models have a 4,096-token context window, which shapes everything below.

## Browser support

WebGPU is required: current Chrome or Edge on Windows, macOS and ChromeOS,
Safari 26+, and Firefox on Windows. Other browsers see a clear "This browser
can't run Fenn yet" message. Phones may work with the Lite model but can be slow
or run out of memory; the panel explains what to do when that happens.

## How it works

- **Reading files** (`src/lib/assistant/documents.ts`, `pptx.ts`): PDFs use the
  existing pdf.js setup. `.pptx` files are unzipped with `fflate` (media is never
  unpacked); slide text is read in presentation order with titles, tables and
  grouped shapes, plus speaker notes. Footers, dates and slide numbers are
  skipped. Old `.ppt`, scanned PDFs and image-only decks get a friendly message.
  Up to 100,000 characters are read (about 25–35 dense pages); longer files are
  read up to that point and the reply says where it stopped.
- **Summarizing** (`summarize.ts`): short files go to the model in one request.
  Longer files are split into parts, Fenn takes notes on each part, merges the
  notes if needed, then writes the summary (In short / Key points with page or
  slide references / Remember). Progress shows part by part and can be stopped.
- **Flash cards** (`flashcards.ts`, `components/assistant/flashcards.tsx`): the
  same on-device model turns the attached file into question/answer cards that
  summarize it. Each part of the file (the summary chunks, slightly smaller) gets
  2–8 cards in a plain `Q:` / `A:` format, which small models follow more
  reliably than JSON. Replies are parsed leniently (bold, numbering, wrapped
  lines, one-line `Q: … A: …`, Arabic `س:` / `ج:`), each card keeps a page or
  slide reference that is checked against the part it came from, and repeated
  questions are dropped. At most 40 cards; stopping keeps the cards made so far.
  Start it from "Make flash cards" in the welcome message, "Flash cards" after a
  summary, the **Cards** button beside the attached file, or by asking for
  flash cards. Study mode is a dialog with 3D flip cards (a plain swap with
  reduced motion), arrow keys / swipe, "Got it" and "Still learning" (keys 2 / 1),
  shuffle, a review round for cards still being learned, and **Copy**, which
  copies tab-separated cards that paste into Quizlet or Anki imports. Cards are
  kept only in memory, like the chat.
- **Chat** (`chat.ts`, `knowledge.ts`): every request carries Fenn's persona and
  the SkillX facts, the document summary, recent turns, and the pages/slides that
  best match the question (keyword retrieval; "slide 3" or "pp. 4–6" fetch those
  directly). Budgets keep every request inside the context window.
- **Token budgets** (`text.ts`): token counts are estimated by script without
  loading the tokenizer. The estimate was checked against the real Qwen2.5
  tokenizer and never under-counts on English, Arabic, Russian, Chinese, Hindi,
  numbers/tables, code or emoji samples. If the model still reports an overflow,
  the request is retried smaller.

## Keeping it accurate

`src/lib/assistant/knowledge.ts` is the only place Fenn learns about SkillX.
Update it when the homepage, FAQ or study-page copy changes. Keep the product
boundaries: no partnerships, invented users, statistics, guarantees or paid plans.

## Startup cost

- Initial page JavaScript grows by about 1.3 kB gzip (the launcher button).
- The panel code (about 19 kB gzip) loads when the visitor hovers or opens it.
- The WebLLM worker (about 2 MB gzip) and the model load only after **Start**.

## Files

| File | Purpose |
| --- | --- |
| `src/components/assistant/launcher.tsx` | Floating "Ask Fenn" button; lazy-loads the panel |
| `src/components/assistant/panel.tsx` | Side panel UI: setup, chat, attachments, stop/new chat |
| `src/components/assistant/markdown.tsx` | Safe renderer for the model's Markdown (no HTML injection) |
| `src/lib/assistant/llm.ts`, `llm.worker.ts`, `protocol.ts` | Model loading, streaming and errors; the worker hosts WebLLM |
| `src/lib/assistant/documents.ts`, `pptx.ts` | PDF and PowerPoint text extraction |
| `src/lib/assistant/summarize.ts`, `chat.ts`, `text.ts` | Summarizing, chat requests, retrieval and token budgets |
| `src/lib/assistant/flashcards.ts` | Flash-card prompts, parsing, de-duplication and export text |
| `src/components/assistant/flashcards.tsx` | Flash-card study mode (dialog) and the deck tile shown in the chat |
| `src/lib/assistant/knowledge.ts` | Fenn's persona and SkillX facts |
| `src/lib/assistant/assistant.test.ts` | Logic checks (no browser or model needed) |

## Testing

```sh
# Logic: chunking, budgets, retrieval, stop/retry behaviour
pnpm --filter @workspace/scripts exec tsx ../artifacts/skillx/src/lib/assistant/assistant.test.ts
```

Browser checks were run against the production build with the model worker
replaced by a scripted stand-in (to exercise the real UI, file reading and
summarizing pipeline without a GPU), plus the real WebLLM worker up to its
download step. A real-model check needs a machine with WebGPU and internet
access to Hugging Face.

## Known limits

- Small models can be wrong; the panel says so and summaries cite pages/slides.
- No OCR: scanned PDFs need selectable text.
- SmartArt and chart text inside slides is not read.
- Summarizing a long file takes roughly one to several minutes depending on the GPU.
