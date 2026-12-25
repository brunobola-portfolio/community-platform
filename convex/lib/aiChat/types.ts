/** Shapes shared by the assistant's pure modules, its Convex functions, the UI and scripts/ai-bench.mjs. */

import type { ReasoningEffort } from "../aiDefaults";
import type { AiProviderKind } from "../aiProvider";

/** One endpoint and model the assistant may ask, in order of preference. */
export interface Candidate {
  kind: AiProviderKind;
  baseUrl: string;
  apiKey?: string;
  model: string;
  effort?: ReasoningEffort;
}

export interface ToolCall {
  id: string;
  name: string;
  /** JSON text exactly as the model wrote it. */
  arguments: string;
  /** Gemini's thought signature; it has to go back untouched or the next request is refused. */
  extra?: unknown;
}

export type ChatMessage =
  | { role: "system" | "user"; content: string }
  | {
    role: "assistant";
    content: string;
    toolCalls?: ToolCall[];
    reasoningDetails?: unknown[];
    /** Which candidate wrote it: opaque reasoning is only valid for the model that produced it. */
    origin?: string;
  }
  | { role: "tool"; toolCallId: string; content: string };

export interface ToolDefinition {
  name: string;
  description: string;
  parameters: Record<string, unknown>;
}

/** Token counts and, on OpenRouter, the real price. */
export interface CompletionUsage {
  prompt_tokens?: number;
  completion_tokens?: number;
  total_tokens?: number;
  cost?: number;
}

export interface Completion {
  text: string;
  toolCalls: ToolCall[];
  usage?: CompletionUsage;
  reasoningDetails?: unknown[];
}

export interface SuggestedAction { label: string; action: string }

/** What the HTTP route sends to the browser, one JSON object per SSE line. */
export type ChatEvent =
  | { type: "status"; label: string }
  | { type: "text"; text: string }
  /** The text so far was a false start (a tool is needed, or another model takes over). */
  | { type: "reset" }
  | { type: "done"; text: string; suggestedActions: SuggestedAction[]; truncated?: boolean }
  | { type: "error"; token: string };

export type ChatEmitter = (event: ChatEvent) => void;
