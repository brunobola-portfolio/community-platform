/**
 * Turns database rows into what the model reads: only public fields, plain
 * text, ready-made dates and links. Keys are in Portuguese because the answer
 * is; short because every character is paid for on every question.
 */

import { parseDeadline, parseEventDate } from "../time";
import { eventDateText, isUpcoming, relativeDay } from "./dates";

export interface EventRow {
  title: string;
  slug: string;
  description: string;
  date: string;
  location: string;
  isTournament?: boolean;
  tournamentType?: string;
  entryPrice?: number;
  maxParticipants?: number;
  currentParticipants?: number;
  registrationOpen?: boolean;
  allowGuestRegistration?: boolean;
  teamSize?: number;
  registrationDeadline?: string;
}

export interface EventExtras {
  category?: string;
  club?: string;
  /** The tournament has a public page. */
  publicTournament?: boolean;
  /** The tournament was drawn, so nobody else can sign up. */
  drawn?: boolean;
}

/** HTML and line breaks out, length capped. Angle brackets go too, so content cannot imitate the prompt's own tags. */
export function plain(value: string | undefined, max: number): string {
  const text = (value ?? "")
    .replace(/<\/(p|li|h[1-6]|div|tr)>|<br\s*\/?>/gi, " · ")
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&quot;/g, "\"").replace(/&#0?39;/g, "'").replace(/&lt;|&gt;/g, " ")
    .replace(/[<>]/g, " ")
    .replace(/\s+/g, " ")
    .replace(/( ·)+( |$)/g, " · ")
    .replace(/^ · | · $/g, "")
    .trim();
  return text.length > max ? `${text.slice(0, max).trimEnd()}…` : text;
}

/** Leaves out empty fields, so the model never reads "null" as an answer. */
export function compact<T extends Record<string, unknown>>(row: T): Partial<T> {
  return Object.fromEntries(Object.entries(row).filter(([, v]) => v !== undefined && v !== null && v !== "" && !(Array.isArray(v) && v.length === 0))) as Partial<T>;
}

export const eventPath = (slug: string) => `/events/${slug}`;
export const tournamentPath = (slug: string) => `/events/${slug}/torneio`;

function priceText(event: EventRow): string | undefined {
  if (event.entryPrice === undefined) return undefined;
  if (event.entryPrice === 0) return "gratuito";
  return `${event.entryPrice.toLocaleString("pt-PT")} €${(event.teamSize ?? 1) >= 2 ? " por equipa" : ""}`;
}

/** Mirrors closedReason (lib/registrationRules.ts) and says what to do next. */
export function registrationText(event: EventRow, now: number, drawn = false): string {
  const starts = parseEventDate(event.date);
  if (!Number.isNaN(starts) && !isUpcoming(event.date, now)) return "terminadas: o evento já começou ou já se realizou";
  if (drawn) return "encerradas: o sorteio dos jogos já está feito; contactar a organização";
  if (event.registrationOpen !== true) return "sem inscrições abertas no site";
  const deadline = event.registrationDeadline ? parseDeadline(event.registrationDeadline) : NaN;
  if (!Number.isNaN(deadline) && deadline < now) return "o prazo já terminou; contactar a organização";
  const team = (event.teamSize ?? 1) >= 2;
  const left = event.maxParticipants ? Math.max(0, event.maxParticipants - (event.currentParticipants ?? 0)) : null;
  if (left === 0) return "abertas, mas esgotadas";
  return [
    "abertas",
    event.registrationDeadline ? `até ${eventDateText(event.registrationDeadline)}` : null,
    team ? `por equipas de ${event.teamSize}` : null,
    left !== null ? `restam ${left} ${team ? "equipas" : "lugares"}` : null,
    event.allowGuestRegistration === false ? "só para sócios com conta" : "qualquer pessoa, sem conta",
  ].filter(Boolean).join(", ");
}

const HOW_TO_REGISTER = "Abrir a página do evento, carregar em Inscrever-me e preencher nome e email; a organização confirma depois. Nas equipas, uma pessoa inscreve todos.";

/** One line of the agenda. */
export function eventLine(event: EventRow, extras: EventExtras, now: number) {
  return compact({
    titulo: plain(event.title, 120),
    quando: `${eventDateText(event.date)} (${relativeDay(event.date, now)})`,
    local: plain(event.location, 100),
    tipo: extras.category,
    modalidade: event.isTournament ? `torneio${event.tournamentType ? ` de ${plain(event.tournamentType, 50)}` : ""}` : undefined,
    clube: extras.club,
    inscricoes: isUpcoming(event.date, now) ? registrationText(event, now, extras.drawn) : undefined,
    preco: isUpcoming(event.date, now) ? priceText(event) : undefined,
    pagina: eventPath(event.slug),
    resultados: extras.publicTournament ? tournamentPath(event.slug) : undefined,
  });
}

/** Whether a listed event still takes registrations: open and with places left. */
export const takesRegistrations = (line: ReturnType<typeof eventLine>): boolean => line.inscricoes?.startsWith("abertas, ") === true && !line.inscricoes.includes("esgotadas");

export function eventDetails(event: EventRow, extras: EventExtras, now: number) {
  const registrations = registrationText(event, now, extras.drawn);
  const open = registrations.startsWith("abertas");
  return compact({
    ...eventLine(event, extras, now),
    inscricoes: registrations,
    preco: priceText(event),
    como_inscrever: open ? HOW_TO_REGISTER : undefined,
    descricao: plain(event.description, 1500),
  });
}

/** Everything a person might call an event, for the search. */
export function eventText(event: EventRow, extras: EventExtras): string {
  return [event.title, event.tournamentType, event.isTournament ? "torneio" : "", event.location, extras.category, extras.club, eventDateText(event.date), plain(event.description, 600)].join(" ");
}

export interface ClubRow {
  name: string;
  slug: string;
  modality: string;
  tagline?: string;
  description?: string;
  rules?: string;
  schedule?: string;
  venue?: string;
}

const MAX_RANKED = 10;

export interface SeasonTable {
  season: number;
  seasons: number[];
  rows: Array<{ rank: number; name: string; points: number; titles: number }>;
}

/** The season table as the club's page shows it; the caller passes the public one only (clubs/season.ts). */
export function rankingDetails(table: SeasonTable) {
  return compact({
    ano: table.season,
    lugares: table.rows.slice(0, MAX_RANKED).map((r) => `${r.rank}.º ${plain(r.name, 60)}: ${r.points} pontos, ${r.titles} torneios ganhos`),
    outros_anos: table.seasons.filter((s) => s !== table.season),
  });
}

/** Contacts stay on the club's page: the people named there did not agree to be quoted by a chat. */
export function clubDetails(club: ClubRow, events: ReturnType<typeof eventLine>[], ranking?: SeasonTable | null) {
  return compact({
    nome: plain(club.name, 100),
    modalidade: plain(club.modality, 60),
    horario: plain(club.schedule, 200),
    local: plain(club.venue, 120),
    resumo: plain(club.tagline, 200),
    descricao: plain(club.description, 900),
    regulamento: plain(club.rules, 3500),
    proximos_eventos: events,
    ranking_da_epoca: ranking ? rankingDetails(ranking) : undefined,
    pagina: `/clubes/${club.slug}`,
    contactos: "na página do clube",
  });
}

export interface RaffleRow {
  title: string;
  slug: string;
  description?: string;
  ticketPrice: number;
  drawDate?: string;
  prizes: Array<{ name: string; winningNumber?: number }>;
  status: string;
}

const ticketText = (raffle: RaffleRow) => (raffle.ticketPrice === 0 ? "gratuito" : `${raffle.ticketPrice.toLocaleString("pt-PT")} €`);

/** "1.º Cabaz (já saiu o número 12)", "2.º Presunto (por sortear)". */
function prizeText(prize: RaffleRow["prizes"][number], index: number): string {
  return `${index + 1}.º ${plain(prize.name, 100)} (${prize.winningNumber !== undefined ? `já saiu o número ${prize.winningNumber}` : "por sortear"})`;
}

const LISTED_PRIZES = 5;

/** One line for the facts that go with every question. */
export function raffleLine(raffle: RaffleRow, now: number): string {
  const more = raffle.prizes.length - LISTED_PRIZES;
  const prizes = raffle.prizes.slice(0, LISTED_PRIZES).map(prizeText).join(", ") + (more > 0 ? ` e mais ${more} (ver_sorteios)` : "");
  return [
    `cada número ${ticketText(raffle)}`,
    raffle.drawDate ? `sorteio marcado para ${eventDateText(raffle.drawDate)} (${relativeDay(raffle.drawDate, now)})` : "",
    prizes ? `prémios: ${prizes}` : "",
  ].filter(Boolean).join("; ");
}

/** Winning numbers are announced in public; who bought them never leaves the backoffice. */
export function raffleDetails(raffle: RaffleRow, now: number) {
  return compact({
    titulo: plain(raffle.title, 120),
    estado: raffle.status === "drawn" ? "já sorteado" : "a decorrer",
    preco_bilhete: ticketText(raffle),
    data_sorteio: raffle.drawDate ? `${eventDateText(raffle.drawDate)} (${relativeDay(raffle.drawDate, now)})` : undefined,
    premios: raffle.prizes.slice(0, 15).map(prizeText),
    descricao: plain(raffle.description, 500),
    pagina: `/sorteios/${raffle.slug}`,
  });
}

export function postLine(post: { title: string; slug: string; date: string; excerpt: string }) {
  return compact({ titulo: plain(post.title, 140), data: eventDateText(post.date.slice(0, 10)), resumo: plain(post.excerpt, 260), pagina: `/blog/${post.slug}` });
}
