/** Messages exchanged between the page and the on-device model worker. */

export type ChatRole = "system" | "user" | "assistant";
export type ChatMessage = { role: ChatRole; content: string };

export type WorkerRequest =
  | { type: "load"; modelId: string }
  | { type: "generate"; id: number; messages: ChatMessage[]; maxTokens: number; temperature: number }
  | { type: "interrupt" };

export type WorkerResponse =
  | { type: "progress"; progress: number; text: string }
  | { type: "ready"; modelId: string }
  | { type: "load-error"; name: string; message: string }
  | { type: "delta"; id: number; text: string }
  | { type: "done"; id: number; text: string; finishReason: string | null }
  | { type: "error"; id: number; name: string; message: string };
