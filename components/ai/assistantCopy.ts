import { ConvexError } from 'convex/values';
import { AssistantError } from '../../utils/assistantStream';

/** Friendly copy for the stable ERR_* tokens of convex/ai.ts and convex/aiStream.ts. */
const ERROR_MESSAGES: Record<string, string> = {
  ERR_QUOTA: 'O assistente atingiu o limite de utilização. Tente mais tarde; entretanto, a agenda e as notícias continuam disponíveis.',
  ERR_RATE_LIMIT: 'Foram muitas perguntas seguidas. Aguarde um momento e tente de novo.',
  ERR_UNAVAILABLE: 'O assistente está temporariamente indisponível. Tente de novo dentro de momentos.',
  ERR_GENERIC: 'Não consegui responder agora. Tente de novo ou veja os eventos e as notícias.',
};

export function assistantErrorMessage(error: unknown): string {
  let token = '';
  if (error instanceof AssistantError) token = error.token;
  else if (error instanceof ConvexError) token = String(error.data);
  else if (error instanceof Error) token = /ERR_[A-Z_]+/.exec(error.message)?.[0] ?? '';
  return ERROR_MESSAGES[token] ?? 'Não foi possível obter resposta. Confirme a ligação à internet e tente de novo.';
}

export const welcomeText = (siteName: string): string =>
  `Olá! Sou o assistente da ${siteName}. Pergunte-me pela agenda, pelas inscrições, pelos horários ou pelas quotas.`;

export const STOPPED_TEXT = 'Resposta interrompida.';
