import { describe, expect, it } from 'vitest';
import { factChanges, hashtag, hashtags, plainReply, promoText, withoutLink, type Channel } from '../utils/promo/copy';
import { deadlineText, euros, longWhen, promoDate, promoFacts, promoTournament, type PromoEvent, type PromoTournament } from '../utils/promo/facts';
import { availableMoments, isAlmostFull, placesPhrase, pointsToTournament, suggestedMoment, type MomentId } from '../utils/promo/moments';
import { newsDraft } from '../utils/promo/news';
import { imageFileName, looksLikePoster, promoCard } from '../utils/promo/card';
import type { ViewMatch, ViewTeam } from '../utils/tournamentView';

const event = (over: Partial<PromoEvent> = {}): PromoEvent => ({
    title: 'Torneio de Sueca de Verão', slug: 'sueca-verao', date: '2026-07-18T21:00', location: 'Pavilhão', status: 'published',
    entryPrice: 10, teamSize: 2, maxParticipants: 16, currentParticipants: 4, registrationOpen: true, registrationDeadline: '2026-07-16', ...over,
});
const tournament = (over: Partial<PromoTournament> = {}): PromoTournament => ({
    status: 'running', isPublic: true, entries: 12, noun: { one: 'equipa', many: 'equipas' }, played: 0, total: 20, podium: [], ...over,
});
const JULY_1 = new Date('2026-07-01T10:00:00Z');
const ctx = { url: 'https://acr.example/events/sueca-verao', siteName: 'ACR Vila Nova', locality: 'Vila Nova', modality: 'Sueca' };
const ids = (e: PromoEvent, t?: PromoTournament, now = JULY_1) => availableMoments(promoFacts(e, t, now)).map((m) => m.id);

describe('promo facts', () => {
    it('reads the date at the venue, not in the zone of the computer', () => {
        expect(longWhen(promoDate('2026-07-18T21:00', JULY_1)!)).toBe('sábado, 18 de julho, às 21:00');
        // Stored with an offset: 23:30 UTC is already the next day in Lisbon during summer time
        expect(longWhen(promoDate('2026-07-18T23:30:00Z', JULY_1)!)).toBe('domingo, 19 de julho, às 00:30');
        expect(longWhen(promoDate('2027-01-09', JULY_1)!)).toBe('sábado, 9 de janeiro de 2027');
        expect(longWhen(promoDate('2026-07-18T01:15', JULY_1)!)).toContain('à 01:15');
        expect(promoDate('amanhã', JULY_1)).toBeUndefined();
    });

    it('counts calendar days at the venue around midnight', () => {
        expect(promoFacts(event(), undefined, new Date('2026-07-17T22:30:00Z')).daysAway).toBe(1);
        expect(promoFacts(event(), undefined, new Date('2026-07-17T23:30:00Z')).daysAway).toBe(0);
    });

    it('writes prices per team, per person or free', () => {
        expect(promoFacts(event(), undefined, JULY_1).price).toBe('10 € por equipa');
        expect(promoFacts(event({ teamSize: 1, entryPrice: 7.5 }), undefined, JULY_1).price).toBe('7,50 € por pessoa');
        expect(promoFacts(event({ entryPrice: 0 }), undefined, JULY_1).price).toBe('Gratuita');
        expect(promoFacts(event({ entryPrice: undefined, registrationOpen: false }), undefined, JULY_1).price).toBeUndefined();
        expect(euros(1250)).toMatch(/^1\s?250 €$/);
    });

    it('leaves out the hour of a deadline that is the end of the day', () => {
        expect(deadlineText('2026-07-16')).toBe('16 de julho');
        expect(deadlineText('2026-07-16T18:00')).toBe('16 de julho, às 18:00');
        expect(deadlineText('logo')).toBeUndefined();
    });
});

describe('moments', () => {
    it('offers registrations while they are open', () => {
        expect(ids(event())).toEqual(['registrations', 'announce']);
        expect(ids(event({ registrationOpen: false }))).toEqual(['announce']);
        expect(ids(event({ registrationDeadline: '2026-06-30' }))).toEqual(['announce']);
    });

    it('says "últimos lugares" only when few are left, and not when full', () => {
        expect(suggestedMoment(promoFacts(event({ currentParticipants: 13 }), undefined, JULY_1))).toBe('lastPlaces');
        expect(ids(event({ currentParticipants: 16 }))).toEqual(['announce']);
        expect(isAlmostFull({ left: 3, capacity: 3 })).toBe(false);
        expect(isAlmostFull({ left: 20, capacity: 100 })).toBe(true);
        expect(isAlmostFull({ left: 21, capacity: 100 })).toBe(false);
        expect(isAlmostFull({ left: null, capacity: null })).toBe(false);
    });

    it('reminds the day before and on the day, until it starts', () => {
        const label = (now: string) => availableMoments(promoFacts(event(), undefined, new Date(now)))[0]?.label;
        expect(label('2026-07-17T10:00:00Z')).toBe('É já amanhã');
        expect(label('2026-07-18T19:59:00Z')).toBe('É hoje');
        expect(label('2026-07-18T20:01:00Z')).toBeUndefined();
        expect(ids(event({ date: '2026-07-18' }), undefined, new Date('2026-07-18T21:00:00Z'))).toContain('soon');
    });

    it('follows the tournament from the draw to the podium', () => {
        const closed = event({ registrationOpen: false });
        expect(ids(closed, tournament({ status: 'setup', total: 0 }))).toEqual(['announce']);
        expect(ids(closed, tournament())).toEqual(['draw', 'announce']);
        const after = new Date('2026-07-19T10:00:00Z');
        expect(ids(closed, tournament({ played: 8 }), after)).toEqual(['live']);
        expect(ids(closed, tournament({ played: 8, isPublic: false }), after)).toEqual([]);
        expect(ids(closed, tournament({ status: 'finished', played: 20, podium: [{ place: 1, name: 'Os Ases', players: [] }] }), after)).toEqual(['podium']);
    });

    it('stops inviting people once the games are drawn, and announcing once it is over', () => {
        expect(ids(event(), tournament({ status: 'setup', total: 0 }))).toEqual(['registrations', 'announce']);
        expect(ids(event(), tournament())).toEqual(['draw', 'announce']);
        expect(ids(event({ currentParticipants: 13 }), tournament({ played: 3 }))).toEqual(['live', 'announce']);
        const finished = tournament({ status: 'finished', played: 20, podium: [{ place: 1, name: 'Os Ases', players: [] }] });
        expect(ids(event(), finished)).toEqual(['podium']);
        expect(ids(event(), finished, new Date('2026-07-17T10:00:00Z'))).toEqual(['podium']);
    });

    it('sends people to the live page only when it is public', () => {
        expect(pointsToTournament('draw', promoFacts(event(), tournament(), JULY_1))).toBe(true);
        expect(pointsToTournament('podium', promoFacts(event(), tournament({ isPublic: false }), JULY_1))).toBe(false);
        expect(pointsToTournament('announce', promoFacts(event(), tournament(), JULY_1))).toBe(false);
    });
});

describe('ready-made texts', () => {
    it('writes the WhatsApp note with the link alone on the last line', () => {
        expect(promoText('whatsapp', 'registrations', promoFacts(event(), undefined, JULY_1), ctx)).toBe([
            '*Torneio de Sueca de Verão*', 'Inscrições abertas.', '',
            'Quando: sábado, 18 de julho, às 21:00', 'Onde: Pavilhão', 'Inscrição: 10 € por equipa', 'Inscrições até: 16 de julho', '',
            'Inscreva-se aqui:', ctx.url,
        ].join('\n'));
    });

    it('never puts a dead link in an Instagram caption', () => {
        const text = promoText('instagram', 'registrations', promoFacts(event(), undefined, JULY_1), ctx);
        expect(text).not.toContain('http');
        expect(text).toContain('Inscreva-se: ligação na bio.');
        expect(text).toContain('#ACRVilaNova #VilaNova #Sueca #Agenda');
    });

    it('gets singular, plural and gender right', () => {
        const left = (currentParticipants: number, teamSize = 2) => placesPhrase(promoFacts(event({ currentParticipants, teamSize }), undefined, JULY_1));
        expect(left(15)).toBe('Há lugar para mais 1 equipa');
        expect(left(13)).toBe('Há lugar para mais 3 equipas');
        expect(left(15, 1)).toBe('Resta 1 lugar');
        expect(left(13, 1)).toBe('Restam 3 lugares');
        const fb = (date: string) => promoText('facebook', 'announce', promoFacts(event({ date }), undefined, JULY_1), ctx);
        expect(fb('2026-07-18T21:00')).toContain('Realiza-se no sábado');
        expect(fb('2026-07-17T21:00')).toContain('Realiza-se na sexta-feira');
        expect(promoText('whatsapp', 'draw', promoFacts(event(), tournament({ entries: 2, total: 1 }), JULY_1), ctx)).toContain('2 equipas e 1 jogo.');
    });

    it('leaves out what the event does not say, on every channel and moment', () => {
        const bare = event({ location: '', entryPrice: undefined, maxParticipants: undefined, currentParticipants: undefined, registrationDeadline: undefined, date: '2026-07-18', teamSize: undefined });
        const moments: MomentId[] = ['announce', 'registrations', 'soon', 'draw', 'live', 'podium'];
        for (const channel of ['whatsapp', 'facebook', 'instagram'] as Channel[]) {
            for (const moment of moments) {
                const text = promoText(channel, moment, promoFacts(bare, tournament(), JULY_1), { url: ctx.url, siteName: 'ACR' });
                expect(text, `${channel} ${moment}`).not.toMatch(/undefined|null|NaN|Onde|Local| {2}|\n{3}/);
            }
        }
    });

    it('names the winners', () => {
        const podium: PromoTournament['podium'] = [{ place: 1, name: 'Os Ases', players: ['Ana', 'Rui'] }, { place: 2, name: 'Equipa C', players: [] }];
        const text = promoText('facebook', 'podium', promoFacts(event(), tournament({ podium }), JULY_1), ctx);
        expect(text).toContain('1.º Os Ases (Ana, Rui)\n2.º Equipa C');
        expect(text).toContain('Parabéns aos vencedores');
    });

    it('builds sober hashtags', () => {
        expect(hashtag('Vila Nova de Cima')).toBe('#VilaNovaDeCima');
        expect(hashtag('São João')).toBe('#SãoJoão');
        expect(hashtag('2026')).toBeUndefined();
        expect(hashtag('Associação Cultural, Recreativa e Desportiva')).toBeUndefined();
        expect(hashtags(promoFacts(event(), undefined, JULY_1), { url: '', siteName: 'Sueca', modality: 'sueca' })).toEqual(['#Sueca', '#Agenda']);
    });

    it('moves the link out for the WhatsApp button, which appends it', () => {
        expect(withoutLink(`Olá\n\nInscreva-se aqui:\n${ctx.url}`, ctx.url)).toBe('Olá\n\nInscreva-se aqui:');
    });
});

describe('AI rewrite', () => {
    it('points out figures and links that changed', () => {
        expect(factChanges('Dia 18, às 21:00. 7,50 €. https://a.pt/x', 'No dia 18 às 21:00, por 7,50 €: https://a.pt/x.')).toEqual({ missing: [], added: [] });
        expect(factChanges('Às 21:00, 10 €', 'Às 21:30, 10 € e 3 prémios')).toEqual({ missing: ['21:00'], added: ['21:30', '3'] });
    });

    it('turns an HTML answer back into plain text', () => {
        expect(plainReply('```html\n<p>Olá<br>a todos</p><p>Até já &amp; obrigado</p>\n```')).toBe('Olá\na todos\n\nAté já & obrigado');
    });
});

describe('podium privacy', () => {
    const teams: ViewTeam[] = [
        { _id: 'a', code: 'A', name: 'Ana & Rui', players: ['Ana Reis', 'Rui Sá'] },
        { _id: 'b', code: 'B', name: 'Os Ases', players: ['Eva Luz', 'Gil Mar'] },
    ];
    const matches: ViewMatch[] = [{ _id: 'm', stage: 'knockout', round: 1, slot: 0, teamA: 'a', teamB: 'b', winner: 'a', scoreA: 2, scoreB: 1, status: 'played' }];
    const settings = { format: 'knockout' as const, status: 'finished' as const, legs: 1, scoreLabel: 'Jogos', scoring: { rankBy: 'points' as const, winPoints: 3, drawPoints: 1, lossPoints: 0, allowDraws: false }, publicResults: true, teamSize: 2 };

    it('hides players, also those inside an automatic team name', () => {
        const result = promoTournament({ ...settings, showPlayers: false }, teams, matches).podium;
        expect(result).toEqual([{ place: 1, name: 'Equipa A', players: [] }, { place: 2, name: 'Os Ases', players: [] }]);
        expect(JSON.stringify(result)).not.toMatch(/Ana|Rui|Eva|Gil/);
    });

    it('shows them when the board chose to', () => {
        expect(promoTournament({ ...settings, showPlayers: true }, teams, matches).podium)
            .toEqual([{ place: 1, name: 'Ana Reis e Rui Sá', players: [] }, { place: 2, name: 'Os Ases', players: ['Eva Luz', 'Gil Mar'] }]);
    });
});

describe('card and news', () => {
    it('puts at most three facts on the image, none empty', () => {
        for (const moment of ['announce', 'registrations', 'lastPlaces', 'soon', 'draw', 'live', 'podium'] as MomentId[]) {
            const card = promoCard(moment, promoFacts(event(), tournament(), JULY_1), ctx.url, 'ACR Vila Nova');
            expect(card.facts.length).toBeLessThanOrEqual(3);
            expect(card.facts.every((f) => f.label && f.value)).toBe(true);
            expect(card.site).toBe('acr.example');
        }
    });

    it('tells a poster from a photograph by its shape', () => {
        expect(looksLikePoster(1000, 1414)).toBe(true);
        expect(looksLikePoster(1600, 900)).toBe(false);
        expect(looksLikePoster(1080, 1080)).toBe(false);
    });

    it('names files after the event', () => {
        expect(imageFileName('sueca', 'a4')).toBe('sueca-cartaz-a4.png');
        expect(imageFileName('', 'post')).toBe('evento-publicacao.png');
    });

    it('turns the Facebook text into a news item without repeating the title', () => {
        const facts = promoFacts(event({ title: 'Fado & Vinho' }), undefined, JULY_1);
        const draft = newsDraft('registrations', facts, promoText('facebook', 'registrations', facts, ctx), ctx.url, ctx.siteName);
        expect(draft.title).toBe('Fado & Vinho: inscrições abertas');
        expect(draft.excerpt).toBe('Inscrições abertas. Sábado, 18 de julho, às 21:00.');
        expect(draft.content).toContain(`<p><a href="${ctx.url}">Inscreva-se aqui</a></p>`);
        expect(draft.content).not.toContain('Fado');
        expect(draft.content).not.toContain('ACR Vila Nova');
    });
});
