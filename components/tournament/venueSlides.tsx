import React from 'react';
import { inPlay } from '../../convex/lib/tournament/courts';
import { countsWinsOnly, tableProps } from '../../utils/tournamentText';
import { consolationWinner, currentRound, podium, qualifiersOf, roundsOf, tables, teamLabel, type ViewMatch, type ViewTeam, type ViewTournament } from '../../utils/tournamentView';
import { BracketView } from './BracketView';
import { CallsBoard } from './CallsBoard';
import { PodiumStage } from './PodiumStage';
import { PublicRounds } from './PublicRounds';
import { StandingsTable } from './StandingsTable';

export interface Slide { key: string; title: string; body: React.ReactNode }

interface SlideData {
    tournament: ViewTournament;
    teams: ViewTeam[];
    matches: ViewMatch[];
    byId: Map<string, ViewTeam>;
}

/** What fits on a 1080-line screen without a scroll bar nobody can reach. */
const ROWS_WITH_PLAYERS = 8;
const ROWS = 12;
const MATCHES = 8;

/** [0, 8], [8, 16]… for a list too long for one slide. */
export function pages(length: number, size: number): [number, number][] {
    return Array.from({ length: Math.max(1, Math.ceil(length / size)) }, (_, i) => [i * size, (i + 1) * size]);
}

const numbered = (title: string, index: number, total: number) => (total > 1 ? `${title} (${index + 1}/${total})` : title);

function podiumSlide({ tournament, teams, matches }: SlideData): Slide[] {
    const top = podium(tournament, teams, matches);
    if (!top[0]) return [];
    // Points under each name; a knockout has no running total to show
    const decidedByTable = tournament.format === 'league' || (tournament.format === 'rounds' && !matches.some(m => m.stage === 'knockout'));
    const scored = tournament.scoring.rankBy === 'scored';
    const scores = decidedByTable ? new Map(tables(tournament, teams, matches)[0]?.rows.map(r => [r.teamId, scored ? r.scored : r.points])) : undefined;
    const label = scored ? tournament.scoreLabel : countsWinsOnly(tournament.scoring) ? 'vitórias' : 'pontos';
    const consolation = consolationWinner(teams, matches);
    return [{ key: 'podium', title: `Pódio${consolation ? ` · Consolação: ${teamLabel(consolation)}` : ''}`, body: <PodiumStage top={top} scores={scores} scoreLabel={label} /> }];
}

function tableSlides({ tournament, teams, matches, byId }: SlideData): Slide[] {
    if (tournament.format === 'knockout') return [];
    const size = teams.some(t => t.players.length || t.club) ? ROWS_WITH_PLAYERS : ROWS;
    return tables(tournament, teams, matches).flatMap(t => {
        const parts = pages(t.rows.length, size);
        const through = qualifiersOf(tournament, t.group);
        const title = t.group ? `Classificação · Grupo ${t.group}` : 'Classificação';
        return parts.map(([from, to], i) => ({
            key: `t${t.group ?? ''}-${i}`,
            title: numbered(title, i, parts.length),
            body: <StandingsTable rows={t.rows.slice(from, to)} teams={byId} {...tableProps(tournament)} qualifiers={through === undefined ? undefined : through - from} large />,
        }));
    });
}

function roundSlides({ tournament, teams, matches, byId }: SlideData): Slide[] {
    const live = currentRound(roundsOf(matches, teams, tournament));
    if (!live) return [];
    const parts = pages(live.matches.length, MATCHES);
    return parts.map((range, i) => ({
        key: `round-${i}`,
        title: numbered(live.label, i, parts.length),
        body: <PublicRounds tournament={tournament} teams={teams} matches={matches} byId={byId} large fixedRoundKey={live.key} range={range} />,
    }));
}

/** Everything the venue screen cycles through once there are matches; the calls come first while there are any. */
export function venueSlides(data: SlideData): Slide[] {
    const { tournament, matches, byId } = data;
    const calling = tournament.status === 'running' && inPlay(matches).length > 0;
    return [
        ...podiumSlide(data),
        ...(calling ? [{ key: 'calls', title: 'A jogar agora', body: <CallsBoard tournament={tournament} matches={matches} byId={byId} large /> }] : []),
        ...tableSlides(data),
        ...roundSlides(data),
        ...(matches.some(m => m.stage === 'knockout') ? [{ key: 'bracket', title: 'Quadro', body: <BracketView matches={matches} teams={byId} large /> }] : []),
        ...(matches.some(m => m.stage === 'consolation') ? [{ key: 'consolation', title: 'Quadro da consolação', body: <BracketView matches={matches} teams={byId} stage="consolation" large /> }] : []),
    ];
}
