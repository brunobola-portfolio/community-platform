import { looksLikeSamePerson } from '../clubs/similarNames';
import { shuffle } from './schedule';
import { playerKey } from './teamNames';

/**
 * "À mêlée": people sign up alone and the partners are drawn on the day. The
 * drawn team remembers what each person brought (registration, phone,
 * payment, place in the line), so the draw can be taken back with nothing lost
 * and a corrected registration changes one name, not the whole team. When the
 * team is edited by hand that memory follows (`editedMembers`): it always lists
 * exactly the people who play.
 */

export interface MeleeMember {
    player: string;
    registrationId?: string;
    phone?: string;
    club?: string;
    paid: boolean;
    /** When they were written down: the letters follow it again if the draw is taken back. */
    since?: number;
}

export interface MeleeRow {
    players: string[];
    registrationId?: string;
    phone?: string;
    club?: string;
    paid?: boolean;
    withdrawn?: boolean;
    createdAt?: number;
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
    const melee = people.map((p): MeleeMember => ({ player: p.players[0], registrationId: p.registrationId, phone: p.phone, club: p.club, paid: Boolean(p.paid), since: p.createdAt }));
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

/** The people of a drawn team, each on their own again, with the payments as they are now. */
export const partedTeam = (team: MeleeRow): MeleeMember[] => (team.melee ?? []).map((m) => ({ ...m, paid: m.paid || Boolean(team.paid) }));

/**
 * The names of a drawn team were changed by hand. A name that is still there,
 * or spelled better, keeps what that person brought; somebody new brings
 * nothing, and whoever left takes their registration, phone and payment along.
 */
export function editedMembers(members: MeleeMember[], players: string[]): MeleeMember[] {
    const left = [...members];
    const take = (match: (m: MeleeMember) => boolean) => {
        const at = left.findIndex(match);
        return at < 0 ? undefined : left.splice(at, 1)[0];
    };
    const same = players.map((player) => take((m) => playerKey(m.player) === playerKey(player)));
    return players.map((player, i) => ({ ...(same[i] ?? take((m) => looksLikeSamePerson(m.player, player)) ?? { paid: false }), player }));
}

/** What an edit of a drawn team changes besides the fields themselves. A phone nobody touched follows the people. */
export function editedTeam(team: MeleeRow, edit: { players: string[]; phone?: string; paid?: boolean }) {
    const paidChanged = edit.paid !== undefined && edit.paid !== Boolean(team.paid);
    const melee = editedMembers(team.melee ?? [], edit.players).map((m) => (paidChanged ? { ...m, paid: Boolean(edit.paid) } : m));
    const keepsPhone = edit.phone === undefined || edit.phone.trim() === (team.phone ?? '');
    const regrouped = melee.map((m) => m.phone).join() !== (team.melee ?? []).map((m) => m.phone).join();
    return {
        melee,
        registrationId: melee.find((m) => m.registrationId)?.registrationId,
        ...(keepsPhone && regrouped ? { phone: phonesOf(melee) } : {}),
    };
}

/** Every registration that is already playing in this team. */
export const registrationsIn = (team: MeleeRow): string[] => [...new Set([team.registrationId, ...(team.melee ?? []).map((m) => m.registrationId)].filter((id): id is string => Boolean(id)))];

/** A registration was corrected: only that person changes, the partners stay. */
export function withCorrectedMember(team: MeleeRow, registrationId: string, person: { name: string; phone?: string }) {
    const members = team.melee ?? [];
    const at = members.findIndex((m) => m.registrationId === registrationId);
    if (at < 0) return null;
    const melee = members.map((m, i) => (i === at ? { ...m, player: person.name, phone: person.phone } : m));
    return { players: melee.map((m) => m.player), phone: phonesOf(melee), melee };
}
