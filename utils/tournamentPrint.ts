import { roundsOf, tables, formatScore, type ViewMatch, type ViewTeam, type ViewTournament } from './tournamentView';
import { qrSvg, shortUrl } from './qr';

/**
 * Printable sheets for the day: one page per round to stick on the wall and
 * write the scores on, the table, and the team list with payments. Plain HTML
 * handed to the browser's print dialog ("Guardar como PDF" works too).
 */

export interface PrintBrand {
    siteName: string;
    logoUrl?: string;
    /** Hex colour for headings and rules; defaults to a neutral blue. */
    color?: string;
}

export interface PrintContext {
    brand: PrintBrand;
    title: string;
    when: string;
    tournament: ViewTournament & { feePerPlayer?: number; teamSize: number };
    teams: ViewTeam[];
    matches: ViewMatch[];
    /** Absolute link to the live page; printed as a QR code when the page is public. */
    liveUrl?: string;
}

const escape = (value: string) => value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const HEX = /^#[0-9a-f]{6}$/i;

function page(ctx: PrintContext, docTitle: string, body: string): string {
    const color = ctx.brand.color && HEX.test(ctx.brand.color) ? ctx.brand.color : '#1d4ed8';
    return `<!doctype html><html lang="pt-PT"><head><meta charset="utf-8"><title>${escape(`${ctx.title} — ${docTitle}`)}</title>
<style>
:root{--c:${color}}
*{box-sizing:border-box}body{font:13px/1.45 system-ui,'Segoe UI',sans-serif;margin:0;color:#111}
.sheet{padding:14mm 12mm;page-break-after:always}.sheet:last-child{page-break-after:auto}
header{display:flex;align-items:center;gap:14px;border-bottom:3px solid var(--c);padding-bottom:10px;margin-bottom:14px}
.logo{height:46px;width:auto}.org{font-size:12px;color:#555;text-transform:uppercase;letter-spacing:.06em}
h1{font-size:20px;margin:2px 0 0;color:#111}h2{font-size:22px;text-align:center;margin:6px 0 14px;color:var(--c);text-transform:uppercase;letter-spacing:.04em}
.meta{margin-left:auto;text-align:right;font-size:11px;color:#555}
.grid{display:grid;grid-template-columns:1fr 1fr;gap:10px}
.match{border:2px solid #9db3e0;border-radius:8px;padding:10px 12px;break-inside:avoid}
.match .top{display:flex;justify-content:space-between;font-size:11px;color:#555;text-transform:uppercase;letter-spacing:.05em}
.side{display:flex;align-items:center;gap:10px;margin-top:8px}.code{font:700 22px/1 system-ui;min-width:36px;color:var(--c)}
.name{flex:1;font-weight:600}.players{display:block;font-weight:400;font-size:11px;color:#555}
.box{width:70px;height:34px;border:1.5px solid #333;border-radius:6px;text-align:center;font:700 18px/32px system-ui}
.vs{text-align:center;color:#999;font-size:11px;margin:2px 0}
.rest{margin-top:12px;padding:8px 10px;background:#f4f6fb;border-radius:6px}
.legend{margin-top:14px;display:flex;gap:10px;font-size:11px}.legend span{border:1.5px solid #333;padding:4px 10px;border-radius:4px}
.yellow{background:#fff59d}.green{background:#c8e6c9}
table{border-collapse:collapse;width:100%}th,td{border:1px solid #bbb;padding:6px 8px;text-align:left}
th{background:#f2f4f8;font-size:11px;text-transform:uppercase;letter-spacing:.05em}td.n{text-align:right;font-variant-numeric:tabular-nums}
tr.top3 td{font-weight:700}caption{text-align:left;font-weight:700;padding:8px 0;color:var(--c)}
footer{margin-top:16px;font-size:10px;color:#777;text-align:center}
.live{margin-top:14px;display:flex;align-items:center;gap:12px;border:1.5px dashed #bbb;border-radius:8px;padding:8px 12px;break-inside:avoid}
.live svg{width:26mm;height:26mm;flex:none}.live b{display:block;font-size:14px;color:var(--c)}.live .url{font-size:11px;color:#555;word-break:break-all}
@media print{.sheet{padding:10mm}}
</style></head><body>${body}</body></html>`;
}

/** Repeated on every sheet, so a page found on the floor still says what it is. */
function header(ctx: PrintContext): string {
    const logo = ctx.brand.logoUrl ? `<img src="${escape(ctx.brand.logoUrl)}" alt="" class="logo">` : '';
    return `<header>${logo}<div><div class="org">${escape(ctx.brand.siteName)}</div><h1>${escape(ctx.title)}</h1></div><div class="meta">${escape(ctx.when)}</div></header>`;
}

const teamCell = (team: ViewTeam | undefined, score?: number) => team
    ? `<div class="side"><span class="code">${escape(team.code)}</span><span class="name">${escape(team.name)}<span class="players">${escape(team.players.join(' · '))}</span></span><span class="box">${score === undefined ? '' : escape(formatScore(score))}</span></div>`
    : `<div class="side"><span class="code">?</span><span class="name">A definir</span><span class="box"></span></div>`;

/** "Follow it on your phone": a QR code to the live page, on every round sheet on the wall. */
function liveBox(ctx: PrintContext): string {
    if (!ctx.liveUrl) return '';
    return `<div class="live">${qrSvg(ctx.liveUrl, 'Código QR da classificação ao vivo')}<div><b>Classificação ao vivo no telemóvel</b>Aponte a câmara do telemóvel ao código, ou abra <span class="url">${escape(shortUrl(ctx.liveUrl))}</span></div></div>`;
}

/** One page per round: match boxes with empty score boxes, who rests, and the wall-chart legend. */
export function roundSheetsHtml(ctx: PrintContext): string {
    const byId = new Map(ctx.teams.map((t) => [t._id, t]));
    const rounds = roundsOf(ctx.matches, ctx.teams);
    const sheets = rounds.map((round) => {
        const boxes = round.matches.map((m) => `<div class="match"><div class="top"><span>${m.table ? `Mesa ${m.table}` : '&nbsp;'}</span><span>${m.group ? `Grupo ${escape(m.group)}` : m.thirdPlace ? '3.º e 4.º lugar' : ''}</span></div>${teamCell(m.teamA ? byId.get(m.teamA) : undefined, m.scoreA)}<div class="vs">contra</div>${teamCell(m.teamB ? byId.get(m.teamB) : undefined, m.scoreB)}</div>`).join('');
        const rest = round.resting.length ? `<div class="rest"><b>Folga:</b> ${round.resting.map((t) => `${escape(t.code)} ${escape(t.name)}`).join(', ')}</div>` : '';
        const total = ctx.tournament.scoring.fixedTotal ? `<div class="rest">Cada encontro soma <b>${ctx.tournament.scoring.fixedTotal}</b> ${escape(ctx.tournament.scoreLabel.toLowerCase())}${ctx.tournament.gamesPerMatch ? ` (${ctx.tournament.gamesPerMatch} jogos × 120)` : ''}.</div>` : '';
        return `<section class="sheet">${header(ctx)}<h2>${escape(round.label)}</h2><div class="grid">${boxes}</div>${rest}${total}<div class="legend">Legenda: <span class="yellow">Jogo adiado</span><span class="green">Jogo em atraso</span></div>${liveBox(ctx)}</section>`;
    });
    return page(ctx, 'jornadas', sheets.join('') || `<section class="sheet">${header(ctx)}<p>Ainda não há jogos sorteados.</p></section>`);
}

/** The table(s) as they stand, with the print time so an old sheet is recognisable. */
export function standingsHtml(ctx: PrintContext, printedAt: string): string {
    const byId = new Map(ctx.teams.map((t) => [t._id, t]));
    const scored = ctx.tournament.scoring.rankBy === 'scored';
    const body = tables(ctx.tournament, ctx.teams, ctx.matches).map((t) => {
        const started = t.rows.some((r) => r.played > 0);
        const rows = t.rows.map((r) => `<tr class="${started && r.played > 0 && r.rank <= 3 ? 'top3' : ''}"><td class="n">${started ? r.rank : '–'}</td><td>${escape(byId.get(r.teamId)?.code ?? '')}</td><td>${escape(r.name)}${r.withdrawn ? ' (desistiu)' : ''}</td><td class="n">${r.played}</td><td class="n">${r.won}</td><td class="n">${r.drawn}</td><td class="n">${r.lost}</td><td class="n">${r.scored}</td><td class="n">${r.conceded}</td><td class="n">${r.diff > 0 ? '+' : ''}${r.diff}</td>${scored ? '' : `<td class="n"><b>${r.points}</b></td>`}</tr>`).join('');
        return `<table>${t.group ? `<caption>Grupo ${escape(t.group)}</caption>` : ''}<thead><tr><th>#</th><th></th><th>Equipa</th><th>J</th><th>V</th><th>E</th><th>D</th><th>${escape(ctx.tournament.scoreLabel)}</th><th>Sofridos</th><th>Dif.</th>${scored ? '' : '<th>Pts</th>'}</tr></thead><tbody>${rows}</tbody></table>`;
    }).join('<br>');
    return page(ctx, 'classificação', `<section class="sheet">${header(ctx)}<h2>Classificação</h2>${body}<footer>Impressa em ${escape(printedAt)}</footer></section>`);
}

/** Team list for the registration desk: who paid, how much, a phone to call. */
export function teamsHtml(ctx: PrintContext): string {
    const fee = ctx.tournament.feePerPlayer ?? 0;
    const money = (v: number) => v.toLocaleString('pt-PT', { style: 'currency', currency: 'EUR' });
    const rows = ctx.teams.map((t) => `<tr><td><b>${escape(t.code)}</b></td><td>${escape(t.name)}</td><td>${escape(t.players.join(', '))}</td><td>${escape(t.phone ?? '')}</td><td class="n">${fee ? money(fee * Math.max(ctx.tournament.teamSize, t.players.length, 1)) : ''}</td><td>${t.withdrawn ? 'Desistiu' : t.paid ? '✔ Paga' : '☐'}</td></tr>`).join('');
    const paid = ctx.teams.filter((t) => t.paid).reduce((s, t) => s + fee * Math.max(ctx.tournament.teamSize, t.players.length, 1), 0);
    return page(ctx, 'equipas', `<section class="sheet">${header(ctx)}<h2>Equipas e pagamentos</h2><table><thead><tr><th></th><th>Equipa</th><th>Jogadores</th><th>Telemóvel</th><th>Valor</th><th>Pago</th></tr></thead><tbody>${rows}</tbody></table>${fee ? `<p class="rest">Recebido: <b>${money(paid)}</b> · ${ctx.teams.filter((t) => t.paid).length} de ${ctx.teams.filter((t) => !t.withdrawn).length} equipas pagas</p>` : ''}</section>`);
}
