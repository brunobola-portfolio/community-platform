import type { ViewMatch, ViewTeam, ViewTournament } from './tournamentView';

/** The sheet every tournament printout is written on: brand, header, styles and the print window. */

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
    /** ISO date and place of the event, for what people keep: a certificate needs the year, not the hour. */
    date?: string;
    location?: string;
    tournament: ViewTournament & { feePerPlayer?: number; teamSize: number };
    /** The event takes people one by one, so somebody alone pays for one. */
    onePerson?: boolean;
    teams: ViewTeam[];
    matches: ViewMatch[];
    /** Absolute link to the live page; printed as a QR code when the page is public. */
    liveUrl?: string;
}

export const escapeHtml = (value: string) => value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const HEX = /^#[0-9a-f]{6}$/i;

/** The association's colour, or a neutral blue when it is missing or not a plain hex. */
export const brandColor = (brand: PrintBrand) => (brand.color && HEX.test(brand.color) ? brand.color : '#1d4ed8');

export interface PageOptions { landscape?: boolean }

export function page(ctx: PrintContext, docTitle: string, body: string, { landscape = false }: PageOptions = {}): string {
    return `<!doctype html><html lang="pt-PT"><head><meta charset="utf-8"><title>${escapeHtml(`${ctx.title} — ${docTitle}`)}</title>
<style>
:root{--c:${brandColor(ctx.brand)}}${landscape ? '@page{size:A4 landscape}' : ''}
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
.how{margin:0 0 14px;padding:10px 14px;border-left:4px solid var(--c);background:#f4f6fb;border-radius:0 8px 8px 0;break-inside:avoid}.how b{font-size:18px;color:var(--c)}.how p{margin:4px 0 0;font-size:16px;line-height:1.45}
.wall .how{margin-bottom:20px;padding:16px 22px;border-left-width:7px}.wall .how b{font-size:27px}.wall .how p{margin-top:6px;font-size:22px;line-height:1.4}.wall h2{font-size:34px;margin-bottom:22px}
.note{font-size:11px;color:#555;margin:8px 0}.off{color:#777;font-weight:400}
.bracket{display:flex;gap:10px;min-height:${landscape ? '118mm' : '90mm'}}.col{flex:1;min-width:0;display:flex;flex-direction:column}.ties{flex:1;display:flex;flex-direction:column;justify-content:space-around;gap:6px}
.col h3{font-size:11px;text-align:center;text-transform:uppercase;letter-spacing:.05em;color:var(--c);margin:0 0 4px}
.tie{border:1.5px solid #9db3e0;border-radius:6px;break-inside:avoid;font-size:11px}.tie small{display:block;padding:2px 6px;color:#555;border-bottom:1px solid #dde}
.tie div{display:flex;gap:6px;padding:4px 6px}.tie div+div{border-top:1px solid #dde}.tie span{flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.tie .w{font-weight:700}
@media print{.sheet{padding:10mm}}
</style></head><body>${body}</body></html>`;
}

/** Repeated on every sheet, so a page found on the floor still says what it is. */
export function header(ctx: PrintContext): string {
    const logo = ctx.brand.logoUrl ? `<img src="${escapeHtml(ctx.brand.logoUrl)}" alt="" class="logo">` : '';
    return `<header>${logo}<div><div class="org">${escapeHtml(ctx.brand.siteName)}</div><h1>${escapeHtml(ctx.title)}</h1></div><div class="meta">${escapeHtml(ctx.when)}</div></header>`;
}

/**
 * Opens the page and the print dialog once its images are in, so a slow logo is
 * not left out of the paper; false when the browser blocked the window.
 */
export function printPage(html: string): boolean {
    const win = window.open('', '_blank');
    if (!win) return false;
    win.document.open();
    win.document.write(html);
    win.document.close();
    const waiting = [...win.document.images].filter((img) => !img.complete);
    const loaded = Promise.all(waiting.map((img) => new Promise((done) => { img.onload = done; img.onerror = done; })));
    const timeout = new Promise((done) => { window.setTimeout(done, 3000); });
    void Promise.race([loaded, timeout]).then(() => { win.focus(); win.print(); });
    return true;
}
