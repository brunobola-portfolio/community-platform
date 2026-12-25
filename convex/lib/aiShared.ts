import { GoogleGenAI } from "@google/genai";

/** Entry point of the Node actions (voice, images, geo, studio): the Gemini client plus the shared guards. */

export function getAI(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error(
      "GEMINI_API_KEY nao configurada. Configura no Convex Dashboard > Settings > Environment Variables."
    );
  }
  return new GoogleGenAI({ apiKey });
}

export { AI_FEATURE } from "./aiUsageStats";
export { classifyProviderError, consumePublicBudget, logAiUsage, type AiLogEntry } from "./aiGuards";
export { injectionPatterns } from "./aiChat/prompt";
