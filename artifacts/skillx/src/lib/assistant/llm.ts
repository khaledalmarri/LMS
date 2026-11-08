/**
 * Page-side client for the on-device model. Nothing here imports WebLLM: the
 * worker does, and it is only created when the visitor presses Start.
 */
import type { ChatMessage, WorkerRequest, WorkerResponse } from "./protocol";

export type ModelChoice = "standard" | "lite";

export const MODELS: Record<ModelChoice, { label: string; name: string; size: string; note: string; ids: { f16: string; f32: string } }> = {
  standard: {
    label: "Standard",
    name: "Qwen2.5 1.5B",
    size: "about 1 GB",
    note: "Better summaries",
    ids: { f16: "Qwen2.5-1.5B-Instruct-q4f16_1-MLC", f32: "Qwen2.5-1.5B-Instruct-q4f32_1-MLC" },
  },
  lite: {
    label: "Lite",
    name: "Qwen2.5 0.5B",
    size: "about 300 MB",
    note: "Faster, less accurate",
    ids: { f16: "Qwen2.5-0.5B-Instruct-q4f16_1-MLC", f32: "Qwen2.5-0.5B-Instruct-q4f32_1-MLC" },
  },
};

/** Every model above is compiled with a 4,096-token context window. */
export const CONTEXT_TOKENS = 4096;

export type GpuSupport = { ok: true; f16: boolean } | { ok: false };

type GpuAdapter = { features: { has(name: string): boolean } };
type GpuNavigator = { gpu?: { requestAdapter(options?: { powerPreference?: string }): Promise<GpuAdapter | null> } };

export async function detectGpu(): Promise<GpuSupport> {
  const gpu = (navigator as unknown as GpuNavigator).gpu;
  if (!gpu) return { ok: false };
  try {
    const adapter = await gpu.requestAdapter({ powerPreference: "high-performance" });
    if (!adapter) return { ok: false };
    return { ok: true, f16: adapter.features.has("shader-f16") };
  } catch {
    return { ok: false };
  }
}

export function modelIdFor(choice: ModelChoice, f16: boolean) {
  return f16 ? MODELS[choice].ids.f16 : MODELS[choice].ids.f32;
}

/** Best effort: has this browser already saved the model's weights? */
export async function isModelCached(modelId: string): Promise<boolean> {
  try {
    if (!("caches" in self) || !(await caches.has("webllm/model"))) return false;
    const cache = await caches.open("webllm/model");
    const keys = await cache.keys();
    return keys.some((request) => request.url.includes(`/${modelId}/`));
  } catch {
    return false;
  }
}

export type LoadProgress = { progress: number; phase: "download" | "cache" | "gpu" | "start"; detail: string };

/** WebLLM reports each phase from 0 to 1: weights download, load from cache, shader compile. */
export function readProgress(progress: number, text: string): LoadProgress {
  const fetched = /([\d.]+)\s*MB fetched/i.exec(text)?.[1];
  const phase: LoadProgress["phase"] = /^Fetching param cache/i.test(text) ? "download"
    : /^Loading model from cache/i.test(text) ? "cache"
    : /shader/i.test(text) ? "gpu"
    : "start";
  const detail = phase === "download" ? `Downloading the model${fetched ? ` (${Math.round(Number(fetched))} MB so far)` : ""}`
    : phase === "cache" ? "Loading the model from this device"
    : phase === "gpu" ? "Preparing your graphics card"
    : "Starting up";
  return { progress: Math.max(0, Math.min(1, progress || 0)), phase, detail };
}

export class EngineError extends Error {
  constructor(public kind: "unsupported" | "memory" | "network" | "storage" | "context" | "other", message: string, public detail = "") {
    super(message);
  }
}

/** Turn WebLLM / browser errors into something a visitor can act on. */
export function friendlyError(name: string, message: string): EngineError {
  const text = `${name} ${message}`;
  if (/ContextWindowSizeExceeded|exceed context window/i.test(text)) return new EngineError("context", "That was too long for the model to read at once.", message);
  if (/WebGPUNotAvailable|WebGPU is not supported|navigator\.gpu|no adapter/i.test(text)) return new EngineError("unsupported", "This browser cannot run the on-device model.", message);
  if (/DeviceLost|device was lost|out of memory|OOM|allocate|maxBufferSize|maxStorageBufferBindingSize/i.test(text)) return new EngineError("memory", "Your device ran out of graphics memory.", message);
  if (/Quota|storage/i.test(text)) return new EngineError("storage", "Your browser does not have enough storage space for the model.", message);
  if (/fetch|network|Load failed|connection|ERR_/i.test(text)) return new EngineError("network", "The model download was interrupted.", message);
  return new EngineError("other", "Something went wrong while running the model.", message);
}

type Pending = {
  resolve: (result: GenerateResult) => void;
  reject: (error: Error) => void;
  onDelta?: (text: string) => void;
};
export type GenerateOptions = { maxTokens: number; temperature: number; onDelta?: (text: string) => void };
export type GenerateResult = { text: string; finishReason: string | null };

export class AbortedError extends Error {
  constructor() { super("Stopped"); this.name = "AbortError"; }
}

class LocalLLM {
  private worker: Worker | null = null;
  private pending = new Map<number, Pending>();
  private nextId = 1;
  private queue: Promise<unknown> = Promise.resolve();
  private cancelLoad: ((error: Error) => void) | null = null;
  modelId: string | null = null;

  get ready() { return this.worker !== null && this.modelId !== null; }

  load(modelId: string, onProgress: (progress: LoadProgress) => void): Promise<void> {
    this.terminate();
    const worker = new Worker(new URL("./llm.worker.ts", import.meta.url), { type: "module", name: "fenn-model" });
    this.worker = worker;
    return new Promise<void>((resolve, reject) => {
      let settled = false;
      this.cancelLoad = (error) => { if (!settled) { settled = true; reject(error); } };
      worker.onmessage = (event: MessageEvent<WorkerResponse>) => {
        const message = event.data;
        switch (message.type) {
          case "progress":
            onProgress(readProgress(message.progress, message.text));
            break;
          case "ready":
            this.modelId = message.modelId;
            this.cancelLoad = null;
            settled = true;
            resolve();
            break;
          case "load-error":
            settled = true;
            this.cancelLoad = null;
            this.terminate();
            reject(friendlyError(message.name, message.message));
            break;
          case "delta":
            this.pending.get(message.id)?.onDelta?.(message.text);
            break;
          case "done":
            this.pending.get(message.id)?.resolve({ text: message.text, finishReason: message.finishReason });
            this.pending.delete(message.id);
            break;
          case "error":
            this.pending.get(message.id)?.reject(friendlyError(message.name, message.message));
            this.pending.delete(message.id);
            break;
        }
      };
      worker.onerror = (event) => {
        event.preventDefault();
        const error = friendlyError("WorkerError", event.message || "The model worker stopped.");
        if (!settled) { settled = true; reject(error); }
        this.cancelLoad = null;
        this.failPending(error);
        this.terminate();
      };
      this.send({ type: "load", modelId });
    });
  }

  /** Requests run one at a time; the engine holds a single conversation. */
  generate(messages: ChatMessage[], options: GenerateOptions): Promise<GenerateResult> {
    const run = () => new Promise<GenerateResult>((resolve, reject) => {
      if (!this.ready) { reject(new EngineError("other", "The model is not running.")); return; }
      const id = this.nextId++;
      this.pending.set(id, { resolve, reject, onDelta: options.onDelta });
      this.send({ type: "generate", id, messages, maxTokens: options.maxTokens, temperature: options.temperature });
    });
    const result = this.queue.then(run, run);
    this.queue = result.catch(() => undefined);
    return result;
  }

  interrupt() { this.send({ type: "interrupt" }); }

  /** Stops the worker (and any download in progress). The browser keeps finished downloads. */
  terminate() {
    this.worker?.terminate();
    this.worker = null;
    this.modelId = null;
    this.cancelLoad?.(new AbortedError());
    this.cancelLoad = null;
    this.failPending(new AbortedError());
  }

  private failPending(error: Error) {
    for (const pending of this.pending.values()) pending.reject(error);
    this.pending.clear();
  }

  private send(request: WorkerRequest) { this.worker?.postMessage(request); }
}

/** One engine per page, shared across routes, so the model loads only once. */
export const llm = new LocalLLM();
