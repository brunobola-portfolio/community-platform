import { VEIL } from '../../utils/promo/colors';
import type { FormatId, PromoCard } from '../../utils/promo/card';
import { css, drawBlock, drawCover, drawRule, fillBox, fillCircle, fitBlock, type BlockStyle, type Box, type Pen } from './canvas';
import { drawDate, drawFacts, drawHeader, drawPodium, drawQrCard, drawTag, qrCardHeight, type PromoLogo } from './pieces';

/**
 * The three layouts. Everything hangs from the frame: the header from the top,
 * the facts and the code from the bottom, and the title takes what is left.
 */

export interface PromoScene {
    pen: Pen;
    card: PromoCard;
    format: FormatId;
    logo: PromoLogo | null;
    photo: (CanvasImageSource & { width: number; height: number }) | null;
    width: number;
    height: number;
}

interface Metrics { margin: number; top: number; bottom: number; header: number; title: number; date: number; fact: number; qr: number; tag: number; gap: number }

/** Story values keep clear of the profile bar above and the reply box below, which Instagram draws on top. */
const METRICS: Record<FormatId, Metrics> = {
    post: { margin: 76, top: 76, bottom: 76, header: 84, title: 132, date: 150, fact: 42, qr: 236, tag: 36, gap: 44 },
    story: { margin: 80, top: 230, bottom: 270, header: 96, title: 150, date: 190, fact: 48, qr: 276, tag: 42, gap: 56 },
    square: { margin: 64, top: 60, bottom: 60, header: 72, title: 108, date: 112, fact: 35, qr: 200, tag: 32, gap: 32 },
    a4: { margin: 80, top: 80, bottom: 80, header: 92, title: 144, date: 178, fact: 46, qr: 270, tag: 38, gap: 50 },
};

const TITLE_LEADING = 1.06;

function frame(scene: PromoScene): Box & { m: Metrics } {
    const m = METRICS[scene.format];
    return { m, x: m.margin, y: m.top, w: scene.width - m.margin * 2, h: scene.height - m.top - m.bottom };
}

/** A one-word title ("Fado") carries the image alone, so it starts from a larger size. */
function titleStyle(pen: Pen, title: string, base: number): BlockStyle {
    const size = title.length <= 8 ? base * 1.9 : title.length <= 16 ? base * 1.35 : base;
    return { face: 'heading', size, color: pen.colors.ink, lineHeight: TITLE_LEADING };
}

/** Facts on the left, the code on the right, sitting on the bottom margin; returns the top of the row. */
function drawBase(scene: PromoScene, area: Box & { m: Metrics }, outline = false): number {
    const { pen, card } = scene;
    const { m } = area;
    const h = qrCardHeight(pen, card, m.qr);
    const top = area.y + area.h - h;
    drawQrCard(pen, card, area.x + area.w - m.qr, top, m.qr, outline ? pen.colors.rule : undefined);
    drawFacts(pen, card.facts, { x: area.x, y: top, w: area.w - m.qr - m.gap, h }, m.fact);
    return top;
}

/** The big figure or, once there are winners, their names. Returns the height it needs. */
function middleHeight(scene: PromoScene, m: Metrics, available: number): number {
    if (scene.card.podium.length) return Math.min(available * 0.62, (scene.card.podium.length + 0.3) * 190);
    return scene.card.date ? m.date : 0;
}

function drawMiddle(scene: PromoScene, box: Box): void {
    if (scene.card.podium.length) drawPodium(scene.pen, scene.card, box);
    else if (scene.card.date) drawDate(scene.pen, scene.card.date, box.x, box.y, box.h, box.w);
}

function paintBrand(scene: PromoScene): void {
    const { pen, card, width, height } = scene;
    const area = frame(scene);
    const { m } = area;
    fillBox(pen, { x: 0, y: 0, w: width, h: height }, pen.colors.background);
    fillCircle(pen, width * 0.94, height * 0.2, width * 0.62, pen.colors.shapeSoft);
    fillCircle(pen, width * 0.94, height * 0.2, width * 0.4, pen.colors.shape);

    drawHeader(pen, card, scene.logo, { x: area.x, y: area.y, w: area.w, h: m.header }, true);
    const base = drawBase(scene, area);
    const start = area.y + m.header + m.gap * 1.3;
    const middle = middleHeight(scene, m, base - start);
    const middleTop = base - m.gap - middle;
    drawMiddle(scene, { x: area.x, y: middleTop - (card.podium.length ? 0 : m.gap * 0.2), w: area.w, h: middle });

    const tag = drawTag(pen, card.tag, area.x, start, m.tag);
    const top = start + tag + m.gap * 0.6;
    const style = titleStyle(pen, card.title, m.title);
    const fitted = fitBlock(pen, card.title, area.w, middleTop - m.gap - top, style);
    drawBlock(pen, fitted, area.x, top, style);
}

/** Dark enough for white text over a white photograph, but only where there is text. */
function drawVeil(scene: PromoScene, headerEnd: number, textStart: number): void {
    const { pen, width, height } = scene;
    const gradient = pen.ctx.createLinearGradient(0, 0, 0, height);
    const stop = (y: number, alpha: number) => gradient.addColorStop(Math.min(1, Math.max(0, y / height)), css(pen.colors.background, alpha));
    const window = textStart - headerEnd;
    stop(0, VEIL.top + 0.06);
    stop(headerEnd, VEIL.top);
    if (window > 60) {
        stop(headerEnd + window * 0.35, 0.12);
        stop(headerEnd + window * 0.6, 0.12);
    }
    stop(textStart, VEIL.top);
    stop(textStart + (height - textStart) * 0.3, VEIL.bottom);
    stop(height, 0.95);
    pen.ctx.fillStyle = gradient;
    pen.ctx.fillRect(0, 0, width, height);
}

/** Share of the space above the date kept free of text, so the photograph is worth choosing. */
const PHOTO_WINDOW = 0.44;

function paintPhoto(scene: PromoScene): void {
    const { pen, card, width, height } = scene;
    const area = frame(scene);
    const { m } = area;
    const headerEnd = area.y + m.header;
    const base = area.y + area.h - qrCardHeight(pen, card, m.qr);
    const middle = middleHeight(scene, m, base - headerEnd) * (card.podium.length ? 0.9 : 0.8);
    const middleTop = base - m.gap * 0.9 - middle;
    const tagSpace = m.tag * 1.85 + m.gap * 0.45;
    const style = titleStyle(pen, card.title, m.title * 0.8);
    const window = card.podium.length ? m.gap : (middleTop - headerEnd) * PHOTO_WINDOW;
    const fitted = fitBlock(pen, card.title, area.w, middleTop - m.gap * 0.8 - tagSpace - headerEnd - window, style);
    const titleTop = middleTop - m.gap * 0.8 - fitted.height;

    fillBox(pen, { x: 0, y: 0, w: width, h: height }, pen.colors.background);
    if (scene.photo) drawCover(pen, scene.photo, { x: 0, y: 0, w: width, h: height });
    drawVeil(scene, headerEnd, titleTop);
    drawHeader(pen, card, scene.logo, { x: area.x, y: area.y, w: area.w, h: m.header }, true);
    drawTag(pen, card.tag, area.x, titleTop - tagSpace, m.tag);
    drawBlock(pen, fitted, area.x, titleTop, style);
    drawMiddle(scene, { x: area.x, y: middleTop, w: area.w, h: middle });
    drawBase(scene, area);
}

function paintLight(scene: PromoScene): void {
    const { pen, card, width, height } = scene;
    const area = frame(scene);
    const { m } = area;
    fillBox(pen, { x: 0, y: 0, w: width, h: height }, pen.colors.background);
    fillBox(pen, { x: 0, y: 0, w: 26, h: height }, pen.colors.shape);

    drawHeader(pen, card, scene.logo, { x: area.x, y: area.y, w: area.w, h: m.header }, false);
    const base = drawBase(scene, area, true);
    let y = area.y + m.header + m.gap * 1.3;
    const middle = middleHeight(scene, m, base - y);
    const style = titleStyle(pen, card.title, m.title);
    if (card.podium.length) {
        const tag = drawTag(pen, card.tag, area.x, y, m.tag);
        const top = y + tag + m.gap * 0.6;
        drawMiddle(scene, { x: area.x, y: base - m.gap - middle, w: area.w, h: middle });
        drawBlock(pen, fitBlock(pen, card.title, area.w, base - m.gap * 2 - middle - top, style), area.x, top, style);
        return;
    }
    if (middle) {
        drawMiddle(scene, { x: area.x, y, w: area.w, h: middle });
        y += middle + m.gap * 0.8;
        drawRule(pen, area.x, y, area.w, 3);
        y += m.gap * 0.8;
    }
    const tagSpace = m.tag * 1.85 + m.gap * 0.5;
    const fitted = fitBlock(pen, card.title, area.w, base - m.gap - y - tagSpace, style);
    drawTag(pen, card.tag, area.x, y, m.tag);
    drawBlock(pen, fitted, area.x, y + tagSpace, style);
}

export const PAINT = { brand: paintBrand, photo: paintPhoto, light: paintLight } as const;
