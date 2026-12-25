import { knockoutRoundTotal, roundName } from '../convex/lib/tournament/bracket';
import { SIDE_LABEL, SIDE_STAGES, type BracketStage } from '../convex/lib/tournament/rules';
import { escapeHtml, header, page, type PrintContext } from './tournamentPrintPage';
import { sideStagesOf, formatScore, teamIndex, type ViewMatch, type ViewTeam } from './tournamentView';

/** The bracket on paper: one column per round, with room to write the winners in by hand. */

function side(teamId: string | undefined, score: number | undefined, won: boolean, byId: Map<string, ViewTeam>): string {
    const team = teamId ? byId.get(teamId) : undefined;
    return `<div class="${won ? 'w' : ''}"><span>${team ? escapeHtml(`${team.code} · ${team.name}`) : '&nbsp;'}</span>${score === undefined ? '' : escapeHtml(formatScore(score))}</div>`;
}

function tie(m: ViewMatch, byId: Map<string, ViewTeam>): string {
    const won = (id: string | undefined) => Boolean(m.winner) && m.winner === id;
    return `<div class="tie">${m.thirdPlace ? '<small>3.º e 4.º lugar</small>' : ''}${side(m.teamA, m.scoreA, won(m.teamA), byId)}${side(m.teamB, m.scoreB, won(m.teamB), byId)}</div>`;
}

/** The columns of one bracket, or an empty string while it does not exist. */
export function bracketBody(ctx: PrintContext, stage: BracketStage): string {
    const bracket = ctx.matches.filter((m) => m.stage === stage);
    const total = knockoutRoundTotal(bracket);
    if (!total) return '';
    const byId = teamIndex(ctx.teams);
    const columns = Array.from({ length: total }, (_, i) => {
        const drawn = bracket.filter((m) => m.round === i + 1 && m.status !== 'bye').sort((a, b) => Number(Boolean(a.thirdPlace)) - Number(Boolean(b.thirdPlace)) || a.slot - b.slot);
        // A round still to be drawn keeps its empty boxes, to be filled in at the table
        const blank: ViewMatch = { _id: '', stage, round: i + 1, slot: 0, status: 'scheduled' };
        const size = 2 ** (total - i - 1);
        const ties = drawn.length ? drawn : Array.from({ length: size }, () => blank);
        return `<div class="col"><h3>${roundName(i + 1, total)}</h3><div class="ties">${ties.map((m) => tie(m, byId)).join('')}</div></div>`;
    });
    return `<div class="bracket">${columns.join('')}</div>`;
}

/** The main bracket on one landscape page, and each bracket of the losers on its own. */
export function bracketHtml(ctx: PrintContext): string {
    const sheets = ([['knockout', sideStagesOf(ctx.matches).length ? 'Quadro principal' : 'Quadro'], ...SIDE_STAGES.map((side) => [side, SIDE_LABEL[side]] as const)] as const).flatMap(([stage, title]) => {
        const body = bracketBody(ctx, stage);
        return body ? [`<section class="sheet">${header(ctx)}<h2>${title}</h2>${body}</section>`] : [];
    });
    return page(ctx, 'quadro', sheets.join('') || `<section class="sheet">${header(ctx)}<p>O quadro ainda não foi sorteado.</p></section>`, { landscape: true });
}
