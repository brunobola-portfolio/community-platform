import { describe, expect, it } from 'vitest';
import { qrShape, qrSvg, shortUrl } from '../utils/qr';
import { roundSheetsHtml, standingsHtml, teamsHtml, type PrintContext } from '../utils/tournamentPrint';
import { eventFeePerPlayer } from '../utils/tournamentView';

const URL = 'https://www.exemplo.pt/events/torneio-de-sueca/torneio';

const context = (played: boolean, liveUrl?: string): PrintContext => ({
  brand: { siteName: 'ACR Vila Nova', color: '#1d4ed8' },
  title: 'Torneio de Sueca',
  when: 'Domingo, 29 de novembro às 15:00 · Sede',
  tournament: {
    format: 'league', status: 'running', legs: 1, scoreLabel: 'Pontos', gamesPerMatch: 5, teamSize: 2,
    scoring: { fixedTotal: 600, rankBy: 'scored', winPoints: 3, drawPoints: 1, lossPoints: 0, allowDraws: true },
  },
  teams: ['A', 'B', 'C'].map((code) => ({ _id: code, code, name: `Equipa ${code}`, players: [] })),
  matches: [
    { _id: 'm1', stage: 'league', round: 1, slot: 0, table: 1, teamA: 'A', teamB: 'B', status: played ? 'played' : 'scheduled', ...(played ? { scoreA: 340, scoreB: 260 } : {}) },
    { _id: 'm2', stage: 'league', round: 2, slot: 0, table: 1, teamA: 'A', teamB: 'C', status: 'scheduled' },
  ],
  liveUrl,
});

describe('QR code', () => {
  it('draws a square code with a quiet zone, the same every time', () => {
    const a = qrShape(URL);
    expect(a.size).toBeGreaterThanOrEqual(21 + 8);
    expect(a.path.startsWith('M')).toBe(true);
    expect(qrShape(URL)).toEqual(a);
  });

  it('escapes the label of the printed code', () => {
    expect(qrSvg(URL, 'A "b" <c>')).toContain('aria-label="A &quot;b&quot; &lt;c>"');
  });

  it('shows the link as people would type it', () => {
    expect(shortUrl(URL)).toBe('exemplo.pt/events/torneio-de-sueca/torneio');
  });
});

describe('printed sheets', () => {
  it('puts the live page code on every round sheet only when the page is public', () => {
    const html = roundSheetsHtml(context(false, URL));
    expect(html.match(/class="live"/g)).toHaveLength(2);
    expect(html).toContain('exemplo.pt/events/torneio-de-sueca/torneio');
    expect(roundSheetsHtml(context(false))).not.toContain('class="live"');
  });

  it('prints no podium before the first result, and medals only for teams that played', () => {
    expect(standingsHtml(context(false), 'agora')).not.toContain('class="top3"');
    const after = standingsHtml(context(true), 'agora');
    expect(after.match(/class="top3"/g)).toHaveLength(2);
  });
});

describe('team list for the desk', () => {
  it('counts paid teams among those still playing, but keeps the money of one that left', () => {
    const base = context(false);
    const teams = base.teams.map((t) => ({ ...t, paid: t.code !== 'C', withdrawn: t.code === 'A' || undefined }));
    const html = teamsHtml({ ...base, tournament: { ...base.tournament, feePerPlayer: 5 }, teams });
    expect(html).toContain('1 de 2 equipas pagas');
    expect(html).toMatch(/Recebido: <b>20,00/);
  });
});

describe('fee from the event price', () => {
  it('splits a team price between the players, like the tournament does when prepared', () => {
    expect(eventFeePerPlayer(10, 2, 2)).toBe(5);
    expect(eventFeePerPlayer(3, 1, 2)).toBe(3);
    expect(eventFeePerPlayer(0, 2, 2)).toBeUndefined();
    expect(eventFeePerPlayer(undefined, 2, 2)).toBeUndefined();
  });
});
