/**
 * One question from start to finish: ask the model, run the lookups it asks
 * for, give it the results, and move to the next model when one fails. Pure
 * apart from the two functions it receives, so the rules are tested with a fake
 * provider and measured by scripts/ai-bench.mjs with real ones.
 */

import { ProviderError, StoppedError, errorText } from "./errors";
import { nextCandidate } from "./models";
import { candidateKey, type CompletionRequest } from "./request";
import { statusLabel } from "./tools";
import type { Candidate, ChatEmitter, ChatMessage, Completion, ToolCall, ToolDefinition } from "./types";

export const MAX_TOOL_ROUNDS = 3;
const MAX_CALLS_PER_ROUND = 4;
export const TOTAL_BUDGET_MS = 25_000;
/** Below this there is no time for a lookup and a second answer. */
const MIN_ROUND_MS = 6_000;
/** Below this another model would only start to answer. */
const MIN_RETRY_MS = 3_000;

export interface LoopInput {
  candidates: Candidate[];
  messages: ChatMessage[];
  tools: ToolDefinition[];
  complete: (candidate: Candidate, request: CompletionRequest) => Promise<Completion>;
  execute: (call: ToolCall) => Promise<string>;
  emit: ChatEmitter;
  /** Called for every request that finished, for the cost of the question. */
  onUsage?: (candidate: Candidate, completion: Completion) => void;
  /** Called when a model fails and another takes over. */
  onFailure?: (candidate: Candidate, error: unknown) => void;
  signal?: AbortSignal;
  now?: () => number;
  budgetMs?: number;
}

export interface LoopResult {
  text: string;
  model: string;
  toolsUsed: string[];
  /** The answer stopped before its end. */
  truncated: boolean;
  /** No model finished in time; there is no answer. */
  timedOut: boolean;
  firstTextMs?: number;
}

class Conversation {
  private index = 0;
  private readonly now: () => number;
  private readonly started: number;
  private readonly messages: ChatMessage[];
  private readonly toolsUsed: string[] = [];
  private firstTextMs?: number;
  /** Text of the current request already shown to the visitor. */
  private shown = "";

  constructor(private readonly input: LoopInput) {
    this.now = input.now ?? Date.now;
    this.started = this.now();
    this.messages = [...input.messages];
  }

  private remaining() {
    return (this.input.budgetMs ?? TOTAL_BUDGET_MS) - (this.now() - this.started);
  }

  private result(text: string, flags: Partial<Pick<LoopResult, "truncated" | "timedOut">> = {}): LoopResult {
    const model = this.input.candidates[Math.min(this.index, this.input.candidates.length - 1)]?.model ?? "unknown";
    return { text: text.trim(), model, toolsUsed: this.toolsUsed, truncated: false, timedOut: false, firstTextMs: this.firstTextMs, ...flags };
  }

  private show = (text: string) => {
    this.firstTextMs ??= this.now() - this.started;
    this.shown += text;
    this.input.emit({ type: "text", text });
  };

  private hide() {
    if (this.shown) this.input.emit({ type: "reset" });
    this.shown = "";
  }

  /** The next completion, from whichever model manages one; null when the time is up. */
  private async ask(toolChoice: "auto" | "none"): Promise<Completion | null> {
    const { candidates, complete, tools, signal, onUsage, onFailure } = this.input;
    for (;;) {
      const candidate = candidates[this.index];
      try {
        const completion = await complete(candidate, { messages: this.messages, tools, toolChoice, remainingMs: this.remaining(), signal, onText: this.show });
        onUsage?.(candidate, completion);
        const calls = toolChoice === "none" ? [] : completion.toolCalls;
        if (!completion.text.trim() && !calls.length) throw new ProviderError("Fornecedor de IA devolveu resposta vazia.");
        return { ...completion, toolCalls: calls };
      } catch (error) {
        if (signal?.aborted || error instanceof StoppedError) throw new StoppedError();
        onFailure?.(candidate, error);
        if (this.remaining() < MIN_RETRY_MS) return null;
        const next = nextCandidate(candidates, this.index, error);
        if (next < 0) {
          // Half an answer beats an error message
          if (this.shown.trim()) return null;
          throw error;
        }
        this.hide();
        this.index = next;
      }
    }
  }

  private async lookUp(completion: Completion) {
    const calls = completion.toolCalls.slice(0, MAX_CALLS_PER_ROUND);
    this.hide();
    this.input.emit({ type: "status", label: statusLabel(calls[0].name) });
    this.toolsUsed.push(...calls.map((c) => c.name));
    this.messages.push({
      role: "assistant", content: completion.text, toolCalls: calls,
      reasoningDetails: completion.reasoningDetails, origin: candidateKey(this.input.candidates[this.index]),
    });
    const results = await Promise.all(calls.map((call) => this.input.execute(call).catch((error: unknown) => {
      console.warn(`Assistant tool ${call.name} failed: ${errorText(error).slice(0, 160)}`);
      return JSON.stringify({ erro: "Não foi possível consultar agora." });
    })));
    calls.forEach((call, i) => this.messages.push({ role: "tool", toolCallId: call.id, content: results[i] }));
  }

  async run(): Promise<LoopResult> {
    if (!this.input.candidates.length) throw new ProviderError("Nenhum fornecedor de IA configurado (api key).", 401);
    for (let round = 0; ; round++) {
      const last = round >= MAX_TOOL_ROUNDS || this.remaining() < MIN_ROUND_MS;
      const completion = await this.ask(last ? "none" : "auto");
      if (!completion) return this.result(this.shown, this.shown.trim() ? { truncated: true } : { timedOut: true });
      if (!completion.toolCalls.length) return this.result(completion.text);
      await this.lookUp(completion);
      this.shown = "";
    }
  }
}

export function runConversation(input: LoopInput): Promise<LoopResult> {
  return new Conversation(input).run();
}
