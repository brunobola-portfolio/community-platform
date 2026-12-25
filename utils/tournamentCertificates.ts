import { finalPlacings } from '../convex/lib/tournament/placings';
import { SIDE_LABEL, type SideStage } from '../convex/lib/tournament/rules';
import { brandColor, escapeHtml, type PrintContext } from './tournamentPrintPage';
import { sideResults, type ViewTeam } from './tournamentView';

/**
 * Certificates to hand out at the prize-giving: A4 landscape, in the
 * association's colour, one per player or one per team.
 */

export interface CertificateOptions {
    kind: 'participation' | 'podium';
    per: 'team' | 'player';
}

export interface Certificate {
    name: string;
    /** Under the name: the players of a team, or the team of a player, and the club. */
    detail: string;
    /** 1, 2 or 3 on a podium certificate. */
    place?: number;
    /** The place is one of the consolation or of the complementary. */
    side?: SideStage;
}

const joined = (parts: (string | undefined)[]) => parts.filter(Boolean).join(' · ');

function forTeam(team: ViewTeam, per: CertificateOptions['per'], prize: Pick<Certificate, 'place' | 'side'>): Certificate[] {
    const players = team.players.map((p) => p.trim()).filter(Boolean);
    if (per === 'team' || !players.length) {
        // In individual games the team is the player: do not print the same name twice
        const others = players.length === 1 && players[0] === team.name ? undefined : players.join(', ');
        return [{ name: team.name, detail: joined([others, team.club]), ...prize }];
    }
    const teamLine = players.length > 1 || players[0] !== team.name ? `Equipa ${team.name.replace(/^Equipa /, '')}` : undefined;
    return players.map((name) => ({ name, detail: joined([players.length > 1 ? teamLine : undefined, team.club]), ...prize }));
}

/** Who gets one, in the order they are printed; a podium needs a finished tournament. */
export function certificatesFor(ctx: Pick<PrintContext, 'tournament' | 'teams' | 'matches'>, { kind, per }: CertificateOptions): Certificate[] {
    const { tournament, teams, matches } = ctx;
    if (kind === 'participation') return teams.filter((t) => !t.withdrawn).flatMap((t) => forTeam(t, per, {}));
    const byId = new Map(teams.map((t) => [t._id, t]));
    const podium = finalPlacings(tournament, teams, matches).filter((p) => p.place <= 3).flatMap(({ teamId, place }) => {
        const team = byId.get(teamId);
        return team ? forTeam(team, per, { place }) : [];
    });
    if (tournament.status !== 'finished') return podium;
    const sides = sideResults(teams, matches).flatMap(({ stage, places }) => places.filter((p) => p.place <= 3).flatMap(({ team, place }) => forTeam(team, per, { place, side: stage })));
    return [...podium, ...sides];
}

const MEDAL: Record<number, [string, string]> = { 1: ['#f5c542', '#8a6410'], 2: ['#cfd6de', '#5b6672'], 3: ['#dd9a5b', '#7a4413'] };

function medal(place: number): string {
    const [fill, ink] = MEDAL[place];
    return `<svg class="medal" viewBox="0 0 100 130" role="img" aria-label="${place}.º lugar"><path d="M28 78 16 128l20-10 14 12V84zM72 78l12 50-20-10-14 12V84z" fill="var(--c)"/><circle cx="50" cy="48" r="44" fill="${fill}" stroke="${ink}" stroke-width="3"/><circle cx="50" cy="48" r="35" fill="none" stroke="${ink}" stroke-width="1.5"/><text x="50" y="62" text-anchor="middle" font-family="Georgia,serif" font-weight="700" font-size="40" fill="${ink}">${place}.º</text></svg>`;
}

/** "6 de junho de 2026 · Sede": the certificate stays on a wall for years. */
function certificateDate(ctx: PrintContext): string {
    const date = new Date(ctx.date ?? '');
    if (Number.isNaN(date.getTime())) return ctx.when;
    return joined([date.toLocaleDateString('pt-PT', { day: 'numeric', month: 'long', year: 'numeric' }), ctx.location]);
}

/** Long names of three players, or of a team, step down instead of running off the page. */
const nameSize = (name: string) => (name.length > 44 ? 'xs' : name.length > 28 ? 'sm' : 'lg');

function sheet(ctx: PrintContext, c: Certificate): string {
    const logo = ctx.brand.logoUrl ? `<img class="logo" src="${escapeHtml(ctx.brand.logoUrl)}" alt="">` : '';
    const side = c.side ? ` da ${SIDE_LABEL[c.side].toLowerCase()}` : '';
    const heading = !c.place ? 'Certificado de participação' : side ? `Diploma${side}` : 'Diploma de honra';
    const deed = c.place ? `pelo <b>${c.place}.º lugar${side}</b> em` : 'pela participação em';
    return `<section class="cert"><div class="frame"><div class="brand">${logo}<span>${escapeHtml(ctx.brand.siteName)}</span></div>${c.place ? medal(c.place) : ''}<h1>${heading}</h1><p class="to">Atribuído a</p><p class="who ${nameSize(c.name)}">${escapeHtml(c.name)}</p>${c.detail ? `<p class="detail">${escapeHtml(c.detail)}</p>` : ''}<p class="deed">${deed}</p><p class="event">${escapeHtml(ctx.title)}</p><p class="when">${escapeHtml(certificateDate(ctx))}</p><div class="sign"><span>A Direção</span><span>A organização</span></div></div></section>`;
}

const STYLE = `
@page{size:A4 landscape;margin:0}
*{box-sizing:border-box;-webkit-print-color-adjust:exact;print-color-adjust:exact}
body{margin:0;color:#1b1f27;font-family:Georgia,'Times New Roman',serif}
.cert{width:297mm;height:209.5mm;padding:9mm;page-break-after:always;overflow:hidden;border-top:5mm solid var(--c)}.cert:last-child{page-break-after:auto}
.frame{height:100%;position:relative;border:1.2mm solid var(--c);outline:.3mm solid var(--c);outline-offset:-2.6mm;border-radius:2mm;padding:11mm 20mm 34mm;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center}
.brand{display:flex;align-items:center;gap:5mm;font:600 13pt system-ui,'Segoe UI',sans-serif;letter-spacing:.06em;text-transform:uppercase;color:#4a5261}
.logo{height:20mm;width:auto;max-width:60mm;object-fit:contain}
.medal{position:absolute;right:15mm;top:11mm;height:40mm}
h1{margin:7mm 0 0;font-size:38pt;line-height:1.1;color:var(--c);font-weight:700}
p{margin:0}.to,.deed{margin-top:6mm;font-size:14pt;color:#4a5261}
.who{margin-top:2mm;font-weight:700;line-height:1.15;border-bottom:.4mm solid var(--c);padding:0 12mm 2mm;max-width:100%}
.who.lg{font-size:40pt}.who.sm{font-size:29pt}.who.xs{font-size:21pt}
.detail{margin-top:3mm;font-size:14pt;color:#333b48}
.deed b{color:#1b1f27}.event{margin-top:1.5mm;font-size:23pt;font-weight:700}
.when{margin-top:2mm;font-size:13pt;color:#4a5261}
.sign{position:absolute;left:30mm;right:30mm;bottom:12mm;display:flex;justify-content:space-between;font:11pt system-ui,'Segoe UI',sans-serif;color:#4a5261}
.sign span{width:75mm;border-top:.3mm solid #7a8291;padding-top:2mm}
@media screen{body{background:#e6e8ec;padding:16px}.cert{background:#fff;margin:0 auto 16px;box-shadow:0 2px 14px #0002}}`;

/** One landscape page per certificate, ready for the print dialog. */
export function certificatesHtml(ctx: PrintContext, options: CertificateOptions): string {
    const sheets = certificatesFor(ctx, options).map((c) => sheet(ctx, c)).join('');
    return `<!doctype html><html lang="pt-PT"><head><meta charset="utf-8"><title>${escapeHtml(`${ctx.title} — certificados`)}</title><style>:root{--c:${brandColor(ctx.brand)}}${STYLE}</style></head><body>${sheets}</body></html>`;
}
