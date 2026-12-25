import { qrShape, shortUrl } from './qr';
import { priceLabel } from './raffleView';
import type { PrintBrand } from './tournamentPrint';

/**
 * Paper for whoever sells: tickets with a stub to keep, and the record sheet
 * where the seller writes who bought each number. Plain HTML for the
 * browser's print dialog, like the tournament sheets.
 */

/** More than this in one window and a phone gives up before the printer starts. */
export const MAX_PRINT = 500;
const TICKETS_PER_PAGE = 7;
const LINES_PER_PAGE = 25;

export interface RafflePrintContext {
    brand: PrintBrand;
    title: string;
    when: string;
    prizes: string[];
    ticketPrice: number;
    permitReference?: string;
    /** Absolute link to the public page, printed as a QR code. */
    url: string;
    from: number;
    to: number;
    /** Numbers already sold: printed marked as such, so nobody sells them twice. */
    sold?: readonly number[];
}

const escape = (value: string) => value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const HEX = /^#[0-9a-f]{6}$/i;

const numbersOf = (ctx: RafflePrintContext) =>
    Array.from({ length: Math.max(0, Math.min(ctx.to - ctx.from + 1, MAX_PRINT)) }, (_, i) => ctx.from + i);

const inPages = <T,>(items: T[], size: number): T[][] =>
    Array.from({ length: Math.ceil(items.length / size) }, (_, i) => items.slice(i * size, (i + 1) * size));

function page(ctx: RafflePrintContext, docTitle: string, body: string): string {
    const color = ctx.brand.color && HEX.test(ctx.brand.color) ? ctx.brand.color : '#1d4ed8';
    return `<!doctype html><html lang="pt-PT"><head><meta charset="utf-8"><title>${escape(`${ctx.title} — ${docTitle}`)}</title>
<style>
:root{--c:${color}}
@page{size:A4;margin:9mm}
*{box-sizing:border-box}body{font:11px/1.35 system-ui,'Segoe UI',sans-serif;margin:0;color:#111;-webkit-print-color-adjust:exact;print-color-adjust:exact}
.sheet{page-break-after:always}.sheet:last-child{page-break-after:auto}
.ticket{display:flex;height:39mm;border:1px dashed #888;border-top:0;break-inside:avoid}.ticket:first-child{border-top:1px dashed #888}
.stub{width:58mm;padding:3mm 4mm;border-right:1px dashed #888;display:flex;flex-direction:column;justify-content:space-between}
.line{border-bottom:1px solid #999;height:6.5mm;color:#666;font-size:9px}
.main{flex:1;min-width:0;padding:3mm 4mm;display:flex;gap:4mm;border-left:2.5mm solid var(--c)}
.text{flex:1;min-width:0;display:flex;flex-direction:column}
.org{font-size:9px;color:#555;text-transform:uppercase;letter-spacing:.06em}
.title{font-size:15px;font-weight:700;line-height:1.15;max-height:2.3em;overflow:hidden}
.prizes{margin-top:1mm;max-height:4.1em;overflow:hidden}
.foot{margin-top:auto;font-size:9px;color:#444}
.num{font-weight:800;font-variant-numeric:tabular-nums;color:var(--c);line-height:1}
.sold{font-weight:800;color:#b91c1c;letter-spacing:.06em}.ticket.taken .main{opacity:.45}
.stub .num{font-size:20px}.side{width:30mm;text-align:center;flex:none}.side .num{font-size:26px}.side svg{width:20mm;height:20mm}
header{display:flex;align-items:center;gap:12px;border-bottom:3px solid var(--c);padding-bottom:8px;margin-bottom:8px}
.logo{height:40px;width:auto}h1{font-size:18px;margin:2px 0 0}.meta{margin-left:auto;text-align:right;color:#555}
.fill{display:flex;gap:18px;margin:0 0 8px}.fill span{flex:1;border-bottom:1px solid #999;padding-bottom:2px;color:#555}
table{border-collapse:collapse;width:100%}th,td{border:1px solid #bbb;padding:0 6px;text-align:left;height:8.6mm}
th{background:#f2f4f8;font-size:10px;text-transform:uppercase;letter-spacing:.05em;height:6mm}td.n{width:18mm;font-weight:700;font-size:14px;text-align:right}
td.box{width:16mm;text-align:center;font-size:16px}.phone{width:42mm}
.defs{position:absolute}@media screen{body{padding:16px}}
</style></head><body>${body}</body></html>`;
}

/** Tickets with a stub: the buyer takes the right side, the seller keeps the name. */
export function ticketsHtml(ctx: RafflePrintContext): string {
    const qr = qrShape(ctx.url);
    // One drawing of the code, reused by every ticket: 500 copies would choke the print window
    const defs = `<svg class="defs" width="0" height="0" aria-hidden="true"><symbol id="qr" viewBox="0 0 ${qr.size} ${qr.size}"><rect width="${qr.size}" height="${qr.size}" fill="#fff"/><path d="${qr.path}" fill="#000" shape-rendering="crispEdges"/></symbol></svg>`;
    const shown = ctx.prizes.slice(0, 3).map((p, i) => `<div>${i + 1}.º ${escape(p)}</div>`).join('');
    const more = ctx.prizes.length > 3 ? `<div>e mais ${ctx.prizes.length - 3}</div>` : '';
    const foot = [ctx.when ? `Sorteio: ${ctx.when}` : '', ctx.permitReference ? `Autorização: ${ctx.permitReference}` : ''].filter(Boolean).map(escape).join(' · ');
    const sold = new Set(ctx.sold);
    const ticket = (n: number) => `<div class="ticket${sold.has(n) ? ' taken' : ''}"><div class="stub"><div><span class="org">Talão do vendedor</span><br><span class="num">N.º ${n}</span>${sold.has(n) ? ' <span class="sold">VENDIDO</span>' : ''}</div><div class="line">Nome</div><div class="line">Telemóvel</div><div class="line">Vendedor</div></div><div class="main"><div class="text"><div class="org">${escape(ctx.brand.siteName)}</div><div class="title">${escape(ctx.title)}</div><div class="prizes">${shown}${more}</div><div class="foot"><b>${escape(priceLabel(ctx.ticketPrice))}</b>${foot ? `<br>${foot}` : ''}<br>Resultados em ${escape(shortUrl(ctx.url))}</div></div><div class="side"><div class="num">${n}</div>${sold.has(n) ? '<div class="sold">VENDIDO</div>' : ''}<svg role="img" aria-label="Código QR da página do sorteio"><use href="#qr"/></svg></div></div></div>`;
    const sheets = inPages(numbersOf(ctx), TICKETS_PER_PAGE).map((group) => `<section class="sheet">${group.map(ticket).join('')}</section>`);
    return page(ctx, 'bilhetes', defs + sheets.join(''));
}

/** One line per number to fill in by hand; the seller brings it back with the money. */
export function recordSheetHtml(ctx: RafflePrintContext): string {
    const logo = ctx.brand.logoUrl ? `<img src="${escape(ctx.brand.logoUrl)}" alt="" class="logo">` : '';
    const sold = new Set(ctx.sold);
    const pages = inPages(numbersOf(ctx), LINES_PER_PAGE);
    const header = (group: number[]) => `<header>${logo}<div><div class="org">${escape(ctx.brand.siteName)}</div><h1>${escape(ctx.title)}</h1></div><div class="meta">Números ${group[0]} a ${group[group.length - 1]}<br>${escape(priceLabel(ctx.ticketPrice))}${ctx.when ? `<br>${escape(ctx.when)}` : ''}</div></header><p class="fill"><span>Vendedor:</span><span>Entregue em:</span><span>Total recebido:</span></p>`;
    const sheets = pages.map((group) => `<section class="sheet">${header(group)}<table><thead><tr><th>N.º</th><th>Nome de quem comprou</th><th>Telemóvel</th><th>Pago</th></tr></thead><tbody>${group.map((n) => `<tr><td class="n">${n}</td><td>${sold.has(n) ? '<span class="sold">JÁ VENDIDO</span>' : ''}</td><td class="phone"></td><td class="box">${sold.has(n) ? '' : '☐'}</td></tr>`).join('')}</tbody></table></section>`);
    return page(ctx, 'folha de registo', sheets.join(''));
}
