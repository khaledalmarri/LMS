/**
 * Hosts the WebLLM engine off the main thread. The page talks to it through the
 * small protocol in ./protocol.ts, so the large WebLLM bundle is only fetched
 * when a visitor starts the assistant.
 */
import { MLCEngine, type ChatCompletionMessageParam } from "@mlc-ai/web-llm";
import type { WorkerRequest, WorkerResponse } from "./protocol";

// The app compiles against the DOM library; describe just the worker scope we use.
type WorkerScope = {
  postMessage(message: WorkerResponse): void;
  onmessage: ((event: MessageEvent<WorkerRequest>) => void) | null;
};
const scope = self as unknown as WorkerScope;
const post = (message: WorkerResponse) => scope.postMessage(message);

let engine: MLCEngine | null = null;
let loadedModel: string | null = null;

function describe(error: unknown): { name: string; message: string } {
  if (error instanceof Error) return { name: error.name || "Error", message: error.message || String(error) };
  return { name: "Error", message: String(error) };
}

scope.onmessage = async (event: MessageEvent<WorkerRequest>) => {
  const request = event.data;

  if (request.type === "load") {
    try {
      engine ??= new MLCEngine({
        initProgressCallback: (report) => post({ type: "progress", progress: report.progress, text: report.text }),
      });
      if (loadedModel !== request.modelId) {
        loadedModel = null;
        await engine.reload(request.modelId);
        loadedModel = request.modelId;
      }
      post({ type: "ready", modelId: request.modelId });
    } catch (error) {
      loadedModel = null;
      post({ type: "load-error", ...describe(error) });
    }
    return;
  }

  if (request.type === "interrupt") {
    try { await engine?.interruptGenerate(); } catch { /* nothing to stop */ }
    return;
  }

  // generate
  if (!engine || !loadedModel) {
    post({ type: "error", id: request.id, name: "NotLoaded", message: "The model is not loaded yet." });
    return;
  }
  try {
    const chunks = await engine.chat.completions.create({
      messages: request.messages as ChatCompletionMessageParam[],
      stream: true,
      max_tokens: request.maxTokens,
      temperature: request.temperature,
      top_p: 0.9,
    });
    let text = "";
    let finishReason: string | null = null;
    for await (const chunk of chunks) {
      const choice = chunk.choices[0];
      const delta = choice?.delta?.content ?? "";
      if (delta) {
        text += delta;
        post({ type: "delta", id: request.id, text: delta });
      }
      if (choice?.finish_reason) finishReason = choice.finish_reason;
    }
    post({ type: "done", id: request.id, text, finishReason });
  } catch (error) {
    post({ type: "error", id: request.id, ...describe(error) });
  }
};
