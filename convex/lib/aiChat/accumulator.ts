/**
 * Rebuilds one assistant message from the pieces an OpenAI-compatible stream
 * sends: text deltas, tool calls whose arguments arrive a few characters at a
 * time, opaque reasoning and, at the end, usage.
 */

import { ProviderError } from "./errors";
import type { Completion, CompletionUsage, ToolCall } from "./types";

interface ToolCallDelta {
  index?: number;
  id?: string;
  function?: { name?: string; arguments?: unknown };
  extra_content?: unknown;
}

interface MessagePart {
  content?: string | null;
  tool_calls?: ToolCallDelta[];
  reasoning?: string | null;
  reasoning_content?: string | null;
  reasoning_details?: unknown[];
}

interface CompletionPayload {
  choices?: Array<{ delta?: MessagePart; message?: MessagePart; finish_reason?: string | null }>;
  usage?: CompletionUsage | null;
  error?: { message?: string; code?: number | string } | string;
}

export interface AccumulatorHooks {
  onText?: (text: string) => void;
  /** Something useful arrived: text or the start of a tool call. */
  onProgress?: () => void;
  /** The model is thinking: alive, but nothing to show yet. */
  onReasoning?: () => void;
}

interface TextDetail { type: string; text?: string; summary?: string }

/** Thinking streams in fragments, but the provider expects each block back whole. */
function mergeReasoning(list: unknown[], incoming: unknown[]) {
  for (const item of incoming) {
    const next = item as TextDetail;
    const last = list[list.length - 1] as TextDetail | undefined;
    const field = next.type === "reasoning.text" ? "text" : next.type === "reasoning.summary" ? "summary" : null;
    if (field && last?.type === next.type) {
      list[list.length - 1] = { ...last, ...next, [field]: `${last[field] ?? ""}${next[field] ?? ""}` };
    } else {
      list.push(item);
    }
  }
}

export class CompletionAccumulator {
  private text = "";
  private calls: ToolCall[] = [];
  /** Position of each streamed index in `calls`: some servers reuse index 0 for every call. */
  private slots = new Map<number, number>();
  private reasoning: unknown[] = [];
  private usage?: CompletionUsage;

  constructor(private readonly hooks: AccumulatorHooks = {}) {}

  /** One JSON payload: a stream chunk, or a whole completion from a server that ignored `stream`. */
  add(data: string): void {
    let payload: CompletionPayload;
    try {
      payload = JSON.parse(data) as CompletionPayload;
    } catch {
      return; // a malformed line must not lose the rest of the answer
    }
    if (payload.error) {
      const { message, code } = typeof payload.error === "string" ? { message: payload.error, code: undefined } : payload.error;
      throw new ProviderError(`Fornecedor de IA: ${code ?? ""} ${message ?? "erro"}`.slice(0, 220), typeof code === "number" ? code : undefined);
    }
    if (payload.usage) this.usage = payload.usage;
    const choice = payload.choices?.[0];
    const part = choice?.delta ?? choice?.message;
    if (part) this.addPart(part);
  }

  private addPart(part: MessagePart) {
    if (part.reasoning_details?.length) mergeReasoning(this.reasoning, part.reasoning_details);
    if (part.reasoning || part.reasoning_content || part.reasoning_details?.length) this.hooks.onReasoning?.();
    if (part.content) {
      this.text += part.content;
      this.hooks.onProgress?.();
      this.hooks.onText?.(part.content);
    }
    part.tool_calls?.forEach((delta, position) => this.addToolCall(delta, delta.index ?? position));
  }

  private addToolCall(delta: ToolCallDelta, index: number) {
    this.hooks.onProgress?.();
    let slot = this.slots.get(index);
    // A different id on a known index is a new call, not more of the old one
    if (slot !== undefined && delta.id && this.calls[slot].id && delta.id !== this.calls[slot].id) slot = undefined;
    if (slot === undefined) {
      slot = this.calls.length;
      this.calls.push({ id: "", name: "", arguments: "" });
      this.slots.set(index, slot);
    }
    const call = this.calls[slot];
    if (delta.id) call.id = delta.id;
    if (delta.function?.name) call.name = delta.function.name;
    const args = delta.function?.arguments;
    if (args !== undefined && args !== null) call.arguments += typeof args === "string" ? args : JSON.stringify(args);
    if (delta.extra_content !== undefined) call.extra = delta.extra_content;
  }

  result(): Completion {
    return {
      text: this.text,
      toolCalls: this.calls.filter((c) => c.name).map((c, i) => ({ ...c, id: c.id || `call_${i}` })),
      usage: this.usage,
      reasoningDetails: this.reasoning.length ? this.reasoning : undefined,
    };
  }
}
