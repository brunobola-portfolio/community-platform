import { describe, expect, it } from 'vitest';
import { PROFILES, STAFF_PROFILES, areasFor } from '../convex/lib/permissions';
import { TAB_AREAS, TAB_NAMES, canOpenTab, visibleTabNames } from '../pages/admin/constants';
import type { Tab } from '../pages/admin/types';
import { entryState, lastSeenText, welcomeMessage, welcomeText } from '../utils/accessView';

const ALL_TABS = Object.keys(TAB_NAMES) as Tab[];
const tabsOf = (profile: string) => ALL_TABS.filter(tab => canOpenTab(tab, areasFor({ role: 'staff', profile })));

describe('backoffice tabs', () => {
    it('only Início and Ajuda are open without an area, so a new tab cannot be left unguarded', () => {
        expect(ALL_TABS.filter(tab => TAB_AREAS[tab] === undefined).sort()).toEqual(['dashboard', 'help']);
        expect(ALL_TABS.filter(tab => canOpenTab(tab, []))).toEqual(['dashboard', 'help']);
    });

    it('administrators open every tab', () => {
        expect(ALL_TABS.every(tab => canOpenTab(tab, areasFor({ role: 'admin' })))).toBe(true);
    });

    it('Acessos, Email, assistente and Definições stay with administrators', () => {
        for (const profile of STAFF_PROFILES) {
            for (const tab of ['access', 'email', 'ai', 'settings'] as const) expect(tabsOf(profile)).not.toContain(tab);
        }
    });

    it('each profile opens its own tabs', () => {
        expect(tabsOf('eventos').sort()).toEqual(['clubs', 'dashboard', 'events', 'help', 'raffles', 'registrations', 'tournaments']);
        expect(tabsOf('tesouraria').sort()).toEqual(['dashboard', 'help', 'member-quotas', 'raffles', 'sponsors', 'tiers']);
        expect(tabsOf('comunicacao')).toContain('news');
        expect(tabsOf('comunicacao')).not.toContain('member-quotas');
    });

    it('lists what a person will see by the names in the menu', () => {
        expect(visibleTabNames(PROFILES.eventos.areas)).toEqual(['Eventos', 'Inscrições', 'Clubes', 'Torneios', 'Sorteios']);
        expect(visibleTabNames([])).toEqual([]);
    });
});

describe('last access in words', () => {
    const now = new Date(2026, 5, 15, 9, 0).getTime();
    const at = (...args: [number, number, number, number?]) => new Date(args[0], args[1], args[2], args[3] ?? 12).getTime();

    it('counts calendar days, not blocks of 24 hours', () => {
        expect(lastSeenText(at(2026, 5, 15, 8), now)).toBe('Hoje');
        expect(lastSeenText(at(2026, 5, 14, 23), now)).toBe('Ontem');
        expect(lastSeenText(at(2026, 5, 12), now)).toBe('Há 3 dias');
        expect(lastSeenText(at(2026, 4, 20), now)).toBe('Há 3 semanas');
        expect(lastSeenText(at(2026, 1, 1), now)).toBe('Há 4 meses');
        expect(lastSeenText(at(2024, 1, 1), now)).toBe('Há mais de um ano');
    });

    it('a clock slightly ahead still reads as today', () => {
        expect(lastSeenText(now + 60_000, now)).toBe('Hoje');
    });

    it('tells who never entered from who still has the temporary password', () => {
        expect(entryState({ lastSeenAt: null, mustChangePassword: true }, now)).toEqual({ text: 'Ainda não entrou', pending: true });
        expect(entryState({ lastSeenAt: now, mustChangePassword: true }, now)).toEqual({ text: 'Palavra-passe temporária', pending: true });
        expect(entryState({ lastSeenAt: now, mustChangePassword: false }, now)).toEqual({ text: 'Hoje', pending: false });
    });

    it('claims nothing about accounts older than the record', () => {
        expect(entryState({ lastSeenAt: null, mustChangePassword: false }, now)).toEqual({ text: 'Sem registo', pending: false });
    });
});

describe('invitation', () => {
    const data = { name: 'Rita Exemplo', email: 'rita@exemplo.pt', siteName: 'ACR Vila Nova', link: 'https://vilanova.example/admin' };

    it('the text sent with the link never carries the password', () => {
        const text = welcomeText(data);
        expect(text).toContain('Olá Rita!');
        expect(text).toContain('rita@exemplo.pt');
        expect(text).not.toMatch(/palavra-passe temporária:/i);
    });

    it('a new password is not announced as a new access', () => {
        for (const text of [welcomeText({ ...data, reset: true }), welcomeMessage({ ...data, password: 'x', reset: true })]) {
            expect(text).toContain('nova palavra-passe');
            expect(text).not.toContain('Já tem acesso');
        }
        expect(welcomeText(data)).toContain('Já tem acesso');
    });

    it('the single message has everything needed to enter', () => {
        const text = welcomeMessage({ ...data, name: '', password: 'Kx7m-Pq3r-Zt9w' });
        expect(text).toContain('Olá!');
        for (const part of [data.link, data.email, 'Kx7m-Pq3r-Zt9w']) expect(text).toContain(part);
    });
});
