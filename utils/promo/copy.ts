import { normalize } from '../text';
import { longWhen, type PromoFacts } from './facts';
import { placesPhrase, pointsToTournament, type MomentId } from './moments';

/**
 * Ready-made pt-PT texts, one voice per network: WhatsApp is a note with the
 * link on its last line (where the app builds the preview from), Facebook is
 * short prose, Instagram has no clickable links in captions. Everything comes
 * from PromoFacts, so a missing price or time is left out, never guessed.
 */

export type Channel = 'whatsapp' | 'facebook' | 'instagram';

export const CHANNEL_LABEL: Record<Channel, string> = { whatsapp: 'WhatsApp', facebook: 'Facebook', instagram: 'Instagram' };

export interface CopyContext {
    url: string;
    siteName: string;
    locality?: string;
    modality?: string;
}

const lines = (...parts: (string | undefined | false)[]): string => parts.filter(Boolean).join('\n');
const blocks = (...parts: (string | undefined | false)[]): string => parts.filter(Boolean).join('\n\n');
const sentences = (...parts: (string | undefined | false)[]): string => parts.filter(Boolean).join(' ');

const isOver = (moment: MomentId) => moment === 'live' || moment === 'podium';
const sellsPlaces = (moment: MomentId, f: PromoFacts) => f.registrationOpen && !isOver(moment) && moment !== 'draw';

/** The news itself, in one or two short sentences. */
export function leadText(moment: MomentId, f: PromoFacts): string {
    const t = f.tournament;
    switch (moment) {
        case 'announce': return 'Marque já na agenda.';
        case 'registrations': return f.membersOnly ? 'Inscrições abertas para sócios.' : 'Inscrições abertas.';
        case 'lastPlaces': return `Últimos lugares. ${placesPhrase(f)}.`;
        case 'soon': return f.daysAway === 0 ? 'É hoje.' : 'É já amanhã.';
        case 'draw': return `Sorteio feito: ${t?.entries} ${t?.entries === 1 ? t?.noun.one : t?.noun.many} e ${t?.total} ${t?.total === 1 ? 'jogo' : 'jogos'}.`;
        case 'live': return `Já há resultados: ${t?.played} de ${t?.total} ${t?.total === 1 ? 'jogo' : 'jogos'} com resultado.`;
        case 'podium': return 'Já temos vencedores.';
    }
}

/** What the link is for, matched to where it leads. */
export function callToAction(moment: MomentId, f: PromoFacts): string {
    if (pointsToTournament(moment, f)) {
        if (moment === 'draw') return 'Veja os jogos';
        return moment === 'live' ? 'Siga a classificação ao vivo' : 'Veja a classificação';
    }
    return sellsPlaces(moment, f) ? 'Inscreva-se aqui' : 'Saiba mais';
}

/** Commas inside a team ("Ana Reis e Rui Sá") stay readable with the players after a dash. */
function podiumLines(f: PromoFacts): string | undefined {
    const rows = f.tournament?.podium ?? [];
    if (!rows.length) return undefined;
    return rows.map((p) => `${p.place}.º ${p.name}${p.players.length ? ` (${p.players.join(', ')})` : ''}`).join('\n');
}

function details(moment: MomentId, f: PromoFacts): string | undefined {
    if (moment === 'podium') return podiumLines(f);
    const open = sellsPlaces(moment, f);
    return lines(
        moment !== 'live' && f.date && `Quando: ${longWhen(f.date)}`,
        f.where && `Onde: ${f.where}`,
        open && f.price && `Inscrição: ${f.free ? 'gratuita' : f.price}`,
        !open && moment === 'announce' && f.price && !f.free && `Preço: ${f.price}`,
        open && f.deadline && `Inscrições até: ${f.deadline}`,
    ) || undefined;
}

/** "no sábado, 18 de julho", "na sexta-feira, 9 de outubro". */
function onDate(f: PromoFacts): string | undefined {
    if (!f.date) return undefined;
    const masculine = f.date.weekday === 'sábado' || f.date.weekday === 'domingo';
    return `${masculine ? 'no' : 'na'} ${longWhen(f.date)}`;
}

function prose(moment: MomentId, f: PromoFacts): string {
    const open = sellsPlaces(moment, f);
    const when = moment === 'live' ? undefined : onDate(f);
    const start = moment === 'soon' && f.date
        ? (f.date.time ? `Começa às ${f.date.time}.` : undefined)
        : when && `Realiza-se ${when}.`;
    return sentences(
        start,
        f.where && `Local: ${f.where}.`,
        open && f.price && (f.free ? 'A inscrição é gratuita.' : `A inscrição custa ${f.price}.`),
        !open && moment === 'announce' && f.price && !f.free && `Preço: ${f.price}.`,
        open && f.deadline && `As inscrições fecham a ${f.deadline}.`,
        open && f.membersOnly && moment !== 'registrations' && 'As inscrições são para sócios.',
    );
}

const THANKS = 'Parabéns aos vencedores e obrigado a todos os que participaram.';

function whatsapp(moment: MomentId, f: PromoFacts, ctx: CopyContext): string {
    return blocks(
        lines(`*${f.title}*`, leadText(moment, f)),
        details(moment, f),
        moment === 'podium' && THANKS,
        `${callToAction(moment, f)}:\n${ctx.url}`,
    );
}

function facebook(moment: MomentId, f: PromoFacts, ctx: CopyContext): string {
    return blocks(
        lines(f.title, leadText(moment, f)),
        moment === 'podium' ? podiumLines(f) : prose(moment, f),
        moment === 'podium' && THANKS,
        `${callToAction(moment, f)}: ${ctx.url}`,
        ctx.siteName,
    );
}

function instagram(moment: MomentId, f: PromoFacts, ctx: CopyContext): string {
    return blocks(
        lines(leadText(moment, f), f.title),
        details(moment, f),
        moment === 'podium' && THANKS,
        `${callToAction(moment, f).replace(/ aqui$/, '')}: ligação na bio.`,
        hashtags(f, ctx).join(' '),
    );
}

/** "Vila Nova de Cima" → "#VilaNovaDeCima"; nothing for a name with no letters. */
export function hashtag(text: string | undefined): string | undefined {
    const words = (text ?? '').split(/[^\p{L}\p{N}]+/u).filter(Boolean);
    const joined = words.map((w) => w.charAt(0).toLocaleUpperCase('pt-PT') + w.slice(1)).join('');
    return /\p{L}/u.test(joined) && joined.length <= 30 ? `#${joined}` : undefined;
}

/** At most four, all about this event and this association: no "#fun #weekend". */
export function hashtags(f: PromoFacts, ctx: CopyContext): string[] {
    const candidates = [ctx.siteName, ctx.locality?.split(',')[0], ctx.modality, f.tournament ? 'Torneio' : 'Agenda'].map(hashtag);
    const seen = new Set<string>();
    return candidates.filter((tag): tag is string => {
        if (!tag || seen.has(normalize(tag))) return false;
        seen.add(normalize(tag));
        return true;
    });
}

export function promoText(channel: Channel, moment: MomentId, facts: PromoFacts, ctx: CopyContext): string {
    if (channel === 'whatsapp') return whatsapp(moment, facts, ctx);
    return channel === 'facebook' ? facebook(moment, facts, ctx) : instagram(moment, facts, ctx);
}

/** The text without the link: the WhatsApp button puts it back on its own last line. */
export function withoutLink(text: string, url: string): string {
    return text.split(url).join('').replace(/[ \t]+$/gm, '').replace(/\n{3,}/g, '\n\n').trim();
}

const FACT = /https?:\/\/\S+|\d+(?:[.,:]\d+)*/g;

/**
 * Figures, hours and links that differ between the original and the AI rewrite.
 * The model is told to keep them; this is what the person is asked to check.
 */
export function factChanges(before: string, after: string): { missing: string[]; added: string[] } {
    const read = (text: string) => new Set((text.match(FACT) ?? []).map((t) => t.replace(/[.,:;)]+$/, '')));
    const [a, b] = [read(before), read(after)];
    return { missing: [...a].filter((x) => !b.has(x)), added: [...b].filter((x) => !a.has(x)) };
}

/** A model asked for plain text may still answer in HTML or inside a code fence. */
export function plainReply(reply: string): string {
    return reply
        .replace(/^```\w*\n?|\n?```$/g, '')
        .replace(/<br\s*\/?>/gi, '\n')
        .replace(/<\/(?:p|div|li|h\d)>/gi, '\n\n')
        .replace(/<\/?[a-z][^>]*>/gi, '')
        .replace(/&nbsp;/g, ' ')
        .replace(/&amp;/g, '&')
        .replace(/\n{3,}/g, '\n\n')
        .trim();
}
