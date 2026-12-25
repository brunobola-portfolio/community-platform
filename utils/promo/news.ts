import { plainTextToHtml } from '../text';
import { leadText } from './copy';
import { longWhen, type PromoFacts } from './facts';
import type { MomentId } from './moments';

export interface NewsDraft { title: string; excerpt: string; content: string }

function headline(moment: MomentId, f: PromoFacts): string {
    switch (moment) {
        case 'announce': return f.title;
        case 'registrations': return `${f.title}: inscrições abertas`;
        case 'lastPlaces': return `${f.title}: últimos lugares`;
        case 'soon': return `${f.title}: ${f.daysAway === 0 ? 'é hoje' : 'é já amanhã'}`;
        case 'draw': return `${f.title}: sorteio feito`;
        case 'live': return `${f.title}: primeiros resultados`;
        case 'podium': return `${f.title}: os vencedores`;
    }
}

const escapeHtml = (value: string) => value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** "Inscreva-se aqui: https://…" becomes a link with those words. */
function linkBlock(block: string, url: string): string {
    const label = block.split(url).join('').replace(/[\s:]+$/, '').trim() || 'Saiba mais';
    return `<p><a href="${escapeHtml(url)}">${escapeHtml(label)}</a></p>`;
}

/**
 * The Facebook text (with whatever the person changed in it) as a news item:
 * without the title and signature lines, which the site already shows.
 */
export function newsDraft(moment: MomentId, facts: PromoFacts, text: string, url: string, siteName: string): NewsDraft {
    const content = text.trim().split(/\n{2,}/)
        .map((block, i) => (i === 0 && block.startsWith(facts.title) ? block.slice(facts.title.length).trim() : block.trim()))
        .filter((block) => block && block !== siteName)
        .map((block) => (block.includes(url) ? linkBlock(block, url) : plainTextToHtml(block)))
        .join('');
    const when = facts.date && moment !== 'live' && moment !== 'podium' ? `${longWhen(facts.date)}.` : '';
    return {
        title: headline(moment, facts),
        excerpt: [leadText(moment, facts), when.charAt(0).toUpperCase() + when.slice(1)].filter(Boolean).join(' '),
        content,
    };
}
