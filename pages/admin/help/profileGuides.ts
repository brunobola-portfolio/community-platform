import { canOpenTab } from '../constants';
import type { HelpTutorial } from '../../../content/help';
import type { Tab } from '../types';

/** "Comece por aqui", in reading order: the everyday task of each area. The first three the person can do are shown. */
const STARTERS = [
    'percorrer-painel', 'criar-evento', 'gerir-inscricoes', 'publicar-noticia', 'galeria-album',
    'socios-quotas', 'sorteio-organizar', 'sorteio-vender-sortear', 'parceiros-niveis',
];
const STARTER_COUNT = 3;

/** The tab a guide sends the person to, when their profile opens it. */
export function guideTab(guide: HelpTutorial, areas: readonly string[]): Tab | undefined {
    if (guide.tab) return canOpenTab(guide.tab, areas) ? guide.tab : undefined;
    return guide.relatedTabs?.find(tab => tab !== 'dashboard' && canOpenTab(tab, areas));
}

/** Guides a person can follow with their profile. A guide tied to no tab (their own password) is for everyone. */
export const guidesForAreas = (guides: HelpTutorial[], areas: readonly string[]): HelpTutorial[] =>
    guides.filter(guide => {
        const tabs = guide.tab ? [guide.tab] : guide.relatedTabs ?? [];
        return tabs.length === 0 || tabs.some(tab => canOpenTab(tab, areas));
    });

export function starterGuides(guides: HelpTutorial[], areas: readonly string[]): HelpTutorial[] {
    const mine = guidesForAreas(guides, areas);
    return STARTERS.flatMap(id => mine.find(guide => guide.id === id) ?? []).slice(0, STARTER_COUNT);
}
