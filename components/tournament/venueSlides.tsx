import React from 'react';
import { inPlay } from '../../convex/lib/tournament/courts';
import { SIDE_LABEL } from '../../convex/lib/tournament/rules';
import { poolName, countsWinsOnly, tableProps, tableTitle } from '../../utils/tournamentText';
import { currentRound, finalTable, podium, qualifiersOf, roundsOf, sideResults, sideStagesOf, tables, type ViewMatch, type ViewTeam, type ViewTournament } from '../../utils/tournamentView';
import { BracketView } from './BracketView';
import { CallsBoard } from './CallsBoard';
import { FinalPlacings } from './FinalPlacings';
import { PodiumStage } from './PodiumStage';
import { PublicRounds } from './PublicRounds';
import { SideResults } from './SideResults';
import { StandingsTable } from './StandingsTable';

export interface Slide {
    key: string;
    title: string;
    body: React.ReactNode;
    /** Little to show: bigger type fills the screen and reads from further away. */
    roomy?: boolean;
}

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
/** Up to this much, a slide is shown bigger. */
const FEW_ROWS = 4;
const FEW_MATCHES = 4;

/** A list too long for one slide, in even parts: nine teams are five and four, never eight and one alone. */
export function pages(length: number, size: number): [number, number][] {
    const count = Math.max(1, Math.ceil(length / size));
    const from = (i: number) => Math.ceil((i * length) / count);
    return Array.from({ length: count }, (_, i) => [from(i), from(i + 1)]);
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
    return [{ key: 'podium', title: 'Pódio', body: <PodiumStage top={top} scores={scores} scoreLabel={label} /> }];
}

/** The winners of the consolation and the complementary get a slide of their own, next to the podium. */
function sideResultSlides({ teams, matches }: SlideData): Slide[] {
    const results = sideResults(teams, matches);
    if (!results.length) return [];
    return [{ key: 'side-results', title: results.map(r => r.label).join(' e '), body: <SideResults results={results} large />, roomy: true }];
}

const rowsPerSlide = (teams: ViewTeam[]) => (teams.some(t => t.players.length || t.club) ? ROWS_WITH_PLAYERS : ROWS);

/** The final places, right after the podium, once a bracket decided them. */
function finalSlides({ tournament, teams, matches }: SlideData): Slide[] {
    const places = finalTable(tournament, teams, matches);
    if (!places.length) return [];
    const parts = pages(places.length, rowsPerSlide(teams));
    return parts.map(([from, to], i) => ({ key: `final-${i}`, title: numbered('Classificação final', i, parts.length), body: <FinalPlacings places={places.slice(from, to)} large /> }));
}

function tableSlides({ tournament, teams, matches, byId }: SlideData): Slide[] {
    if (tournament.format === 'knockout') return [];
    const size = rowsPerSlide(teams);
    return tables(tournament, teams, matches).flatMap(t => {
        const parts = pages(t.rows.length, size);
        const through = qualifiersOf(tournament, t.group);
        const title = t.group ? `Classificação · ${poolName(tournament, t.group)}` : tableTitle(tournament, matches);
        return parts.map(([from, to], i) => ({
            key: `t${t.group ?? ''}-${i}`,
            title: numbered(title, i, parts.length),
            roomy: to - from <= FEW_ROWS,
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
        roomy: range[1] - range[0] <= FEW_MATCHES,
        body: <PublicRounds tournament={tournament} teams={teams} matches={matches} byId={byId} large fixedRoundKey={live.key} range={range} />,
    }));
}

/** Everything the venue screen cycles through once there are matches; the calls come first while there are any. */
export function venueSlides(data: SlideData): Slide[] {
    const { tournament, matches, byId } = data;
    const running = tournament.status === 'running';
    const calling = running && inPlay(matches).length > 0;
    const hasBracket = matches.some(m => m.stage === 'knockout');
    return [
        ...podiumSlide(data),
        ...(running ? [] : sideResultSlides(data)),
        ...(calling ? [{ key: 'calls', title: 'A jogar agora', body: <CallsBoard tournament={tournament} matches={matches} byId={byId} large /> }] : []),
        ...finalSlides(data),
        // Once the brackets are being played, the tables that led to them are old news
        ...(running && hasBracket ? [] : tableSlides(data)),
        // At the end, the brackets below already show the last games
        ...(!running && hasBracket ? [] : roundSlides(data)),
        ...(hasBracket ? [{ key: 'bracket', title: sideStagesOf(matches).length ? 'Quadro principal' : 'Quadro', body: <BracketView matches={matches} teams={byId} large /> }] : []),
        ...sideStagesOf(matches).map(side => ({ key: side, title: `Quadro da ${SIDE_LABEL[side].toLowerCase()}`, body: <BracketView matches={matches} teams={byId} stage={side} large /> })),
        ...(running ? sideResultSlides(data) : []),
    ];
}
