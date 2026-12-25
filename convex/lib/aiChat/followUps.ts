/** What comes after the answer: the buttons under it and the category in the usage log. */

import { REFUSAL_OPENING, type Essentials } from "./prompt";
import { takesRegistrations } from "./shape";
import type { SuggestedAction } from "./types";

export type Classification = "ASSOCIACAO" | "GERAL" | "FORA_DE_TEMA" | "INJECTION";

/** Read from the answer instead of asking a model to label the question first, which doubled the wait. */
export function classifyAnswer(text: string, toolsUsed: string[]): Classification {
  if (text.trimStart().startsWith(REFUSAL_OPENING)) return "FORA_DE_TEMA";
  return toolsUsed.length || /\]\(\/[a-z]/.test(text) ? "ASSOCIACAO" : "GERAL";
}

type SiteFacts = Pick<Essentials, "upcoming" | "clubs" | "raffles" | "openingHours" | "quotaAmount">;

/** Questions this site can answer today; the opening screen and the follow-ups share them. */
export function starterQuestions(site: SiteFacts): SuggestedAction[] {
  const next = site.upcoming[0];
  const tournament = site.upcoming.find((e) => e.modalidade && takesRegistrations(e));
  const list: Array<SuggestedAction | false | undefined> = [
    next && { label: "Próximos eventos", action: "Quais são os próximos eventos?" },
    tournament && { label: `Inscrever-me: ${tournament.titulo}`, action: `Como me inscrevo em ${tournament.titulo}?` },
    site.clubs.length > 0 && { label: `Horário: ${site.clubs[0].name}`, action: `Qual é o horário de ${site.clubs[0].name}?` },
    Boolean(site.openingHours) && { label: "Horário e morada", action: "Qual é o horário e onde fica a sede?" },
    site.raffles.length > 0 && { label: "Sorteios a decorrer", action: "Que sorteios estão a decorrer?" },
    { label: "Ser sócio", action: site.quotaAmount ? "Como posso ser sócio e quanto custa a quota?" : "Como posso ser sócio?" },
    !next && { label: "Últimos eventos", action: "Que eventos houve recentemente?" },
  ];
  return list.filter((s): s is SuggestedAction => Boolean(s));
}

const MAX_FOLLOW_UPS = 3;

/** Up to three next steps that the answer has not already covered. */
export function followUps(text: string, question: string, site: SiteFacts): SuggestedAction[] {
  const asked = question.trim().toLowerCase();
  const out: SuggestedAction[] = [];
  const event = /\]\((\/events\/[a-z0-9-]+)\)/.exec(text);
  const open = event && site.upcoming.some((e) => e.pagina === event[1] && takesRegistrations(e));
  if (open && !/inscre/i.test(asked)) out.push({ label: "Como me inscrevo?", action: "Como me inscrevo?" });
  if (/\]\(\/events\//.test(text) && !text.includes("](/events)")) out.push({ label: "Ver a agenda", action: "/events" });
  if (/\]\(\/clubes\//.test(text) && !text.includes("](/clubes)")) out.push({ label: "Todos os clubes", action: "/clubes" });
  for (const starter of starterQuestions(site)) {
    const covered = starter.label === "Próximos eventos" && Boolean(event);
    if (!covered && starter.action.toLowerCase() !== asked) out.push(starter);
  }
  return out.slice(0, MAX_FOLLOW_UPS);
}
