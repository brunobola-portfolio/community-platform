import type { Rgb } from '../../utils/color';
import { fitText, type FittedText } from '../../utils/promo/fit';
import type { PromoColors } from '../../utils/promo/colors';
import { qrShape } from '../../utils/qr';

/**
 * Drawing primitives of the promo images. They are painted on a canvas, not
 * exported from SVG: an SVG turned into an image loads in isolation and cannot
 * see the page's web fonts, so the brand's typeface would be lost in the PNG.
 */

export interface PromoFonts {
    heading: string;
    /** Heaviest weight the heading family really has, so nothing is faux-bolded. */
    headingWeight: number;
    body: string;
}

export interface Pen {
    ctx: CanvasRenderingContext2D;
    /** Device pixels per layout unit. */
    scale: number;
    fonts: PromoFonts;
    colors: PromoColors;
}

export interface Box { x: number; y: number; w: number; h: number }
export type Face = 'heading' | 'body';

interface TextStyle {
    face: Face;
    weight?: number;
    size: number;
    color: Rgb;
    align?: CanvasTextAlign;
}

export const css = (c: Rgb, alpha = 1) => `rgb(${c.map(Math.round).join(' ')} / ${alpha})`;

function setFont(pen: Pen, face: Face, size: number, weight?: number): void {
    const family = face === 'heading' ? pen.fonts.heading : pen.fonts.body;
    pen.ctx.font = `${weight ?? (face === 'heading' ? pen.fonts.headingWeight : 600)} ${size}px ${family}`;
}

export function textWidth(pen: Pen, text: string, face: Face, size: number, weight?: number): number {
    setFont(pen, face, size, weight);
    return pen.ctx.measureText(text).width;
}

/** One line; `y` is the baseline. */
export function drawText(pen: Pen, text: string, x: number, y: number, style: TextStyle): void {
    setFont(pen, style.face, style.size, style.weight);
    pen.ctx.fillStyle = css(style.color);
    pen.ctx.textAlign = style.align ?? 'left';
    pen.ctx.textBaseline = 'alphabetic';
    pen.ctx.fillText(text, x, y);
}

export interface BlockStyle extends Omit<TextStyle, 'size'> {
    size: number;
    maxLines?: number;
    lineHeight?: number;
}

export function fitBlock(pen: Pen, text: string, w: number, h: number, style: BlockStyle): FittedText {
    return fitText({
        text, maxWidth: w, maxHeight: h, size: style.size, maxLines: style.maxLines,
        lineHeight: style.lineHeight ?? 1.15,
        measure: (t, size) => textWidth(pen, t, style.face, size, style.weight),
    });
}

/** Paints a fitted block from its top edge and returns the bottom edge. */
export function drawBlock(pen: Pen, fitted: FittedText, x: number, top: number, style: BlockStyle): number {
    const lineHeight = fitted.size * (style.lineHeight ?? 1.15);
    // First baseline: the half-leading plus an ascent that leaves room for Á and Õ
    const first = top + (lineHeight - fitted.size) / 2 + fitted.size * 0.82;
    fitted.lines.forEach((line, i) => drawText(pen, line, x, first + i * lineHeight, { ...style, size: fitted.size }));
    return top + fitted.height;
}

export function fillBox(pen: Pen, box: Box, color: Rgb, radius = 0, alpha = 1): void {
    pen.ctx.fillStyle = css(color, alpha);
    pen.ctx.beginPath();
    pen.ctx.roundRect(box.x, box.y, box.w, box.h, radius);
    pen.ctx.fill();
}

export function drawRule(pen: Pen, x: number, y: number, w: number, thickness = 2): void {
    fillBox(pen, { x, y: y - thickness / 2, w, h: thickness }, pen.colors.rule);
}

export function fillCircle(pen: Pen, x: number, y: number, radius: number, color: Rgb): void {
    pen.ctx.fillStyle = css(color);
    pen.ctx.beginPath();
    pen.ctx.arc(x, y, radius, 0, Math.PI * 2);
    pen.ctx.fill();
}

/**
 * The code on whole device pixels: a fractional module size leaves grey seams
 * between modules, which cheap phone cameras read badly.
 */
export function drawQr(pen: Pen, text: string, box: Box): void {
    const { size, path } = qrShape(text);
    const target = box.w * pen.scale;
    const module = Math.max(1, Math.floor(target / size));
    const inset = (target - module * size) / 2;
    const { ctx } = pen;
    ctx.save();
    ctx.setTransform(module, 0, 0, module, Math.round(box.x * pen.scale + inset), Math.round(box.y * pen.scale + inset));
    ctx.fillStyle = '#000';
    ctx.fill(new Path2D(path));
    ctx.restore();
}

/** Centre crop, like `object-fit: cover`. */
export function drawCover(pen: Pen, image: CanvasImageSource & { width: number; height: number }, box: Box): void {
    const ratio = Math.max(box.w / image.width, box.h / image.height);
    const [w, h] = [image.width * ratio, image.height * ratio];
    pen.ctx.drawImage(image, box.x + (box.w - w) / 2, box.y + (box.h - h) / 2, w, h);
}
