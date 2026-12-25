import { action, query } from "./_generated/server";
import { v } from "convex/values";
import { internal } from "./_generated/api";
import { answerQuestion } from "./lib/aiChat/run";
import { starterQuestions } from "./lib/aiChat/followUps";
import type { Essentials } from "./lib/aiChat/prompt";
import type { SuggestedAction } from "./lib/aiChat/types";

/**
 * The assistant without streaming: the browser falls back to it when the HTTP
 * route (aiStream.ts) cannot be reached. Same limits, same answer; both are thin
 * doors to lib/aiChat/run.ts. TTS/image live in aiMedia.ts, geo/enhance in aiText.ts.
 */

/** What the assistant returns to the client; explicit so the action type never references itself through `internal`. */
interface ChatReply {
  text: string;
  /** Always null since 2.26; kept because pages opened before an update still read it. */
  groundingChunks: null;
  suggestedActions: SuggestedAction[];
  truncated: boolean;
}

export const chat = action({
  args: {
    message: v.string(),
    /** Ignored since 2.26, accepted for the same open pages. */
    useMapsTool: v.optional(v.boolean()),
    sessionId: v.optional(v.string()),
    history: v.optional(v.array(v.object({ role: v.union(v.literal("user"), v.literal("model")), text: v.string() }))),
  },
  handler: async (ctx, args): Promise<ChatReply> => {
    const answer = await answerQuestion(ctx, { message: args.message, sessionId: args.sessionId, history: args.history }, () => undefined);
    return { ...answer, groundingChunks: null };
  },
});

/** Questions for the opening screen, from what this site has published. */
export const starters = query({
  args: { now: v.number() },
  handler: async (ctx, { now }): Promise<SuggestedAction[]> => {
    const site: Essentials = await ctx.runQuery(internal.lib.aiChat.data.essentials, { now });
    return starterQuestions(site).slice(0, 4);
  },
});
