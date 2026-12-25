import { shortUrl } from '../qr';
import type { PodiumEntry, PromoDate, PromoFacts } from './facts';
import { callToAction } from './copy';
import { placesPhrase, type MomentId } from './moments';

/** What goes on the image: fewer words than the post, chosen per occasion. */
export interface PromoCard {
    siteName: string;
    tag: string;
    title: string;
    /** Drawn as the big figure; on a podium the names take that place. */
    date?: PromoDate;
    /** "Onde", "Inscrição"…: at most three, short enough to read while scrolling. */
    facts: { label: string; value: string }[];
    podium: PodiumEntry[];
    qrUrl: string;
    qrLabel: string;
    /** Host under the code, for whoever would rather type it. */
    site: string;
}

/** The four pictures of a kit; the A4 sheet is laid out at 1080 wide and drawn at 300 dpi. */
export const FORMATS = {
    post: { label: 'Publicação', hint: '1080 × 1350', width: 1080, height: 1350, scale: 1, file: 'publicacao' },
    story: { label: 'História', hint: '1080 × 1920', width: 1080, height: 1920, scale: 1, file: 'historia' },
    square: { label: 'Quadrado', hint: '1080 × 1080', width: 1080, height: 1080, scale: 1, file: 'quadrado' },
    a4: { label: 'Cartaz A4', hint: 'Para imprimir', width: 1080, height: 1528, scale: 2480 / 1080, file: 'cartaz-a4' },
} as const;

export type FormatId = keyof typeof FORMATS;
export const FORMAT_IDS = Object.keys(FORMATS) as FormatId[];

function tagFor(moment: MomentId, f: PromoFacts): string {
    const t = f.tournament;
    switch (moment) {
        case 'announce': return 'Marque na agenda';
        case 'registrations': return 'Inscrições abertas';
        case 'lastPlaces': return 'Últimos lugares';
        case 'soon': return f.daysAway === 0 ? 'É hoje' : 'É já amanhã';
        case 'draw': return 'Sorteio feito';
        case 'live': return 'Resultados ao vivo';
        case 'podium': return t?.podium.length === 1 ? 'Vencedor' : 'Pódio';
    }
}

type Fact = PromoCard['facts'][number];
const isFact = (x: Fact | undefined | '' | false): x is Fact => Boolean(x && x.value);

function factsFor(moment: MomentId, f: PromoFacts): Fact[] {
    const t = f.tournament;
    const out: (Fact | undefined | '' | false)[] = [f.where && { label: 'Onde', value: f.where }];
    if (moment === 'podium') return [f.date && { label: 'Data', value: `${f.date.day} de ${f.date.month}` }, ...out].filter(isFact);
    if (moment === 'draw' && t) out.push({ label: t.noun.many.replace(/^./, (c) => c.toUpperCase()), value: String(t.entries) }, { label: 'Jogos', value: String(t.total) });
    else if (moment === 'live' && t) out.push({ label: 'Jogos', value: `${t.played} de ${t.total} com resultado` });
    else {
        out.push(f.price && { label: f.registrationOpen ? 'Inscrição' : 'Preço', value: f.price });
        if (moment === 'lastPlaces') out.push({ label: 'Lugares', value: placesPhrase(f) ?? '' });
        else out.push(f.registrationOpen && f.deadline && { label: 'Inscrições até', value: f.deadline });
    }
    return out.filter(isFact);
}

export function promoCard(moment: MomentId, facts: PromoFacts, link: string, siteName: string): PromoCard {
    return {
        siteName,
        tag: tagFor(moment, facts),
        title: facts.title,
        date: moment === 'podium' ? undefined : facts.date,
        facts: factsFor(moment, facts),
        podium: moment === 'podium' ? facts.tournament?.podium ?? [] : [],
        qrUrl: link,
        qrLabel: callToAction(moment, facts),
        site: shortUrl(new URL(link).origin),
    };
}

/** A tall picture is almost always a poster with its own text, which a second title would cover. */
export function looksLikePoster(width: number, height: number): boolean {
    return height > width * 1.15;
}

/** "torneio-de-sueca-publicacao.png". */
export function imageFileName(slug: string, format: FormatId): string {
    return `${(slug || 'evento').slice(0, 60)}-${FORMATS[format].file}.png`;
}

