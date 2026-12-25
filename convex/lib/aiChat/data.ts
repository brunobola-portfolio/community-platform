/**
 * The reads behind the assistant's tools. Everything here is what a visitor can
 * already open on the site: published rows only, no contacts of people, no
 * payment details. A read that is not public checks the caller here, not only in
 * the tool that asks for it. Every query has a row limit.
 */

import { v } from "convex/values";
import { internalQuery, type QueryCtx } from "../../_generated/server";
import { getCurrentUser } from "../auth";
import { seasonRanking } from "../clubs/store";
import type { Doc, Id } from "../../_generated/dataModel";
import { todayIso } from "./dates";
import type { Essentials } from "./prompt";
import { findItem, matchItems } from "./search";
import { clubDetails, compact, eventDetails, eventLine, eventText, plain, postLine, raffleDetails, raffleLine, type EventExtras } from "./shape";

const MAX_EVENTS = 200;
const MAX_CLUBS = 50;
const LISTED_UPCOMING = 6;
const LISTED_RECENT = 3;
const RESULTS = 8;

type Event = Doc<"events">;

/** Published events on either side of today, nearest first. */
async function eventsOn(ctx: QueryCtx, side: "futuros" | "passados", now: number, limit: number): Promise<Event[]> {
  const today = todayIso(now);
  const rows = ctx.db.query("events");
  return side === "futuros"
    ? await rows.withIndex("by_status", (q) => q.eq("status", "published").gte("date", today)).order("asc").take(limit)
    : await rows.withIndex("by_status", (q) => q.eq("status", "published").lt("date", today)).order("desc").take(limit);
}

async function publishedClubs(ctx: QueryCtx) {
  const clubs = await ctx.db.query("clubs").withIndex("by_order").order("asc").take(MAX_CLUBS);
  return clubs.filter((c) => c.published);
}

async function namesFor(ctx: QueryCtx) {
  const [categories, clubs] = await Promise.all([ctx.db.query("categories").take(100), publishedClubs(ctx)]);
  const category = new Map<string, string>(categories.map((c) => [c._id, c.name]));
  const club = new Map<string, string>(clubs.map((c) => [c._id, c.name]));
  return (event: Event): EventExtras => ({ category: category.get(event.categoryId), club: event.clubId && club.get(event.clubId) });
}

/** Same conditions as the public tournament page (tournamentPublic.ts) and as isDrawDone (registrationRules.ts). */
async function tournamentExtras(ctx: QueryCtx, eventId: Id<"events">): Promise<EventExtras> {
  const row = await ctx.db.query("tournaments").withIndex("by_event", (q) => q.eq("eventId", eventId)).first();
  const drawn = row !== null && row.status !== "setup";
  return { drawn, publicTournament: drawn && row.publicResults };
}

async function toLines(ctx: QueryCtx, events: Event[], extrasOf: (e: Event) => EventExtras, now: number) {
  return await Promise.all(events.map(async (e) => eventLine(e, { ...extrasOf(e), ...(await tournamentExtras(ctx, e._id)) }, now)));
}

/** The facts that go with every question. */
export const essentials = internalQuery({
  args: { now: v.number() },
  handler: async (ctx, { now }): Promise<Essentials> => {
    const [settings, next, past, clubs, extrasOf, open, drawn, post] = await Promise.all([
      ctx.db.query("settings").first(),
      eventsOn(ctx, "futuros", now, 60),
      eventsOn(ctx, "passados", now, LISTED_RECENT),
      publishedClubs(ctx),
      namesFor(ctx),
      ctx.db.query("raffles").withIndex("by_status", (q) => q.eq("status", "open")).take(10),
      ctx.db.query("raffles").withIndex("by_status", (q) => q.eq("status", "drawn")).first(),
      ctx.db.query("posts").withIndex("by_published", (q) => q.eq("published", true)).first(),
    ]);
    return {
      siteName: settings?.siteName ?? "associação",
      siteFullName: settings?.siteFullName,
      locality: settings?.locality,
      region: settings?.region,
      foundedYear: settings?.foundedYear,
      venueName: settings?.venueName,
      address: settings?.address,
      mapsUrl: settings?.mapsUrl,
      openingHours: settings?.openingHours,
      phone: settings?.phone,
      email: settings?.contactEmail,
      quotaAmount: settings?.quotaAmount,
      instagramUrl: settings?.instagramUrl,
      upcoming: await toLines(ctx, next.slice(0, LISTED_UPCOMING), extrasOf, now),
      moreUpcoming: Math.max(0, next.length - LISTED_UPCOMING),
      recent: await toLines(ctx, past, extrasOf, now),
      clubs: clubs.map((c) => ({ name: c.name, slug: c.slug, modality: c.modality, schedule: c.schedule })),
      raffles: open.map((r) => ({ title: r.title, slug: r.slug, summary: raffleLine(r, now) })),
      hasRaffles: open.length > 0 || drawn !== null,
      hasNews: post !== null,
    };
  },
});

export const searchEvents = internalQuery({
  args: { now: v.number(), text: v.optional(v.string()), when: v.optional(v.string()) },
  handler: async (ctx, { now, text, when }) => {
    const [next, past, extrasOf] = await Promise.all([
      when === "passados" ? [] : eventsOn(ctx, "futuros", now, MAX_EVENTS),
      when === "futuros" ? [] : eventsOn(ctx, "passados", now, MAX_EVENTS),
      namesFor(ctx),
    ]);
    const found = matchItems([...next, ...past], text, (e) => eventText(e, extrasOf(e)));
    return {
      encontrados: found.length,
      eventos: await toLines(ctx, found.slice(0, RESULTS), extrasOf, now),
      nota: found.length ? undefined : "Nada na agenda com essas palavras, nem futuro nem passado.",
    };
  },
});

/** The event a question is about, by slug or by name. */
async function resolveEvent(ctx: QueryCtx, ref: string, now: number, extrasOf: (e: Event) => EventExtras): Promise<Event | undefined> {
  const [next, past] = await Promise.all([eventsOn(ctx, "futuros", now, MAX_EVENTS), eventsOn(ctx, "passados", now, MAX_EVENTS)]);
  return findItem([...next, ...past], ref, (e) => eventText(e, extrasOf(e)));
}

export const eventByRef = internalQuery({
  args: { now: v.number(), ref: v.string() },
  handler: async (ctx, { now, ref }) => {
    const extrasOf = await namesFor(ctx);
    const event = await resolveEvent(ctx, ref, now, extrasOf);
    if (!event) return null;
    return eventDetails(event, { ...extrasOf(event), ...(await tournamentExtras(ctx, event._id)) }, now);
  },
});

/** Slug of the tournament meant: a name may match several events, and only some have results to show. */
export const tournamentSlug = internalQuery({
  args: { now: v.number(), ref: v.string() },
  handler: async (ctx, { now, ref }): Promise<string | null> => {
    const extrasOf = await namesFor(ctx);
    const [next, past] = await Promise.all([eventsOn(ctx, "futuros", now, MAX_EVENTS), eventsOn(ctx, "passados", now, MAX_EVENTS)]);
    const tournaments = await ctx.db.query("tournaments").order("desc").take(200);
    const visible = new Set(tournaments.filter((t) => t.publicResults && t.status !== "setup").map((t) => t.eventId));
    return findItem([...next, ...past], ref, (e) => eventText(e, extrasOf(e)), (e) => visible.has(e._id))?.slug ?? null;
  },
});

export const clubByRef = internalQuery({
  args: { now: v.number(), ref: v.string(), year: v.optional(v.number()) },
  handler: async (ctx, { now, ref, year }) => {
    const clubs = await publishedClubs(ctx);
    const club = findItem(clubs, ref, (c) => [c.name, c.modality, c.tagline].join(" "));
    if (!club) return { erro: "Não há nenhum clube com esse nome.", clubes: clubs.map((c) => c.name) };
    const events = await ctx.db.query("events")
      .withIndex("by_club", (q) => q.eq("clubId", club._id).gte("date", todayIso(now)))
      .order("asc").take(20);
    const extrasOf = await namesFor(ctx);
    // Same condition and same table as the club's page (clubs.ranking)
    const ranking = club.showRanking === true ? await seasonRanking(ctx, club, "public", year) : null;
    return clubDetails(club, await toLines(ctx, events.filter((e) => e.status === "published").slice(0, 5), extrasOf, now), ranking);
  },
});

export const raffles = internalQuery({
  args: { now: v.number() },
  handler: async (ctx, { now }) => {
    const byStatus = (status: "open" | "drawn", limit: number) => ctx.db.query("raffles").withIndex("by_status", (q) => q.eq("status", status)).order("desc").take(limit);
    const [open, drawn] = await Promise.all([byStatus("open", 10), byStatus("drawn", 3)]);
    return { sorteios: [...open, ...drawn].map((r) => raffleDetails(r, now)) };
  },
});

export const searchNews = internalQuery({
  args: { text: v.optional(v.string()) },
  handler: async (ctx, { text }) => {
    const posts = await ctx.db.query("posts").withIndex("by_published", (q) => q.eq("published", true)).order("desc").take(100);
    const found = matchItems(posts, text, (p) => [p.title, p.excerpt, ...(p.tags ?? []), plain(p.content, 1500)].join(" "));
    return { encontradas: found.length, noticias: found.slice(0, 5).map(postLine) };
  },
});

async function aboutTopic(ctx: QueryCtx, topic: string) {
  const settings = await ctx.db.query("settings").first();
  switch (topic) {
    case "equipa": {
      const members = await ctx.db.query("members").withIndex("by_group").take(60);
      return { mandato: settings?.currentMandate, equipa: members.map((m) => `${plain(m.name, 80)}, ${plain(m.role, 60)} (${plain(m.group, 50)})`), pagina: "/team" };
    }
    case "historia": {
      const milestones = await ctx.db.query("milestones").withIndex("by_order").take(40);
      return { fundada: settings?.foundedYear, introducao: plain(settings?.historyIntro, 1200), marcos: milestones.map((m) => `${m.year}: ${plain(m.title, 100)}. ${plain(m.description, 160)}`), pagina: "/history" };
    }
    case "areas": {
      const areas = await ctx.db.query("actionAreas").withIndex("by_order").take(20);
      return { areas: areas.map((a) => ({ nome: plain(a.title, 100), descricao: plain(a.description, 300), inclui: a.features.slice(0, 8).map((f) => plain(f, 80)) })) };
    }
    case "numeros": {
      const stats = await ctx.db.query("stats").withIndex("by_order").take(20);
      return { numeros: stats.map((s) => `${plain(s.label, 80)}: ${plain(s.value, 50)}`) };
    }
    case "parceiros": {
      const sponsors = await ctx.db.query("sponsors").withIndex("by_active", (q) => q.eq("active", true)).take(50);
      return { parceiros: sponsors.map((s) => plain(s.name, 100)) };
    }
    default:
      return {
        missao: plain(settings?.aboutMission, 1000),
        pilares: settings?.aboutPillars?.map((p) => `${plain(p.title, 80)}: ${plain(p.description, 250)}`),
        sede: plain(settings?.venueDescription, 600),
        pagina: "/about",
      };
  }
}

export const about = internalQuery({
  args: { topic: v.string() },
  handler: async (ctx, { topic }) => compact(await aboutTopic(ctx, topic)),
});

/** The visitor's account, or null. Read from the row and not from the token, which outlives a removed account. */
export const memberId = internalQuery({
  args: {},
  handler: async (ctx): Promise<Id<"users"> | null> => (await getCurrentUser(ctx))?._id ?? null,
});

/** Titles only, under the same rule as documents.list; the files open in the member area. */
export const documentTitles = internalQuery({
  args: {},
  handler: async (ctx) => {
    if (!(await getCurrentUser(ctx))) return { erro: "Só para sócios com sessão iniciada." };
    const docs = await ctx.db.query("documents").take(100);
    return { documentos: docs.map((d) => compact({ titulo: plain(d.title, 150), categoria: d.category, data: d.date })), pagina: "/member" };
  },
});
