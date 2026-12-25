import { DEFAULT_TIMEZONE, parseDeadline, parseEventDate } from '../../convex/lib/time';
import { isAutoName, publicTeamName } from '../../convex/lib/tournament/teamNames';
import { isTeamEvent, placesLeft } from '../registrationState';
import { entryNoun, podium, progress, type ViewMatch, type ViewTeam, type ViewTournament } from '../tournamentView';
import type { Event } from '../../types';

/**
 * Everything the promo kit may say about an event, worked out once from the
 * event itself: texts and images only repeat these facts, so neither can
 * announce something the record does not hold. Dates are read at the venue's
 * clock, whatever the zone of the computer that opened the backoffice.
 */

export type PromoEvent = Pick<Event,
    'title' | 'slug' | 'date' | 'location' | 'status' | 'isTournament' | 'tournamentType' | 'entryPrice' | 'teamSize'
    | 'maxParticipants' | 'currentParticipants' | 'registrationOpen' | 'registrationDeadline' | 'allowGuestRegistration'>;

export interface PodiumEntry { place: 1 | 2 | 3; name: string; players: string[] }

export interface PromoTournament {
    status: ViewTournament['status'];
    /** The live page is open to everyone. */
    isPublic: boolean;
    entries: number;
    noun: { one: string; many: string };
    played: number;
    total: number;
    podium: PodiumEntry[];
}

export interface PromoDate {
    day: string;
    month: string;
    weekday: string;
    /** "21:00"; missing for an all-day event. */
    time?: string;
    /** Only when the event is not this year. */
    year?: string;
}

export interface PromoFacts {
    title: string;
    date?: PromoDate;
    /** Calendar days to the event at the venue; negative once past. */
    daysAway?: number;
    /** Not started yet, or an all-day event still in its day. */
    upcoming: boolean;
    where: string;
    /** "10 € por equipa", "Gratuita"; missing when nothing is charged and nobody registers. */
    price?: string;
    free: boolean;
    registrationOpen: boolean;
    membersOnly: boolean;
    deadline?: string;
    team: boolean;
    left: number | null;
    capacity: number | null;
    tournament?: PromoTournament;
}

const DAY_MS = 86_400_000;

function zoned(at: number, options: Intl.DateTimeFormatOptions): string {
    return new Intl.DateTimeFormat('pt-PT', { ...options, timeZone: DEFAULT_TIMEZONE }).format(at);
}

function parts(at: number): Record<string, string> {
    const list = new Intl.DateTimeFormat('en-GB', { timeZone: DEFAULT_TIMEZONE, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' }).formatToParts(at);
    return Object.fromEntries(list.map((p) => [p.type, p.value]));
}

/** Days since the epoch of the venue's calendar day, so 23:59 and 00:01 are a day apart. */
function dayNumber(at: number): number {
    const p = parts(at);
    return Date.UTC(Number(p.year), Number(p.month) - 1, Number(p.day)) / DAY_MS;
}

function clock(at: number): string | undefined {
    const p = parts(at);
    const time = `${p.hour}:${p.minute}`;
    // Midnight is how an event with no time is stored
    return time === '00:00' ? undefined : time;
}

export function promoDate(iso: string, now: Date = new Date()): PromoDate | undefined {
    const at = parseEventDate(iso);
    if (Number.isNaN(at)) return undefined;
    const year = parts(at).year;
    return {
        day: String(Number(parts(at).day)),
        month: zoned(at, { month: 'long' }),
        weekday: zoned(at, { weekday: 'long' }),
        time: clock(at),
        year: year === parts(now.getTime()).year ? undefined : year,
    };
}

/** "sábado, 18 de julho" or "sábado, 18 de julho de 2027". */
export function longDate(date: PromoDate): string {
    return `${date.weekday}, ${date.day} de ${date.month}${date.year ? ` de ${date.year}` : ''}`;
}

/** "sábado, 18 de julho, às 21:00". */
export function longWhen(date: PromoDate): string {
    if (!date.time) return longDate(date);
    return `${longDate(date)}, ${date.time.startsWith('01') ? 'à' : 'às'} ${date.time}`;
}

/** "10 de julho", with the hour only when it is not simply the end of that day. */
export function deadlineText(deadline: string | undefined): string | undefined {
    if (!deadline) return undefined;
    const at = parseDeadline(deadline);
    if (Number.isNaN(at)) return undefined;
    const time = clock(at);
    const day = zoned(at, { day: 'numeric', month: 'long' });
    return time && time !== '23:59' ? `${day}, às ${time}` : day;
}

/** "10 €", "7,50 €". */
export function euros(value: number): string {
    const digits = Number.isInteger(value) ? 0 : 2;
    return `${value.toLocaleString('pt-PT', { minimumFractionDigits: digits, maximumFractionDigits: 2 })} €`;
}

function hasStarted(iso: string, now: Date): boolean {
    const at = parseEventDate(iso);
    if (Number.isNaN(at)) return true;
    return clock(at) === undefined ? dayNumber(at) < dayNumber(now.getTime()) : at < now.getTime();
}

/** Same rule as the site (isDrawDone, registrationRules.ts): after the draw a new team would have nobody to play. */
function isOpen(event: PromoEvent, tournament: PromoTournament | undefined, now: Date): boolean {
    if (tournament && tournament.status !== 'setup') return false;
    if (event.registrationOpen !== true || hasStarted(event.date, now) || placesLeft(event) === 0) return false;
    const until = event.registrationDeadline ? parseDeadline(event.registrationDeadline) : Number.NaN;
    return Number.isNaN(until) || until >= now.getTime();
}

function priceText(event: PromoEvent, open: boolean): string | undefined {
    if (event.entryPrice && event.entryPrice > 0) {
        if (isTeamEvent(event)) return `${euros(event.entryPrice)} por equipa`;
        return event.registrationOpen ? `${euros(event.entryPrice)} por pessoa` : euros(event.entryPrice);
    }
    return open ? 'Gratuita' : undefined;
}

export function promoFacts(event: PromoEvent, tournament?: PromoTournament, now: Date = new Date()): PromoFacts {
    const at = parseEventDate(event.date);
    const open = isOpen(event, tournament, now);
    const price = priceText(event, open);
    return {
        title: event.title.trim(),
        date: promoDate(event.date, now),
        daysAway: Number.isNaN(at) ? undefined : dayNumber(at) - dayNumber(now.getTime()),
        upcoming: !hasStarted(event.date, now),
        where: (event.location ?? '').trim(),
        price,
        free: price === 'Gratuita',
        registrationOpen: open,
        membersOnly: event.allowGuestRegistration === false,
        deadline: open ? deadlineText(event.registrationDeadline) : undefined,
        team: isTeamEvent(event),
        left: placesLeft(event),
        capacity: event.maxParticipants || null,
        tournament,
    };
}

type StoredTournament = ViewTournament & { publicResults: boolean; showPlayers: boolean; teamSize: number };

function podiumEntry(team: ViewTeam, place: PodiumEntry['place'], showPlayers: boolean): PodiumEntry {
    if (!showPlayers) return { place, name: publicTeamName(team, false), players: [] };
    if (isAutoName(team.name, team.players, team.code) && team.players.length) return { place, name: joinNames(team.players), players: [] };
    return { place, name: team.name, players: team.players };
}

/** "Ana Reis, Rui Sá e Eva Luz". */
function joinNames(names: string[]): string {
    return names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} e ${names[names.length - 1]}`;
}

/** The tournament as the public may see it: players' names only when the board shows them. */
export function promoTournament(tournament: StoredTournament, teams: ViewTeam[], matches: ViewMatch[]): PromoTournament {
    const { played, total } = progress(matches);
    const entries = podium(tournament, teams, matches)
        // Without a 3rd place match both semi-finalists are 3rd; more names than that would not be read
        .slice(0, 4)
        .map(({ team, place }) => podiumEntry(team, place as PodiumEntry['place'], tournament.showPlayers));
    return {
        status: tournament.status,
        isPublic: tournament.publicResults,
        entries: teams.filter((t) => !t.withdrawn).length,
        noun: entryNoun(tournament.teamSize),
        played,
        total,
        podium: entries,
    };
}
