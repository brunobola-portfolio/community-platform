import { WHITE, BLACK, type Rgb } from '../../utils/color';
import type { PromoCard } from '../../utils/promo/card';
import type { PromoDate } from '../../utils/promo/facts';
import { drawBlock, drawQr, drawRule, drawText, fillBox, fitBlock, textWidth, type BlockStyle, type Box, type Pen } from './canvas';

/** The parts every style is composed from: header, tag, date, facts, code and podium. */

export interface PromoLogo {
    image: CanvasImageSource & { width: number; height: number };
    /** A white or pale mark, which needs a dark plate instead of a white one. */
    light: boolean;
}

/** The platform's three rings, for an association with no logo of its own (same drawing as LogoMark). */
function drawRings(pen: Pen, x: number, y: number, size: number): void {
    const u = size / 64;
    pen.ctx.strokeStyle = `rgb(${pen.colors.ink.join(' ')})`;
    pen.ctx.lineWidth = 5 * u;
    for (const [cx, cy] of [[24, 26], [40, 26], [32, 40]]) {
        pen.ctx.beginPath();
        pen.ctx.arc(x + cx * u, y + cy * u, 14 * u, 0, Math.PI * 2);
        pen.ctx.stroke();
    }
}

function drawLogo(pen: Pen, logo: PromoLogo, x: number, y: number, size: number, plate: boolean): number {
    const aspect = logo.image.width / logo.image.height || 1;
    const pad = plate || logo.light ? size * 0.12 : 0;
    const h = size - pad * 2;
    const w = Math.min(h * aspect, size * 3);
    const width = w + pad * 2;
    if (pad) fillBox(pen, { x, y, w: width, h: size }, logo.light ? BLACK : WHITE, size * 0.2);
    const drawn = Math.min(h, w / aspect);
    pen.ctx.drawImage(logo.image, x + pad, y + (size - drawn) / 2, w, drawn);
    return width;
}

/** Logo and name; `plate` puts the logo on white, for dark and coloured backgrounds. */
export function drawHeader(pen: Pen, card: PromoCard, logo: PromoLogo | null, box: Box, plate: boolean): void {
    let used = box.h;
    if (logo) used = drawLogo(pen, logo, box.x, box.y, box.h, plate);
    else drawRings(pen, box.x, box.y, box.h);
    const style: BlockStyle = { face: 'body', weight: 650, size: box.h * 0.42, color: pen.colors.ink, maxLines: 2, lineHeight: 1.12 };
    const x = box.x + used + box.h * 0.26;
    const fitted = fitBlock(pen, card.siteName, box.x + box.w - x, box.h, style);
    drawBlock(pen, fitted, x, box.y + (box.h - fitted.height) / 2, style);
}

/** The occasion on a solid band; returns its height. */
export function drawTag(pen: Pen, text: string, x: number, y: number, size: number): number {
    const h = Math.round(size * 1.85);
    const pad = size * 0.72;
    const w = textWidth(pen, text, 'body', size, 700) + pad * 2;
    fillBox(pen, { x, y, w, h }, pen.colors.tag, size * 0.32);
    drawText(pen, text, x + pad, y + h / 2 + size * 0.355, { face: 'body', weight: 700, size, color: pen.colors.tagInk });
    return h;
}

const capital = (s: string) => s.charAt(0).toLocaleUpperCase('pt-PT') + s.slice(1);

/** The day as the largest figure on the image, month and hour beside it. `h` is the height of the figure. */
export function drawDate(pen: Pen, date: PromoDate, x: number, top: number, h: number, maxWidth: number): void {
    const size = h / 0.72;
    const baseline = top + h;
    drawText(pen, date.day, x - size * 0.03, baseline, { face: 'body', weight: 800, size, color: pen.colors.figure });
    const side = x + textWidth(pen, date.day, 'body', size, 800) + h * 0.16;
    const room = x + maxWidth - side;
    const month: BlockStyle = { face: 'body', weight: 700, size: h * 0.44, color: pen.colors.ink, maxLines: 1 };
    const label = `${capital(date.month)}${date.year ? ` ${date.year}` : ''}`;
    const second = [capital(date.weekday), date.time].filter(Boolean).join(', ');
    const fittedMonth = fitBlock(pen, label, room, h, month);
    const fittedSecond = fitBlock(pen, second, room, h, { ...month, size: h * 0.3, weight: 500 });
    drawText(pen, label, side, top + fittedMonth.size * 0.74, { ...month, size: fittedMonth.size });
    drawText(pen, second, side, baseline, { ...month, weight: 500, size: fittedSecond.size });
}

/** Label over value, spread over the box so the last row ends level with the code beside it. */
export function drawFacts(pen: Pen, facts: PromoCard['facts'], box: Box, size: number): void {
    if (!facts.length) return;
    const room = box.h / facts.length;
    const label = Math.min(size * 0.7, room * 0.27);
    const value: BlockStyle = { face: 'body', weight: 650, size: Math.min(size, room * 0.46), color: pen.colors.ink, maxLines: 2, lineHeight: 1.12 };
    const fit = (text: string, size: number) => fitBlock(pen, text, box.w, room - label * 1.3, { ...value, size });
    // One size for the whole list, unless a single very long value would drag it down
    const smallest = Math.min(...facts.map((fact) => fit(fact.value, value.size).size));
    const shared = Math.max(smallest, value.size * 0.75);
    const rows = facts.map((fact) => ({ fact, fitted: fit(fact.value, shared) }));
    const used = rows.reduce((sum, r) => sum + label * 1.25 + r.fitted.height, 0);
    const gap = rows.length > 1 ? Math.min((box.h - used) / (rows.length - 1), size * 0.95) : 0;
    let y = box.y + Math.max(0, box.h - used - gap * (rows.length - 1));
    for (const { fact, fitted } of rows) {
        drawText(pen, fact.label, box.x, y + label * 0.82, { face: 'body', weight: 500, size: label, color: pen.colors.muted });
        y = drawBlock(pen, fitted, box.x, y + label * 1.25, value) + gap;
    }
}

/** The code on its own white card with what it opens; returns the card's height. */
export function qrCardHeight(pen: Pen, card: PromoCard, w: number): number {
    return w + qrCaption(pen, card, w).height + w * 0.2;
}

function qrCaption(pen: Pen, card: PromoCard, w: number) {
    const style: BlockStyle = { face: 'body', weight: 700, size: w * 0.098, color: BLACK, maxLines: 2, lineHeight: 1.15, align: 'center' };
    return { style, ...fitBlock(pen, card.qrLabel, w * 0.86, w * 0.3, style) };
}

export function drawQrCard(pen: Pen, card: PromoCard, x: number, y: number, w: number, outline?: Rgb): void {
    const caption = qrCaption(pen, card, w);
    const h = qrCardHeight(pen, card, w);
    if (outline) fillBox(pen, { x: x - 2, y: y - 2, w: w + 4, h: h + 4 }, outline, w * 0.08 + 2);
    fillBox(pen, { x, y, w, h }, WHITE, w * 0.08);
    drawQr(pen, card.qrUrl, { x, y, w, h: w });
    const bottom = drawBlock(pen, caption, x + w / 2, y + w * 0.955, caption.style);
    const site = { face: 'body' as const, weight: 500, color: [71, 77, 87] as Rgb, align: 'center' as const };
    const fitted = fitBlock(pen, card.site, w * 0.88, w, { ...site, size: w * 0.09, maxLines: 1 });
    drawText(pen, card.site, x + w / 2, bottom + w * 0.11, { ...site, size: fitted.size });
}

/** First, second and third with a rule between; the winner's row is the largest. */
export function drawPodium(pen: Pen, card: PromoCard, box: Box): void {
    const shares = card.podium.map((entry) => (entry.place === 1 ? 1.3 : 1));
    const total = shares.reduce((a, b) => a + b, 0);
    const unit = Math.min(box.h / total, 210);
    let y = box.y;
    card.podium.forEach((entry, i) => {
        const h = unit * shares[i];
        if (i) drawRule(pen, box.x, y, box.w);
        const figure = Math.min(h * 0.5, 104);
        const names = { x: box.x + 104 * 1.75, w: box.w - 104 * 1.75 };
        const name: BlockStyle = { face: 'heading', size: Math.min(h * 0.4, 76), color: pen.colors.ink, maxLines: 2, lineHeight: 1.08 };
        const players: BlockStyle = { face: 'body', weight: 500, size: Math.min(h * 0.17, 32), color: pen.colors.muted, maxLines: 2 };
        const second = entry.players.length ? fitBlock(pen, entry.players.join(', '), names.w, h * 0.3, players) : null;
        const first = fitBlock(pen, entry.name, names.w, h * 0.86 - (second?.height ?? 0), name);
        const top = y + (h - first.height - (second?.height ?? 0)) / 2;
        drawText(pen, `${entry.place}.º`, box.x, y + h / 2 + figure * 0.36, { face: 'body', weight: 800, size: figure, color: pen.colors.figure });
        const under = drawBlock(pen, first, names.x, top, name);
        if (second) drawBlock(pen, second, names.x, under, players);
        y += h;
    });
}
