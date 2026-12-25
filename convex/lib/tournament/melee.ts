import { shuffle } from './schedule';

/**
 * "À mêlée": people sign up alone and the partners are drawn on the day. The
 * drawn team remembers what each person brought (registration, phone,
 * payment), so the draw can be taken back with nothing lost and a corrected
 * registration changes one name, not the whole team.
 */

export interface MeleeMember {
    player: string;
    registrationId?: string;
    phone?: string;
    club?: string;
    paid: boolean;
}

export interface MeleeRow {
    players: string[];
    registrationId?: string;
    phone?: string;
    club?: string;
    paid?: boolean;
    withdrawn?: boolean;
    melee?: MeleeMember[];
}

const MAX_PHONE = 40;

/** Someone still without a partner: one name in a game played by teams. */
export const isAlone = (team: MeleeRow, teamSize: number) => teamSize >= 2 && team.players.length === 1 && !team.withdrawn && !team.melee;

/** Shuffles and deals into teams; whoever is left over makes a team that is short, never an extra player. */
export function dealTeams<T>(people: T[], teamSize: number, random: () => number): T[][] {
    const mixed = shuffle(people, random);
    return Array.from({ length: Math.ceil(mixed.length / teamSize) }, (_, i) => mixed.slice(i * teamSize, (i + 1) * teamSize));
}

const phonesOf = (members: MeleeMember[]): string | undefined => {
    const all = [...new Set(members.map((m) => m.phone).filter((p): p is string => Boolean(p)))];
    // As many whole numbers as fit: half a phone number is worse than none
    let text = '';
    for (const phone of all) {
        const next = text ? `${text} / ${phone}` : phone;
        if (next.length <= MAX_PHONE) text = next;
    }
    return text || undefined;
};

/** One team out of these people. It is paid only when everyone has paid; a club only when they share it. */
export function joinedTeam(people: MeleeRow[]) {
    const melee = people.map((p): MeleeMember => ({ player: p.players[0], registrationId: p.registrationId, phone: p.phone, club: p.club, paid: Boolean(p.paid) }));
    const clubs = new Set(melee.map((m) => m.club ?? ''));
    return {
        players: melee.map((m) => m.player),
        registrationId: melee.find((m) => m.registrationId)?.registrationId,
        phone: phonesOf(melee),
        club: clubs.size === 1 ? melee[0].club : undefined,
        paid: melee.every((m) => m.paid),
        melee,
    };
}

/** The people of a drawn team, each on their own again, with the names and payments as they are now. */
export function partedTeam(team: MeleeRow): MeleeMember[] {
    const members = team.melee ?? [];
    const renamed = team.players.length === members.length;
    return members.map((m, i) => ({ ...m, player: renamed ? team.players[i] : m.player, paid: m.paid || Boolean(team.paid) }));
}

/** Every registration that is already playing in this team. */
export const registrationsIn = (team: MeleeRow): string[] => [...new Set([team.registrationId, ...(team.melee ?? []).map((m) => m.registrationId)].filter((id): id is string => Boolean(id)))];

/** A registration was corrected: only that person changes, the partners stay. */
export function withCorrectedMember(team: MeleeRow, registrationId: string, person: { name: string; phone?: string }) {
    const members = team.melee ?? [];
    const at = members.findIndex((m) => m.registrationId === registrationId);
    if (at < 0) return null;
    const melee = members.map((m, i) => (i === at ? { ...m, player: person.name, phone: person.phone } : m));
    const position = team.players.length === members.length ? at : team.players.indexOf(members[at].player);
    // Taken out of the team by hand: the registration no longer says who plays
    const players = team.players.map((p, i) => (i === position ? person.name : p));
    return { players, phone: phonesOf(melee), melee };
}
