/**
 * Which page a preview address stands for, and what a card says about the pages
 * that have no text of their own. Pure, so the addresses the web server rule
 * forwards and the ones answered here are tested against each other.
 */

import { parseEventDate } from "./time";

export type ShareKind = "events" | "blog" | "clubes" | "sorteios";
export interface ShareTarget {
    kind: ShareKind;
    slug: string;
    /** The live page under an event: `/events/<slug>/torneio`. */
    tournament: boolean;
}

const KINDS: readonly string[] = ["events", "blog", "clubes", "sorteios"] satisfies ShareKind[];

/** Reads `/share/<kind>/<slug>` and `/share/events/<slug>/torneio`; null for anything else. */
export function shareTarget(pathname: string): ShareTarget | null {
    const [, , kind, rawSlug, below, ...rest] = pathname.replace(/\/$/, "").split("/");
    if (!KINDS.includes(kind) || !rawSlug || rest.length) return null;
    const tournament = kind === "events" && below === "torneio";
    if (below !== undefined && !tournament) return null;
    try {
        return { kind: kind as ShareKind, slug: decodeURIComponent(rawSlug), tournament };
    } catch {
        return null; // A malformed escape is just an unknown address
    }
}

/** The address on the site that the preview is about. */
export const sharedPath = ({ kind, slug, tournament }: ShareTarget): string =>
    `/${kind}/${encodeURIComponent(slug)}${tournament ? "/torneio" : ""}`;

/** Where people go when there is nothing to describe: the list, or the home page for draws, which have none. */
export const listPath = (kind: ShareKind): string => (kind === "sorteios" ? "/" : `/${kind}`);

/** "Sábado, 18 de julho"; empty when the text is not a date. */
export function shareDay(date: string): string {
    const at = parseEventDate(date);
    if (Number.isNaN(at)) return "";
    const day = new Date(at).toLocaleDateString("pt-PT", { weekday: "long", day: "numeric", month: "long", timeZone: "Europe/Lisbon" });
    return `${day.charAt(0).toUpperCase()}${day.slice(1)}`;
}

export function raffleSummary(raffle: { ticketPrice: number; drawDate?: string; status: string; prizes: { name: string }[] }): string {
    if (raffle.status === "drawn") return "Sorteio realizado: veja os números premiados.";
    const price = raffle.ticketPrice > 0
        ? `${raffle.ticketPrice.toLocaleString("pt-PT", { style: "currency", currency: "EUR" })} cada número`
        : "Participação grátis";
    const day = raffle.drawDate ? shareDay(raffle.drawDate) : "";
    return [price, day && `sorteio: ${day.toLowerCase()}`, raffle.prizes[0] && `1.º prémio: ${raffle.prizes[0].name}`].filter(Boolean).join(" · ");
}
