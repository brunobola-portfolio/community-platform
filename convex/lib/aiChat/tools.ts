/**
 * What the assistant can look up. Each tool reads data any visitor sees on the
 * site (data.ts); the definitions are short because they travel with every question.
 */

import type { ToolDefinition } from "./types";

export type ToolName =
  | "procurar_eventos" | "ver_evento" | "ver_torneio" | "ver_clube" | "ver_sorteios"
  | "procurar_noticias" | "sobre_associacao" | "ajuda_do_site" | "ver_documentos";

/** Which kinds of content exist, so nobody pays for a tool that can only answer "nothing". */
export interface Available { clubs: boolean; raffles: boolean; news: boolean; signedIn: boolean }

export const ASSOCIATION_TOPICS = ["equipa", "historia", "areas", "numeros", "parceiros", "missao"] as const;
export type AssociationTopic = (typeof ASSOCIATION_TOPICS)[number];

const text = (description: string) => ({ type: "string", description });

function tool(name: ToolName, description: string, properties: Record<string, unknown>, required: string[] = []): ToolDefinition {
  return { name, description, parameters: { type: "object", properties, required, additionalProperties: false } };
}

const EVENT_REF = text("O que vem depois de /events/ no link, ou o nome do evento.");

const TOOLS: Record<ToolName, ToolDefinition> = {
  procurar_eventos: tool("procurar_eventos", "Procura na agenda, incluindo eventos já realizados e torneios.", {
    texto: text("Nome, modalidade, local ou mês. Vazio para ver todos."),
    quando: { type: "string", enum: ["futuros", "passados", "todos"], description: "Na dúvida, todos." },
  }),
  ver_evento: tool("ver_evento", "Detalhes de um evento: programa, preço, inscrições e como se inscrever.", { evento: EVENT_REF }, ["evento"]),
  ver_torneio: tool("ver_torneio", "Um torneio: como se joga, classificação, próximos jogos, resultados, pódio e quem ganhou a consolação e a complementar (os quadros de quem perde).", { evento: EVENT_REF }, ["evento"]),
  ver_clube: tool("ver_clube", "Horário, regulamento, próximos eventos e ranking da época de um clube: quem vai à frente no ano, somando os torneios. Para um só torneio, ver_torneio.", { clube: text("Nome ou modalidade."), ano: text("Ano do ranking, se for perguntado.") }, ["clube"]),
  ver_sorteios: tool("ver_sorteios", "Sorteios de prémios a decorrer e os últimos já sorteados.", {}),
  procurar_noticias: tool("procurar_noticias", "Procura nas notícias publicadas no site.", { texto: text("Assunto. Vazio para as mais recentes.") }),
  sobre_associacao: tool("sobre_associacao", "Direção e equipa, história, áreas de atuação, números, parceiros ou missão.", {
    tema: { type: "string", enum: [...ASSOCIATION_TOPICS] },
  }, ["tema"]),
  ajuda_do_site: tool("ajuda_do_site", "Guias de utilização do site: inscrever-se, área de sócio, pagar a quota, palavra-passe, pedir conta.", { pergunta: text("Duas ou três palavras.") }, ["pergunta"]),
  ver_documentos: tool("ver_documentos", "Lista dos documentos para sócios (estatutos, atas, regulamentos).", {}),
};

export function toolsFor(available: Available): ToolDefinition[] {
  const names: ToolName[] = ["procurar_eventos", "ver_evento", "ver_torneio"];
  if (available.clubs) names.push("ver_clube");
  if (available.raffles) names.push("ver_sorteios");
  if (available.news) names.push("procurar_noticias");
  names.push("sobre_associacao", "ajuda_do_site");
  if (available.signedIn) names.push("ver_documentos");
  return names.map((n) => TOOLS[n]);
}

/** Shown while the lookup runs. */
const STATUS: Record<ToolName, string> = {
  procurar_eventos: "A ver a agenda…",
  ver_evento: "A ver os detalhes do evento…",
  ver_torneio: "A ver o torneio…",
  ver_clube: "A ver o clube…",
  ver_sorteios: "A ver os sorteios…",
  procurar_noticias: "A ver as notícias…",
  sobre_associacao: "A ver a informação da associação…",
  ajuda_do_site: "A ver os guias de ajuda…",
  ver_documentos: "A ver os documentos…",
};

export const isToolName = (name: string): name is ToolName => Object.hasOwn(TOOLS, name);
export const statusLabel = (name: string): string => (isToolName(name) ? STATUS[name] : "A procurar…");

/** The model's arguments as short strings; broken JSON or a wrong type counts as "not given". */
export function parseArguments(json: string): Record<string, string> {
  let value: unknown;
  try {
    value = JSON.parse(json || "{}");
  } catch {
    return {};
  }
  if (typeof value !== "object" || value === null || Array.isArray(value)) return {};
  return Object.fromEntries(Object.entries(value).filter((e): e is [string, string] => typeof e[1] === "string").map(([k, v]) => [k, v.trim().slice(0, 120)]));
}

/** A result longer than this is cut: it would slow the answer and push the question out of focus. */
const MAX_RESULT_CHARS = 7000;

export function toolResult(value: unknown): string {
  const json = JSON.stringify(value);
  return json.length > MAX_RESULT_CHARS ? `${json.slice(0, MAX_RESULT_CHARS)}… (cortado)` : json;
}
