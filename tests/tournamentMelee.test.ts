import { describe, expect, it } from 'vitest';
import { dealTeams, editedTeam, isAlone, joinedTeam, partedTeam, registrationsIn, withCorrectedMember, type MeleeRow } from '../convex/lib/tournament/melee';
import { copiedRules } from '../convex/lib/tournament/settings';
import { partlyPaid, teamMoney, type ViewTeam } from '../utils/tournamentView';
import { rulesOf, seeded } from './support/tournamentSim';

/** Partners drawn on the day, and the rules of the last tournament used again. */

const person = (name: string, extra: Partial<MeleeRow> = {}): MeleeRow => ({ players: [name], paid: false, ...extra });

describe('à mêlée', () => {
    it('pairs only who is alone, in games played by teams', () => {
        expect(isAlone(person('Ana'), 2)).toBe(true);
        expect(isAlone(person('Ana'), 1)).toBe(false);
        expect(isAlone({ players: ['Ana', 'Rui'] }, 3)).toBe(false);
        expect(isAlone(person('Ana', { withdrawn: true }), 2)).toBe(false);
        // Left alone in a drawn team after a partner was taken out: it is not a new entry
        expect(isAlone(person('Ana', { melee: [{ player: 'Ana', paid: false }] }), 2)).toBe(false);
    });

    it('everyone plays exactly once and at most one team is short', () => {
        for (const size of [2, 3]) {
            for (let n = 2; n <= 25; n++) {
                const people = Array.from({ length: n }, (_, i) => `p${i}`);
                const teams = dealTeams(people, size, seeded(n));
                expect(teams.flat().sort()).toEqual([...people].sort());
                expect(teams.filter((t) => t.length < size).length).toBe(n % size ? 1 : 0);
                expect(Math.max(...teams.map((t) => t.length))).toBeLessThanOrEqual(size);
            }
        }
    });

    it('is paid when all have paid, and of a club when they share it', () => {
        expect(joinedTeam([person('Ana', { paid: true }), person('Rui')]).paid).toBe(false);
        expect(joinedTeam([person('Ana', { paid: true, club: 'A' }), person('Rui', { paid: true, club: 'A' })])).toMatchObject({ paid: true, club: 'A' });
        expect(joinedTeam([person('Ana', { club: 'A' }), person('Rui')]).club).toBeUndefined();
    });

    it('keeps whole phone numbers only', () => {
        const team = joinedTeam([person('Ana', { phone: '+351 912 000 001' }), person('Rui', { phone: '+351 912 000 002' }), person('Zé', { phone: '+351 912 000 003' })]);
        expect(team.phone).toBe('+351 912 000 001 / +351 912 000 002');
    });

    it('can be taken back with what each one brought', () => {
        const people = [person('Ana', { registrationId: 'r1', phone: '1', paid: true }), person('Rui', { registrationId: 'r2', phone: '2' })];
        const team = joinedTeam(people);
        expect(registrationsIn(team).sort()).toEqual(['r1', 'r2']);
        expect(partedTeam(team)).toEqual([
            { player: 'Ana', registrationId: 'r1', phone: '1', club: undefined, paid: true },
            { player: 'Rui', registrationId: 'r2', phone: '2', club: undefined, paid: false },
        ]);
        // Paid after the draw: that is how they are now
        expect(partedTeam({ ...team, paid: true }).map((m) => [m.player, m.paid])).toEqual([['Ana', true], ['Rui', true]]);
    });

    it('follows what is changed by hand, so nobody is lost and nobody comes back', () => {
        const people = [person('Ana', { registrationId: 'r1', phone: '1', paid: true, createdAt: 10 }), person('Rui', { registrationId: 'r2', phone: '2', createdAt: 20 })];
        const team = joinedTeam(people);
        const edit = (players: string[], more = {}) => editedTeam(team, { players, phone: team.phone, paid: team.paid, ...more });
        const names = (e: ReturnType<typeof edit>) => e.melee.map((m) => [m.player, m.registrationId, m.paid]);
        expect(names(edit(['Ana Sá', 'Rui']))).toEqual([['Ana Sá', 'r1', true], ['Rui', 'r2', false]]);
        expect(names(edit(['Ana', 'Rui', 'Zé']))).toEqual([['Ana', 'r1', true], ['Rui', 'r2', false], ['Zé', undefined, false]]);
        // Eva takes the place of Rui, not his registration, his phone or his payment
        expect(names(edit(['Ana', 'Eva']))).toEqual([['Ana', 'r1', true], ['Eva', undefined, false]]);
        expect(edit(['Ana', 'Eva']).phone).toBe('1');
        expect(registrationsIn({ ...team, ...edit(['Rui']), players: ['Rui'] })).toEqual(['r2']);
        expect(names(edit(['Rui', 'Ana']))).toEqual([['Rui', 'r2', false], ['Ana', 'r1', true]]);
        // A phone written by hand stays; ticking or unticking the team counts for everyone in it
        expect(edit(['Ana', 'Eva'], { phone: '9' })).not.toHaveProperty('phone');
        expect(names(edit(['Ana', 'Rui'], { paid: true })).map((n) => n[2])).toEqual([true, true]);
        const paid = { ...team, paid: true, melee: team.melee.map((m) => ({ ...m, paid: true })) };
        expect(partedTeam({ ...paid, ...editedTeam(paid, { players: paid.players, paid: false }), paid: false }).some((m) => m.paid)).toBe(false);
        expect(partedTeam(team).map((m) => m.since)).toEqual([10, 20]);
    });

    it('the box counts each person who paid, before and after the draw of partners', () => {
        const rules = { feePerPlayer: 5, teamSize: 2 };
        const ana = person('Ana', { paid: true }), rui = person('Rui');
        expect(teamMoney(ana as ViewTeam, rules, true)).toEqual({ owed: 5, paid: 5 });
        const team = joinedTeam([ana, rui]) as unknown as ViewTeam;
        expect(teamMoney(team, rules, true)).toEqual({ owed: 10, paid: 5 });
        expect(partlyPaid(team)).toEqual(['Rui']);
        // An event for teams: a name still missing does not lower the price
        expect(teamMoney(ana as ViewTeam, rules, false)).toEqual({ owed: 10, paid: 10 });
    });

    it('a corrected registration changes that person and nobody else', () => {
        const team = joinedTeam([person('Ana', { registrationId: 'r1', phone: '1' }), person('Rui', { registrationId: 'r2', phone: '2' })]);
        expect(withCorrectedMember(team, 'r2', { name: 'Rui Paz', phone: '3' })).toMatchObject({ players: ['Ana', 'Rui Paz'], phone: '1 / 3' });
        expect(withCorrectedMember(team, 'other', { name: 'X' })).toBeNull();
        // Rui was replaced by hand: his registration no longer names a player of the team
        const players = ['Ana', 'Eva', 'Gil'];
        expect(withCorrectedMember({ ...team, players, ...editedTeam(team, { players }) }, 'r2', { name: 'Rui Paz' })).toBeNull();
    });
});

describe('the same rules again', () => {
    it('copies how it is played, never the price nor the notes', () => {
        const source = { ...rulesOf('petanca-grupos', { complementary: true, tables: 8 }), preset: 'petanca-grupos', teamSize: 3, scoreLabel: 'Pontos', thirdPlace: true, publicResults: false, showPlayers: true, feePerPlayer: 5, notes: 'Almoço às 13h' };
        const copy = copiedRules(source);
        expect(copy).toMatchObject({ preset: 'petanca-grupos', teamSize: 3, consolation: true, complementary: true, tables: 8, publicResults: false });
        expect(copy).not.toHaveProperty('feePerPlayer');
        expect(copy).not.toHaveProperty('notes');
    });
});
