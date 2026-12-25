import { describe, expect, it } from 'vitest';
import { AREAS, STAFF_PROFILES, accessLabel, accessProblem, areasFor, canUse, inClubScope, isBackofficeUser } from '../convex/lib/permissions';

describe('permissions', () => {
    it('gives administrators every area', () => {
        expect(areasFor({ role: 'admin' })).toEqual(AREAS);
    });

    it('opens nothing to members, visitors and values nobody recognises', () => {
        for (const subject of [null, undefined, {}, { role: 'user' }, { role: 'user', profile: 'direcao' }, { role: 'staff' }, { role: 'staff', profile: 'chefe' }, { role: 'root' }]) {
            expect(areasFor(subject)).toEqual([]);
            expect(isBackofficeUser(subject)).toBe(false);
        }
    });

    it('keeps keys, sign-in and identity for administrators only', () => {
        for (const profile of STAFF_PROFILES) {
            for (const area of ['access', 'email', 'ai', 'settings'] as const) {
                expect(canUse({ role: 'staff', profile }, area)).toBe(false);
            }
        }
    });

    it('gives each profile its own work and nothing next to it', () => {
        expect(canUse({ role: 'staff', profile: 'eventos' }, 'events')).toBe(true);
        expect(canUse({ role: 'staff', profile: 'eventos' }, 'news')).toBe(false);
        expect(canUse({ role: 'staff', profile: 'comunicacao' }, 'news')).toBe(true);
        expect(canUse({ role: 'staff', profile: 'comunicacao' }, 'members')).toBe(false);
        expect(canUse({ role: 'staff', profile: 'tesouraria' }, 'members')).toBe(true);
        expect(canUse({ role: 'staff', profile: 'tesouraria' }, 'events')).toBe(false);
    });

    it('limits someone to their clubs, and never to records without one', () => {
        expect(inClubScope(undefined, undefined)).toBe(true);
        expect(inClubScope(['a'], 'a')).toBe(true);
        expect(inClubScope(['a'], 'b')).toBe(false);
        expect(inClubScope(['a'], undefined)).toBe(false);
        expect(inClubScope([], 'a')).toBe(false);
    });

    it('names each kind of account', () => {
        expect(accessLabel({ role: 'admin' })).toBe('Administrador');
        expect(accessLabel({ role: 'staff', profile: 'eventos' })).toBe('Eventos e torneios');
        expect(accessLabel({ role: 'user' })).toBe('Sócio');
    });
});

describe('accessProblem', () => {
    const everyNeed = ['any', 'admin', ...AREAS] as const;

    it('lets a temporary password do nothing in the backoffice, whatever the role', () => {
        const accounts = [{ role: 'admin' }, ...STAFF_PROFILES.map(profile => ({ role: 'staff', profile }))];
        for (const account of accounts) {
            for (const need of everyNeed) {
                expect(accessProblem({ ...account, mustChangePassword: true }, need), `${JSON.stringify(account)} ${need}`).not.toBeNull();
            }
        }
        expect(accessProblem({ role: 'admin', mustChangePassword: true }, 'admin')).toContain('palavra-passe');
    });

    it('opens to an administrator everything, and to a profile only its areas', () => {
        for (const need of everyNeed) expect(accessProblem({ role: 'admin' }, need)).toBeNull();
        const events = { role: 'staff', profile: 'eventos' };
        expect(accessProblem(events, 'events')).toBeNull();
        expect(accessProblem(events, 'any')).toBeNull();
        expect(accessProblem(events, 'news')).not.toBeNull();
        expect(accessProblem(events, 'admin')).not.toBeNull();
    });

    it('refuses members, unknown profiles and nobody at all', () => {
        for (const account of [null, undefined, { role: 'user' }, { role: 'staff', profile: 'outro' }, {}]) {
            for (const need of everyNeed) expect(accessProblem(account, need)).not.toBeNull();
        }
    });
});
