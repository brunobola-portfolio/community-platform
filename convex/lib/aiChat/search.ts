/** Text search over the few hundred rows an association has, accent- and plural-blind. */

import { queryTerms, stem } from "../../../content/help/search";
import { normalize } from "../../../utils/text";

/** Words that name the kind of thing asked for, not which one: they match everything or nothing. */
const GENERIC = new Set(["evento", "eventos", "atividade", "atividades", "clube", "clubes", "noticia", "noticias", "proximo", "proximos", "proxima", "ultimo", "ultimos", "ultima", "quando", "associacao"]);

export function searchTerms(query: string): string[] {
  return queryTerms(query).filter((term) => !GENERIC.has(term));
}

function hits(terms: string[], text: string): number {
  const words = normalize(text).split(/[^a-z0-9€]+/).filter(Boolean).map(stem);
  return terms.filter((term) => words.some((w) => w.startsWith(stem(term)))).length;
}

/**
 * The items that match the most words, in their original order. "torneio de
 * sueca" returns the sueca tournaments and not every tournament, but a word
 * nobody used ("torneio de sueca de natal") does not empty the list. With no
 * meaningful word the list comes back whole.
 */
export function matchItems<T>(items: T[], query: string | undefined, textOf: (item: T) => string): T[] {
  const terms = searchTerms(query ?? "");
  if (!terms.length) return items;
  const scored = items.map((item) => ({ item, score: hits(terms, textOf(item)) }));
  const best = Math.max(0, ...scored.map((s) => s.score));
  return best === 0 ? [] : scored.filter((s) => s.score === best).map((s) => s.item);
}

/**
 * Finds one item by its slug, or by the closest name when the model did not have
 * it. `prefer` only chooses between items that match equally well: asked for a
 * petanca tournament without results, the sueca one is not an answer.
 */
export function findItem<T extends { slug: string }>(items: T[], ref: string, textOf: (item: T) => string, prefer?: (item: T) => boolean): T | undefined {
  const wanted = ref.trim().split(/[?#]/)[0].replace(/\/(torneio)?$/, "").split("/").filter(Boolean).pop() ?? "";
  const exact = items.find((i) => i.slug === wanted);
  if (exact) return exact;
  const words = ref.replace(/[-/]/g, " ");
  if (!searchTerms(words).length) return undefined;
  const found = matchItems(items, words, textOf);
  return (prefer && found.find(prefer)) ?? found[0];
}
