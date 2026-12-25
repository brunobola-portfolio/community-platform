import { publicPhase } from '../tournamentView';
import type { PromoFacts } from './facts';

/**
 * The occasions worth a post in the life of an event, and which of them are
 * true right now. Offering only those is what keeps the kit from announcing
 * "últimos lugares" for a half-empty hall or a podium before the final.
 */

export type MomentId = 'announce' | 'registrations' | 'lastPlaces' | 'soon' | 'draw' | 'live' | 'podium';

export interface Moment {
    id: MomentId;
    label: string;
    /** Why it is offered, in one short line. */
    hint: string;
}

/** Few enough places that saying so is honest: three, or a fifth of the capacity. */
export function isAlmostFull(facts: Pick<PromoFacts, 'left' | 'capacity'>): boolean {
    const { left, capacity } = facts;
    if (left === null || !capacity || left <= 0 || left >= capacity) return false;
    return left <= Math.max(3, Math.floor(capacity / 5));
}

/** "Restam 3 equipas" reads as teams left over; a team event sells places for teams. */
export function placesPhrase(facts: Pick<PromoFacts, 'left' | 'team'>): string | undefined {
    if (facts.left === null) return undefined;
    if (facts.team) return `Há lugar para mais ${facts.left} ${facts.left === 1 ? 'equipa' : 'equipas'}`;
    return facts.left === 1 ? 'Resta 1 lugar' : `Restam ${facts.left} lugares`;
}

function soonLabel(facts: PromoFacts): string {
    return facts.daysAway === 0 ? 'É hoje' : 'É já amanhã';
}

/** Still to happen; a tournament with its results in is over, whatever the date says. */
const ahead = (f: PromoFacts) => f.upcoming && f.tournament?.status !== 'finished';

const RULES: { id: MomentId; label: (f: PromoFacts) => string; hint: (f: PromoFacts) => string; when: (f: PromoFacts) => boolean }[] = [
    {
        id: 'podium',
        label: () => 'Pódio',
        hint: () => 'O torneio tem vencedor.',
        when: (f) => Boolean(f.tournament?.podium.length),
    },
    {
        id: 'live',
        label: () => 'Resultados ao vivo',
        hint: (f) => `${f.tournament?.played} de ${f.tournament?.total} jogos com resultado.`,
        // Without the public page there is nowhere to follow the results
        when: (f) => Boolean(f.tournament?.isPublic && !f.tournament.podium.length && publicPhase(f.tournament.status, f.tournament.played) === 'live'),
    },
    {
        id: 'soon',
        label: soonLabel,
        hint: (f) => (f.date?.time ? `Começa às ${f.date.time}.` : 'Último lembrete.'),
        when: (f) => ahead(f) && (f.daysAway === 0 || f.daysAway === 1),
    },
    {
        id: 'draw',
        label: () => 'Sorteio feito',
        hint: () => 'Os jogos já estão marcados.',
        when: (f) => Boolean(f.tournament && f.tournament.total > 0 && publicPhase(f.tournament.status, f.tournament.played) === 'drawn'),
    },
    {
        id: 'lastPlaces',
        label: () => 'Últimos lugares',
        hint: (f) => `${placesPhrase(f)}.`,
        when: (f) => f.registrationOpen && isAlmostFull(f),
    },
    {
        id: 'registrations',
        label: () => 'Inscrições abertas',
        hint: (f) => (f.deadline ? `Até ${f.deadline}.` : 'O site aceita inscrições.'),
        when: (f) => f.registrationOpen,
    },
    {
        id: 'announce',
        label: () => 'Marque na agenda',
        hint: () => 'O anúncio do evento.',
        when: ahead,
    },
];

/** Moments that are true now, the most newsworthy first; empty once a plain event is over. */
export function availableMoments(facts: PromoFacts): Moment[] {
    return RULES.filter((r) => r.when(facts)).map((r) => ({ id: r.id, label: r.label(facts), hint: r.hint(facts) }));
}

export function suggestedMoment(facts: PromoFacts): MomentId | null {
    return availableMoments(facts)[0]?.id ?? null;
}

/** The moments about the games point to the live page; the others to where people register. */
export function pointsToTournament(moment: MomentId, facts: PromoFacts): boolean {
    return Boolean(facts.tournament?.isPublic) && (moment === 'draw' || moment === 'live' || moment === 'podium');
}
