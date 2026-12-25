import { describe, expect, it } from 'vitest';
import { HELP_TUTORIALS } from '../content/help';
import { AREAS, PROFILES } from '../convex/lib/permissions';
import { guidesForAreas, guideTab, starterGuides } from '../pages/admin/help/profileGuides';

const ids = (list: { id: string }[]) => list.map(t => t.id);
const listed = (areas: readonly string[]) => ids(guidesForAreas(HELP_TUTORIALS, areas));

describe('guides by profile', () => {
    it('starts each profile with three guides of its own work', () => {
        expect(ids(starterGuides(HELP_TUTORIALS, AREAS))).toEqual(['percorrer-painel', 'criar-evento', 'gerir-inscricoes']);
        expect(ids(starterGuides(HELP_TUTORIALS, PROFILES.eventos.areas))).toEqual(['percorrer-painel', 'criar-evento', 'gerir-inscricoes']);
        expect(ids(starterGuides(HELP_TUTORIALS, PROFILES.comunicacao.areas))).toEqual(['percorrer-painel', 'publicar-noticia', 'galeria-album']);
        expect(ids(starterGuides(HELP_TUTORIALS, PROFILES.tesouraria.areas))).toEqual(['percorrer-painel', 'socios-quotas', 'sorteio-organizar']);
    });

    it('leaves out guides for tabs the profile cannot open', () => {
        const events = listed(PROFILES.eventos.areas);
        expect(events).toEqual(expect.arrayContaining(['criar-evento', 'torneio-sorteio', 'mudar-palavra-passe', 'resolver-problemas']));
        for (const id of ['dar-acesso', 'perfis-acesso', 'publicar-noticia', 'email-configurar', 'mudar-marca', 'socios-quotas']) expect(events).not.toContain(id);
    });

    it('keeps the AI guides for whoever writes news, and hides nothing from administrators', () => {
        expect(listed(PROFILES.comunicacao.areas)).toContain('criar-com-ia');
        expect(listed(AREAS)).toHaveLength(HELP_TUTORIALS.length);
    });

    it('sends a guide shared by two tabs to the one the person can open', () => {
        const ai = HELP_TUTORIALS.find(t => t.id === 'criar-com-ia')!;
        expect(guideTab(ai, PROFILES.eventos.areas)).toBe('events');
        expect(guideTab(ai, PROFILES.comunicacao.areas)).toBe('news');
        expect(guideTab(HELP_TUTORIALS.find(t => t.id === 'dar-acesso')!, PROFILES.eventos.areas)).toBeUndefined();
    });
});
