import { plainText } from "../../../content/help/format";
import { PUBLIC_TUTORIALS } from "../../../content/help/public";
import { fillTokens, searchHelp } from "../../../content/help/search";
import { matchItems } from "./search";

/** Guides for visitors that answer the question; the closest ones when no guide has every word. */
export function helpGuides(question: string, siteName: string) {
  const exact = searchHelp(PUBLIC_TUTORIALS, question);
  const guides = exact.length || !question ? exact : matchItems(PUBLIC_TUTORIALS, question, (t) => [t.title, ...t.keywords].join(" "));
  const say = (text: string) => plainText(fillTokens(text, { siteName }));
  return guides.slice(0, 2).map((t) => ({ titulo: say(t.title), resumo: say(t.recap), passos: t.steps.map((s) => say(s.tip ? `${s.text} (${s.tip})` : s.text)), pagina: `/ajuda?ajuda=${t.id}` }));
}
