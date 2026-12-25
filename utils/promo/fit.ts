/**
 * Text fitting for the promo images. A poster has a fixed box and a title of
 * any length: the type shrinks until every word is inside, and lines are
 * balanced so none ends up with a single stray word. Nothing is ever cut.
 * Measuring is injected, so the rules are tested without a canvas.
 */

export type Measure = (text: string, size: number) => number;

export interface FitOptions {
    text: string;
    maxWidth: number;
    maxHeight: number;
    /** Size to start from; smaller only when the text needs it. */
    size: number;
    lineHeight: number;
    maxLines?: number;
    measure: Measure;
}

export interface FittedText {
    size: number;
    lines: string[];
    height: number;
}

/** Portuguese joining words that look orphaned at the end of a line. */
const GLUE = /^(?:a|o|e|as|os|à|ao|aos|às|de|da|do|das|dos|em|no|na|nos|nas|um|uma|com|por|para)$/i;
const FLOOR = 8;

/** Words, with short joining words tied to the next one while the pair still fits. */
function units(text: string, fits: (t: string) => boolean): string[] {
    const words = text.split(/\s+/).filter(Boolean);
    const out: string[] = [];
    for (let i = words.length - 1; i >= 0; i--) {
        const joined = out.length ? `${words[i]} ${out[0]}` : '';
        if (joined && GLUE.test(words[i]) && fits(joined)) out[0] = joined;
        else out.unshift(words[i]);
    }
    return out;
}

/** Greedy lines, or null when one word alone is wider than the box. */
export function wrap(text: string, maxWidth: number, size: number, measure: Measure): string[] | null {
    const fits = (t: string) => measure(t, size) <= maxWidth;
    const lines: string[] = [];
    for (const unit of units(text, fits)) {
        if (!fits(unit)) return null;
        const last = lines.length - 1;
        if (last >= 0 && fits(`${lines[last]} ${unit}`)) lines[last] = `${lines[last]} ${unit}`;
        else lines.push(unit);
    }
    return lines;
}

/** Narrowest width that keeps the same number of lines: evens them out. */
function balance(lines: string[], text: string, maxWidth: number, size: number, measure: Measure): string[] {
    if (lines.length < 2) return lines;
    let [lo, hi] = [maxWidth / lines.length, maxWidth];
    let best = lines;
    for (let i = 0; i < 8; i++) {
        const mid = (lo + hi) / 2;
        const attempt = wrap(text, mid, size, measure);
        if (attempt && attempt.length === lines.length) { best = attempt; hi = mid; } else lo = mid;
    }
    return best;
}

export function fitText({ text, maxWidth, maxHeight, size, lineHeight, maxLines = 99, measure }: FitOptions): FittedText {
    const clean = text.replace(/\s+/g, ' ').trim();
    if (!clean) return { size, lines: [], height: 0 };
    for (let s = size; s >= FLOOR; s = Math.min(s - 1, Math.floor(s * 0.97))) {
        const lines = wrap(clean, maxWidth, s, measure);
        if (!lines || lines.length > maxLines || lines.length * s * lineHeight > maxHeight) continue;
        return { size: s, lines: balance(lines, clean, maxWidth, s, measure), height: lines.length * s * lineHeight };
    }
    const lines = wrap(clean, maxWidth, FLOOR, measure) ?? [clean];
    return { size: FLOOR, lines, height: lines.length * FLOOR * lineHeight };
}
