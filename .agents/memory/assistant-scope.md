---
name: Ask Fenn assistant
description: On-device chatbot boundaries; files and messages stay in the browser.
---
The user asked for a side chatbot built on a small local LLM that chats about the website and mainly summarizes an attached PDF or PowerPoint. It runs Qwen2.5 (1.5B by default, 0.5B "Lite") through WebLLM in a Web Worker in the visitor's browser.

**Why:** A small local model was requested; running it in the browser keeps attached files on the device, consistent with the PDF-study privacy promise, and needs no GPU server on Vercel.

**How to apply:** Do not send assistant files or messages to SkillX servers or OpenAI, and do not store them. Keep the WebLLM worker and model download behind the panel's Start button so the homepage stays fast. Keep `src/lib/assistant/knowledge.ts` in step with site copy and within the product boundaries in skillx-scope.md. Details: docs/local-assistant.md.
