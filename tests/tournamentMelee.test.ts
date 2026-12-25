import { describe, expect, it } from 'vitest';
import { dealTeams, isAlone, joinedTeam, partedTeam, registrationsIn, withCorrectedMember, type MeleeRow } from '../convex/lib/tournament/melee';
import { copiedRules } from '../convex/lib/tournament/settings';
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
        // Paid and renamed after the draw: that is how they are now
        expect(partedTeam({ ...team, players: ['Ana Sá', 'Rui'], paid: true }).map((m) => [m.player, m.paid])).toEqual([['Ana Sá', true], ['Rui', true]]);
    });

    it('a corrected registration changes that person and nobody else', () => {
        const team = joinedTeam([person('Ana', { registrationId: 'r1', phone: '1' }), person('Rui', { registrationId: 'r2', phone: '2' })]);
        expect(withCorrectedMember(team, 'r2', { name: 'Rui Paz', phone: '3' })).toMatchObject({ players: ['Ana', 'Rui Paz'], phone: '1 / 3' });
        expect(withCorrectedMember(team, 'other', { name: 'X' })).toBeNull();
        // Rui was replaced by hand: his registration no longer names a player of the team
        expect(withCorrectedMember({ ...team, players: ['Ana', 'Eva', 'Gil'] }, 'r2', { name: 'Rui Paz' })?.players).toEqual(['Ana', 'Eva', 'Gil']);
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
