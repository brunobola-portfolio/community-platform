/**
 * The assistant on the server. `answerQuestion` is what visitors reach, by
 * stream (aiStream.ts) or by action (ai.ts), with the same limits; `converse`
 * is the part the backoffice test shares.
 */

import { ConvexError } from "convex/values";
import { api, internal } from "../../_generated/api";
import type { ActionCtx } from "../../_generated/server";
import { PUBLIC_TUTORIALS } from "../../../content/help/public";
import { plainText } from "../../../content/help/format";
import { fillTokens, searchHelp } from "../../../content/help/search";
import { createCostMeter, geminiCost, openRouterCost } from "../aiCost";
import { classifyProviderError, consumePublicBudget, logAiUsage } from "../aiGuards";
import { AI_FEATURE } from "../aiUsageStats";
import { StoppedError, errorText } from "./errors";
import { classifyAnswer, followUps } from "./followUps";
import { runConversation, type LoopResult } from "./loop";
import { chatCandidates, type ChatModelSettings } from "./models";
import { buildSystemPrompt, historyMessages, injectionPatterns, type Essentials, type HistoryTurn } from "./prompt";
import { streamCompletion } from "./request";
import { matchItems } from "./search";
import { isToolName, parseArguments, toolResult, toolsFor } from "./tools";
import { tournamentSummary, type PublicTournament } from "./tournament";
import type { Candidate, ChatEmitter, Completion, SuggestedAction, ToolCall } from "./types";

type Ctx = Pick<ActionCtx, "runQuery" | "runMutation">;

/** Guides for visitors that answer the question; falls back to the closest when no guide has every word. */
function helpGuides(question: string, siteName: string) {
  const exact = searchHelp(PUBLIC_TUTORIALS, question);
  const guides = exact.length ? exact : question ? matchItems(PUBLIC_TUTORIALS, question, (t) => [t.title, ...t.keywords].join(" ")) : [];
  const say = (text: string) => plainText(fillTokens(text, { siteName }));
  return guides.slice(0, 2).map((t) => ({ titulo: say(t.title), resumo: say(t.recap), passos: t.steps.map((s) => say(s.tip ? `${s.text} (${s.tip})` : s.text)), pagina: `/ajuda?ajuda=${t.id}` }));
}

async function runTool(ctx: Ctx, call: ToolCall, o: { now: number; signedIn: boolean; siteName: string }): Promise<unknown> {
  const args = parseArguments(call.arguments);
  const { now } = o;
  const data = internal.lib.aiChat.data;
  if (!isToolName(call.name)) return { erro: "Essa ferramenta não existe." };
  switch (call.name) {
    case "procurar_eventos": return await ctx.runQuery(data.searchEvents, { now, text: args.texto, when: args.quando });
    case "ver_evento": return (await ctx.runQuery(data.eventByRef, { now, ref: args.evento ?? "" })) ?? { erro: "Não há nenhum evento com esse nome." };
    case "ver_torneio": {
      const slug = await ctx.runQuery(data.tournamentSlug, { now, ref: args.evento ?? "" });
      const found = slug ? await ctx.runQuery(api.tournamentPublic.byEventSlug, { slug }) : null;
      return found ? tournamentSummary(found as PublicTournament) : { erro: "Não há nenhum torneio com esse nome." };
    }
    case "ver_clube": return await ctx.runQuery(data.clubByRef, { now, ref: args.clube ?? "" });
    case "ver_sorteios": return await ctx.runQuery(data.raffles, { now });
    case "procurar_noticias": return await ctx.runQuery(data.searchNews, { text: args.texto });
    case "sobre_associacao": return await ctx.runQuery(data.about, { topic: args.tema ?? "missao" });
    case "ajuda_do_site": return { guias: helpGuides(args.pergunta ?? "", o.siteName) };
    case "ver_documentos": return o.signedIn ? await ctx.runQuery(data.documentTitles, {}) : { erro: "Só para sócios com sessão iniciada." };
  }
}

function costOf(candidate: Candidate, completion: Completion): number | undefined {
  const usage = completion.usage;
  if (candidate.kind === "openrouter") return openRouterCost(candidate.model, usage);
  if (candidate.kind !== "gemini" || !usage) return undefined;
  // Google leaves the thinking tokens out of completion_tokens but bills them
  const output = Math.max(usage.completion_tokens ?? 0, (usage.total_tokens ?? 0) - (usage.prompt_tokens ?? 0));
  return geminiCost(candidate.model, { promptTokenCount: usage.prompt_tokens, candidatesTokenCount: output });
}

export interface AssistantSettings extends ChatModelSettings {
  enableChatbot?: boolean;
  aiGuardrailsEnabled?: boolean;
  aiSystemPromptExtra?: string;
  aiAllowedTopics?: string;
  aiForbiddenTopics?: string;
}

interface ConverseInput {
  message: string;
  history?: HistoryTurn[];
  settings: AssistantSettings | null;
  essentials: Essentials;
  candidates: Candidate[];
  signedIn: boolean;
  now: number;
  addCost: (cost: number | undefined) => void;
  signal?: AbortSignal;
}

export async function converse(ctx: Ctx, input: ConverseInput, emit: ChatEmitter): Promise<LoopResult> {
  const { settings, essentials, signedIn, now } = input;
  const guardrails = settings?.aiGuardrailsEnabled !== false;
  const system = buildSystemPrompt(essentials, {
    extra: settings?.aiSystemPromptExtra, allowedTopics: settings?.aiAllowedTopics, forbiddenTopics: settings?.aiForbiddenTopics,
    guardrails, signedIn, now,
  });
  return await runConversation({
    candidates: input.candidates,
    messages: [{ role: "system", content: system }, ...historyMessages(input.history, guardrails), { role: "user", content: input.message }],
    tools: toolsFor({ clubs: essentials.clubs.length > 0, raffles: essentials.hasRaffles, news: essentials.hasNews, signedIn }),
    complete: streamCompletion,
    execute: async (call) => toolResult(await runTool(ctx, call, { now, signedIn, siteName: essentials.siteName })),
    emit,
    signal: input.signal,
    onUsage: (candidate, completion) => input.addCost(costOf(candidate, completion)),
    onFailure: (candidate, error) => console.warn(`Assistant model ${candidate.model} failed: ${errorText(error).slice(0, 160)}`),
  });
}

export interface Question {
  message: string;
  /** Random per-browser id so anonymous visitors get their own bucket. */
  sessionId?: string;
  history?: HistoryTurn[];
}

export interface Answer { text: string; suggestedActions: SuggestedAction[]; truncated: boolean }

const MAX_MESSAGE_CHARS = 2000;

/** Honest and useful when no model answered in time: how to reach a person. */
function lateReply(site: Essentials): string {
  const contact = [site.phone && `telefone ${site.phone}`, site.email && `email ${site.email}`].filter(Boolean).join(" ou ");
  return `Não consegui responder a tempo. Tente de novo dentro de momentos${contact ? `, ou contacte a associação: ${contact}` : ""}. A agenda está sempre em [Eventos](/events).`;
}

async function prepare(ctx: Ctx, question: Question, userId: string | null, now: number) {
  // Public chatbot: a per-user (or per-browser session) bucket plus a global
  // anonymous ceiling, so one client cannot drain the whole quota
  await consumePublicBudget(ctx, "ai:chat", userId, question.sessionId);
  const [settings, essentials] = await Promise.all([
    ctx.runQuery(internal.settings.getForAI),
    ctx.runQuery(internal.lib.aiChat.data.essentials, { now }),
  ]);
  // Admins test the assistant from the backoffice before switching it on for visitors
  if (settings?.enableChatbot === false && !(await ctx.runQuery(api.lib.actionAuth.isAdminCaller))) throw new ConvexError("ERR_UNAVAILABLE");
  return { settings, essentials };
}

const isToken = (error: unknown): error is ConvexError<string> =>
  error instanceof ConvexError && typeof error.data === "string" && error.data.startsWith("ERR_");

/** Answers a visitor. Throws only ConvexError("ERR_*"), or StoppedError when the visitor gave up. */
export async function answerQuestion(ctx: Ctx, question: Question, emit: ChatEmitter, signal?: AbortSignal): Promise<Answer> {
  const now = Date.now();
  const meter = createCostMeter();
  const log = { userId: "unknown", action: "chat", feature: AI_FEATURE.chat, model: "unknown", startedAt: now };
  try {
    const userId: string | null = await ctx.runQuery(api.lib.actionAuth.getOptionalAuth);
    log.userId = userId ?? "anonymous";
    const { settings, essentials } = await prepare(ctx, question, userId, now);
    // The client already caps the message; the server is the boundary
    const message = question.message.trim().slice(0, MAX_MESSAGE_CHARS);
    if (settings?.aiGuardrailsEnabled !== false && injectionPatterns.test(message)) {
      await logAiUsage(ctx, { ...log, classification: "INJECTION" });
      return { text: `Sou o assistente da ${essentials.siteName} e só ajudo com informações sobre a associação. Em que posso ser útil?`, suggestedActions: followUps("", message, essentials), truncated: false };
    }
    const candidates = chatCandidates(settings);
    log.model = candidates[0]?.model ?? "unknown";
    const result = await converse(ctx, { message, history: question.history, settings, essentials, candidates, signedIn: userId !== null, now, addCost: meter.add, signal }, emit);
    const text = result.timedOut ? lateReply(essentials) : result.text;
    await logAiUsage(ctx, {
      ...log, model: result.model, costUsd: meter.total,
      classification: classifyAnswer(text, result.toolsUsed),
      ...(result.timedOut ? { error: "ERR_UNAVAILABLE: timeout" } : {}),
    });
    return { text, suggestedActions: followUps(text, message, essentials), truncated: result.truncated || result.timedOut };
  } catch (error) {
    if (error instanceof StoppedError) {
      await logAiUsage(ctx, { ...log, costUsd: meter.total });
      throw error;
    }
    // A deliberate ERR_* refusal is already the answer; re-classifying its text would be a coincidence
    if (isToken(error)) throw error;
    const raw = error instanceof ConvexError ? String(error.data) : errorText(error);
    console.error("AI Chat error:", raw.slice(0, 300));
    const token = classifyProviderError(raw);
    await logAiUsage(ctx, { ...log, costUsd: meter.total, error: `${token}: ${raw.slice(0, 180)}` });
    // ConvexError: plain Error messages are redacted to "Server Error" on
    // production deployments, which would break the client's token mapping
    throw new ConvexError(token);
  }
}
