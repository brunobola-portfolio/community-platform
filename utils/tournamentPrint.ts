import { poolName, BARRAGE_TEXT, MAIN_PLACES_NOTE, courtNoun, exemptText, orderText, tableProps, tableTitle, teamSubtitle } from './tournamentText';
import { matchTarget } from '../convex/lib/tournament/rules';
import type { StandingRow } from '../convex/lib/tournament/standings';
import { bracketBody } from './tournamentPrintBracket';
import { escapeHtml as escape, header, page, type PrintContext } from './tournamentPrintPage';
import { qrSvg, shortUrl } from './qr';
import { howToPlay } from './tournamentHowTo';
import { finalTable, formatScore, partlyPaid, roundsOf, sideResults, sideStagesOf, tables, teamIndex, teamMoney, type PodiumPlace, type RoundView, type ViewMatch, type ViewTeam } from './tournamentView';

/**
 * Printable sheets for the day: one page per round to stick on the wall and
 * write the scores on, the table, and the team list with payments. Plain HTML
 * handed to the browser's print dialog ("Guardar como PDF" works too).
 */

export type { PrintBrand, PrintContext } from './tournamentPrintPage';
export { bracketHtml } from './tournamentPrintBracket';

const teamCell = (team: ViewTeam | undefined, score?: number) => team
    ? `<div class="side"><span class="code">${escape(team.code)}</span><span class="name">${escape(team.name)}<span class="players">${escape(teamSubtitle(team))}</span></span><span class="box">${score === undefined ? '' : escape(formatScore(score))}</span></div>`
    : `<div class="side"><span class="code">?</span><span class="name">A definir</span><span class="box"></span></div>`;

/** "Follow it on your phone": a QR code to the live page, on every round sheet on the wall. */
function liveBox(ctx: PrintContext): string {
    if (!ctx.liveUrl) return '';
    return `<div class="live">${qrSvg(ctx.liveUrl, 'Código QR da classificação ao vivo')}<div><b>Classificação ao vivo no telemóvel</b>Aponte a câmara do telemóvel ao código, ou abra <span class="url">${escape(shortUrl(ctx.liveUrl))}</span></div></div>`;
}

/** The rule people argue about, printed under the matches it applies to. */
function scoreNote({ tournament }: PrintContext, round: RoundView): string {
    const { fixedTotal } = tournament.scoring;
    if (fixedTotal) return `<div class="rest">Cada encontro soma <b>${fixedTotal}</b> ${escape(tournament.scoreLabel.toLowerCase())}${tournament.gamesPerMatch ? ` (${tournament.gamesPerMatch} jogos × 120)` : ''}.</div>`;
    const target = matchTarget(tournament.scoring, round);
    if (!target) return '';
    return `<div class="rest">Jogos até aos <b>${target}</b> pontos${tournament.timeLimitMinutes ? `, com limite de <b>${tournament.timeLimitMinutes} minutos</b>` : ''}.</div>`;
}

function matchBox(ctx: PrintContext, m: ViewMatch, byId: Map<string, ViewTeam>): string {
    const court = courtNoun(ctx.tournament).one;
    // Courts handed out on the day: leave the number to be written by hand
    const place = m.table ? `${court} ${m.table}` : ctx.tournament.freeTables ? `${court} ____` : '&nbsp;';
    const tag = m.group ? escape(poolName(ctx.tournament, m.group)) : m.thirdPlace ? '3.º e 4.º lugar' : '';
    return `<div class="match"><div class="top"><span>${place}</span><span>${tag}</span></div>${teamCell(m.teamA ? byId.get(m.teamA) : undefined, m.scoreA)}<div class="vs">contra</div>${teamCell(m.teamB ? byId.get(m.teamB) : undefined, m.scoreB)}</div>`;
}

/** One page per round: match boxes with empty score boxes, who rests, and the wall-chart legend. */
export function roundSheetsHtml(ctx: PrintContext): string {
    const byId = teamIndex(ctx.teams);
    const sheets = roundsOf(ctx.matches, ctx.teams, ctx.tournament).map((round) => {
        const boxes = round.matches.map((m) => matchBox(ctx, m, byId)).join('');
        const rest = round.resting.length ? `<div class="rest"><b>Folga:</b> ${round.resting.map((t) => `${escape(t.code)} ${escape(t.name)}`).join(', ')}</div>` : '';
        const exempt = round.exempt.length ? `<div class="rest">${escape(exemptText(ctx.tournament, round))}</div>` : '';
        return `<section class="sheet">${header(ctx)}<h2>${escape(round.label)}</h2><div class="grid">${boxes}</div>${rest}${exempt}${scoreNote(ctx, round)}<div class="legend">Legenda: <span class="yellow">Jogo adiado</span><span class="green">Jogo em atraso</span></div>${liveBox(ctx)}</section>`;
    });
    return page(ctx, 'jornadas', sheets.join('') || `<section class="sheet">${header(ctx)}<p>Ainda não há jogos sorteados.</p></section>`);
}

function standingRow(row: StandingRow, ctx: PrintContext, code: string, started: boolean): string {
    const { rankBy, winsOnly, extra } = tableProps(ctx.tournament);
    const n = (value: string | number) => `<td class="n">${value}</td>`;
    const notes = `${row.withdrawn ? ' (desistiu)' : ''}${row.byes ? ` <span class="off">(isento ${row.byes === 1 ? '1 vez' : `${row.byes} vezes`})</span>` : ''}`;
    return `<tr class="${started && row.played > 0 && row.rank <= 3 ? 'top3' : ''}">${n(started ? row.rank : '–')}<td>${escape(code)}</td><td>${escape(row.name)}${notes}</td>`
        + n(row.played) + n(winsOnly ? `<b>${row.won}</b>` : row.won) + (winsOnly ? '' : n(row.drawn)) + n(row.lost) + n(row.scored) + n(row.conceded) + n(`${row.diff > 0 ? '+' : ''}${row.diff}`)
        + extra.map((c) => n(c.value(row))).join('') + (rankBy === 'scored' || winsOnly ? '' : n(`<b>${row.points}</b>`)) + '</tr>';
}

function placesTable(caption: string, places: PodiumPlace[]): string {
    const rows = places.map(({ team, place }) => `<tr class="${place <= 3 ? 'top3' : ''}"><td class="n">${place}.º</td><td>${escape(team.code)}</td><td>${escape(team.name)}</td><td>${escape(teamSubtitle(team))}</td></tr>`).join('');
    return rows && `<table><caption>${escape(caption)}</caption><thead><tr><th>#</th><th></th><th>Equipa</th><th></th></tr></thead><tbody>${rows}</tbody></table>`;
}

/** Final places once the tournament is over and a bracket had a say in them, then those of the consolation and the complementary. */
const placingsTables = ({ tournament, teams, matches }: PrintContext): string[] => [
    placesTable('Classificação final', finalTable(tournament, teams, matches)),
    sideStagesOf(matches).length && tournament.status === 'finished' ? `<p class="note">${MAIN_PLACES_NOTE}</p>` : '',
    ...sideResults(teams, matches).map(({ label, places }) => placesTable(label, places)),
].filter(Boolean);

/** The table(s) as they stand, with the print time so an old sheet is recognisable. */
export function standingsHtml(ctx: PrintContext, printedAt: string): string {
    const byId = teamIndex(ctx.teams);
    const { rankBy, winsOnly, extra } = tableProps(ctx.tournament);
    const barrage = ctx.tournament.format === 'groups' && ctx.tournament.groupMode === 'barrage';
    const tail = rankBy === 'scored' || winsOnly ? '' : '<th>Pts</th>';
    const heads = `<th>#</th><th></th><th>Equipa</th><th>J</th><th>V</th>${winsOnly ? '' : '<th>E</th>'}<th>D</th><th>${escape(ctx.tournament.scoreLabel)}</th><th>Sofridos</th><th>Dif.</th>${extra.map((c) => `<th>${escape(c.short)}</th>`).join('')}${tail}`;
    const shown = ctx.tournament.format === 'knockout' ? [] : tables(ctx.tournament, ctx.teams, ctx.matches);
    const final = placingsTables(ctx);
    // Next to a bracket, a table without a name would read as a second, different classification
    const bracket = ctx.matches.some((m) => m.stage === 'knockout');
    const caption = (group?: string) => group ? `<caption>${escape(poolName(ctx.tournament, group))}</caption>` : bracket ? `<caption>${tableTitle(ctx.tournament, ctx.matches)}</caption>` : '';
    const parts = shown.map((t) => {
        const started = t.rows.some((r) => r.played > 0);
        const rows = t.rows.map((r) => standingRow(r, ctx, byId.get(r.teamId)?.code ?? '', started)).join('');
        return `<table>${caption(t.group)}<thead><tr>${heads}</tr></thead><tbody>${rows}</tbody></table>`;
    });
    parts.unshift(...final);
    if (ctx.tournament.format === 'knockout' && !final.length) parts.push(bracketBody(ctx, 'knockout') || '<p>Ainda não há jogos sorteados.</p>');
    // Older tournaments print as they always did; the order is spelled out where the board chose it
    const order = shown.length && ctx.tournament.scoring.tieBreaks ? `<p class="note">${escape(barrage ? BARRAGE_TEXT : orderText(ctx.tournament.scoring))}</p>` : '';
    return page(ctx, 'classificação', `<section class="sheet">${header(ctx)}<h2>Classificação</h2>${parts.join('<br>')}${order}<footer>Impressa em ${escape(printedAt)}</footer></section>`);
}

/** Up to this many parts still fit one A4 page in type that reads from across the room. */
const WALL_PARTS = 7;

/** "Como se joga" for the wall: up before the draw, so nobody argues about who goes where. */
export function howToHtml(ctx: PrintContext): string {
    const parts = howToPlay(ctx.tournament);
    const steps = parts.map(({ title, text }) => `<div class="how"><b>${escape(title)}</b><p>${escape(text)}</p></div>`).join('');
    return page(ctx, 'como se joga', `<section class="sheet${parts.length <= WALL_PARTS ? ' wall' : ''}">${header(ctx)}<h2>Como se joga</h2>${steps}${liveBox(ctx)}</section>`);
}

/** Team list for the registration desk: who paid, how much, a phone to call. */
export function teamsHtml(ctx: PrintContext): string {
    const fee = ctx.tournament.feePerPlayer ?? 0;
    const money = (v: number) => v.toLocaleString('pt-PT', { style: 'currency', currency: 'EUR' });
    const clubs = ctx.teams.some((t) => t.club);
    const rows = ctx.teams.map((t) => `<tr><td><b>${escape(t.code)}</b></td><td>${escape(t.name)}</td><td>${escape(t.players.join(', '))}</td>${clubs ? `<td>${escape(t.club ?? '')}</td>` : ''}<td>${escape(t.phone ?? '')}</td><td class="n">${fee ? money(teamMoney(t, ctx.tournament, Boolean(ctx.onePerson)).owed) : ''}</td><td>${t.withdrawn ? 'Desistiu' : t.paid ? '✔ Paga' : partlyPaid(t).length ? `☐ Falta ${escape(partlyPaid(t).join(', '))}` : '☐'}</td></tr>`).join('');
    const paid = ctx.teams.reduce((sum, t) => sum + teamMoney(t, ctx.tournament, Boolean(ctx.onePerson)).paid, 0);
    return page(ctx, 'equipas', `<section class="sheet">${header(ctx)}<h2>Equipas e pagamentos</h2><table><thead><tr><th></th><th>Equipa</th><th>Jogadores</th>${clubs ? '<th>Clube</th>' : ''}<th>Telemóvel</th><th>Valor</th><th>Pago</th></tr></thead><tbody>${rows}</tbody></table>${fee ? `<p class="rest">Recebido: <b>${money(paid)}</b> · ${ctx.teams.filter((t) => t.paid && !t.withdrawn).length} de ${ctx.teams.filter((t) => !t.withdrawn).length} equipas pagas</p>` : ''}</section>`);
}
