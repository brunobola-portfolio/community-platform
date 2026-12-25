import { deriveAccentScale, resolveAccentColor } from '../brandAccent';
import { deriveNeutralScale } from '../brandNeutrals';
import { brandBase, deriveBrandPalette } from '../brandPalette';
import { BLACK, WHITE, alphaBlend, contrastRatio, hexToRgb, type Rgb } from '../color';
import { walkLightness } from '../colorScale';
import { oklchToRgb, rgbToOklch } from '../oklch';

/**
 * Colours of the promo images. The images are read on a phone in the sun or on
 * a wall, by people who never chose the brand colour, so every text pair is
 * AA whatever that colour is: a pale yellow gets dark ink instead of being
 * darkened into brown, and black gets white.
 */

export type PromoStyle = 'photo' | 'brand' | 'light';

export interface PromoColors {
    background: Rgb;
    /** Titles and figures. */
    ink: Rgb;
    /** Labels and secondary lines. */
    muted: Rgb;
    /** Large figures (the day): the brand where it reads, the ink otherwise. */
    figure: Rgb;
    /** The band with the occasion. */
    tag: Rgb;
    tagInk: Rgb;
    /** Large flat shapes behind the text. */
    shape: Rgb;
    shapeSoft: Rgb;
    rule: Rgb;
}

/** Body AA with room for JPEG recompression by the networks. */
export const MIN_TEXT = 4.6;
const MIN_FIGURE = 3.2;
/** Veil strength over the photograph where text sits, top and bottom. */
export const VEIL = { top: 0.66, bottom: 0.88 } as const;

/** White where it reads, else a near-black of the brand's own hue, else black. */
export function readableOn(background: Rgb, dark: Rgb = BLACK): Rgb {
    if (contrastRatio(background, WHITE) >= MIN_TEXT) return WHITE;
    return contrastRatio(background, dark) >= MIN_TEXT ? dark : BLACK;
}

/**
 * A neighbouring tone for flat shapes: away from the ink, so text over it only
 * gains contrast; when there is no room left that way (black, white), towards
 * it by a step that still leaves the text far above AA.
 */
export function neighbour(background: Rgb, ink: Rgb, amount: number): Rgb {
    const lch = rgbToOklch(background);
    const away = ink === WHITE ? -1 : 1;
    const room = away < 0 ? lch.l - 0.12 : 0.97 - lch.l;
    if (room >= amount * 0.6) return oklchToRgb({ ...lch, l: lch.l + away * Math.min(amount, room) });
    // Near black, equal lightness steps are far harder to see
    const toward = { ...lch, l: lch.l - away * (away < 0 ? amount * 2 + 0.1 : amount) };
    return keepAgainst(oklchToRgb(toward), ink, away);
}

function keepAgainst(color: Rgb, ink: Rgb, dir: 1 | -1): Rgb {
    return walkLightness(rgbToOklch(color), dir, (c) => contrastRatio(c, ink) >= MIN_TEXT + 1);
}

/** Ink softened towards the background, as far as AA allows on every given surface. */
function soften(ink: Rgb, surfaces: readonly Rgb[], amount: number): Rgb {
    for (let a = amount; a > 0; a -= 0.04) {
        const c = alphaBlend(ink, surfaces[0], a);
        if (surfaces.every((s) => contrastRatio(c, s) >= MIN_TEXT)) return c;
    }
    return ink;
}

/** The accent where it stands out from the background; otherwise the ink itself. */
function tagOn(background: Rgb, accent: Rgb, ink: Rgb, dark: Rgb): Pick<PromoColors, 'tag' | 'tagInk'> {
    if (contrastRatio(accent, background) >= 1.8) return { tag: accent, tagInk: readableOn(accent, dark) };
    return { tag: ink, tagInk: readableOn(ink, background) };
}

function brandColors(base: Rgb, accent: Rgb, dark: Rgb): PromoColors {
    const ink = readableOn(base, dark);
    const shape = neighbour(base, ink, 0.07);
    const shapeSoft = neighbour(base, ink, 0.035);
    return {
        background: base, ink, muted: soften(ink, [base, shape, shapeSoft], 0.2), figure: ink,
        ...tagOn(base, accent, ink, dark), shape, shapeSoft, rule: alphaBlend(base, ink, 0.35),
    };
}

function photoColors(accent: Rgb, dark: Rgb): PromoColors {
    return {
        background: dark, ink: WHITE, muted: [226, 230, 236], figure: WHITE,
        ...tagOn(dark, accent, WHITE, dark), shape: dark, shapeSoft: dark, rule: alphaBlend(dark, WHITE, 0.45),
    };
}

function lightColors(brand: string | undefined, base: Rgb, dark: Rgb, paper: Rgb): PromoColors {
    const palette = deriveBrandPalette(brand);
    // The brand itself as a solid block when it shows on paper, else the step that does
    const tag = contrastRatio(base, paper) >= 1.15 ? base : palette[700];
    // A brand too pale for figures would have to be darkened into another colour: ink instead
    const figure = contrastRatio(base, paper) >= MIN_FIGURE ? base : dark;
    return {
        background: paper, ink: dark, muted: soften(dark, [paper], 0.36), figure,
        tag, tagInk: readableOn(tag, dark), shape: tag, shapeSoft: palette[100], rule: alphaBlend(paper, dark, 0.18),
    };
}

export function promoColors(style: PromoStyle, brand: string | undefined, accentHex?: string): PromoColors {
    const base = brandBase(brand);
    const neutrals = deriveNeutralScale(base);
    // The stored accent, corrected only if it cannot carry a tag at all
    const accent = hexToRgb(resolveAccentColor(brand, accentHex), deriveAccentScale('', brand)[500]);
    if (style === 'brand') return brandColors(base, accent, neutrals[950]);
    if (style === 'photo') return photoColors(accent, neutrals[950]);
    return lightColors(brand, base, neutrals[950], neutrals[50]);
}
