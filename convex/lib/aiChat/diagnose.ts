/** What the backoffice "Testar" button says when a model does not answer, in words that tell the admin what to do next. */

import type { AiProviderKind } from "../aiProvider";
import { ProviderError, errorText } from "./errors";

const WHERE: Record<AiProviderKind, string> = { openrouter: "OpenRouter", gemini: "Google Gemini", custom: "servidor próprio" };

function byStatus(status: number | undefined, kind: AiProviderKind): string | null {
  switch (status) {
    case 401:
    case 403: return kind === "gemini"
      ? "O Google recusou a chave GEMINI_API_KEY do servidor. Confirme-a no painel do Convex."
      : `A chave foi recusada (${WHERE[kind]}). Copie-a de novo, completa e sem espaços.`;
    case 402: return "A conta do OpenRouter não tem saldo. Carregue-a em openrouter.ai/credits e teste de novo.";
    case 404: return "Este modelo não existe ou foi retirado. Escolha Rápido, Equilibrado ou Qualidade.";
    case 429: return "O fornecedor está a limitar os pedidos. Aguarde um minuto; os modelos gratuitos fazem-no muitas vezes.";
    default: return status !== undefined && status >= 500 ? "O fornecedor está com problemas neste momento. Teste de novo daqui a pouco." : null;
  }
}

/** Never includes the raw provider text beyond a short, last-resort excerpt. */
export function explainFailure(error: unknown, kind: AiProviderKind): string {
  const known = byStatus(error instanceof ProviderError ? error.status : undefined, kind);
  if (known) return known;
  const text = errorText(error);
  if (/timeout/i.test(text)) return "O modelo demorou demasiado a responder. Os visitantes também esperariam: escolha outra opção.";
  if (/resposta vazia/i.test(text)) return "O modelo não devolveu texto. Escolha outra opção.";
  if (/fetch|network|connect|dns/i.test(text)) return `Não foi possível contactar o ${WHERE[kind]}. Confirme o endereço e que está acessível pela internet.`;
  return `O modelo recusou o pedido: ${text.slice(0, 160)}`;
}

export function missingSetup(kind: AiProviderKind): string {
  if (kind === "openrouter") return "Falta a chave do OpenRouter. Cole-a no campo da chave e teste de novo.";
  if (kind === "gemini") return "Falta a GEMINI_API_KEY no painel do Convex.";
  return "Falta o URL do servidor próprio.";
}
