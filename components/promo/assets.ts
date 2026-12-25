import { resolveBrand, type BrandInput } from '../../utils/brandDom';
import { fontStack, type BrandFont } from '../../utils/brandFonts';
import { relativeLuminance } from '../../utils/color';
import type { PromoFonts } from './canvas';
import type { PromoLogo } from './pieces';

/** Everything a drawing needs from outside: the brand's typefaces, the logo and the photograph. */

const FONT_TIMEOUT_MS = 5000;

/**
 * An image the canvas may export. Without `crossOrigin` a picture from another
 * host still draws, but it taints the canvas and the PNG can no longer be
 * read; asking for it up front turns that late failure into a clear one.
 */
export function loadImage(url: string): Promise<HTMLImageElement> {
    return new Promise((resolve, reject) => {
        const image = new Image();
        image.crossOrigin = 'anonymous';
        image.onload = () => resolve(image);
        image.onerror = () => reject(new Error('image not readable'));
        image.src = url;
    });
}

/** Whether the browser can show the picture at all, exportable or not. */
export function canDisplay(url: string): Promise<boolean> {
    return new Promise((resolve) => {
        const image = new Image();
        image.onload = () => resolve(true);
        image.onerror = () => resolve(false);
        image.src = url;
    });
}

/** Heaviest weight up to 700 the family is loaded with; a single-weight face stays at 400. */
export function headingWeight(font: BrandFont): number {
    return /[,;@.]700\b|\.\.\d00/.test(font.query) ? 700 : 400;
}

/** Asks for the exact faces and glyphs, since a canvas never triggers a font download by itself. */
export async function loadFonts(input: BrandInput, sample: string): Promise<PromoFonts> {
    const brand = resolveBrand(input);
    const fonts: PromoFonts = { heading: fontStack(brand.heading), headingWeight: headingWeight(brand.heading), body: fontStack(brand.body) };
    const text = `${sample}0123456789ºÁáÃãÇçÉéÍíÕõÚú`;
    const wanted = [
        `${fonts.headingWeight} 64px "${brand.heading.family}"`,
        ...[500, 650, 700, 800].map((w) => `${w} 32px "${brand.body.family}"`),
    ].map((font) => document.fonts.load(font, text));
    // Offline or blocked fonts fall back to the family's generic stack instead of hanging the dialog
    await Promise.race([Promise.allSettled(wanted), new Promise((r) => setTimeout(r, FONT_TIMEOUT_MS))]);
    return fonts;
}

const PROBE = 48;

/** Whether what is visible of the logo is pale enough to vanish on white. */
function isLightLogo(image: HTMLImageElement): boolean {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = PROBE;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return false;
    ctx.drawImage(image, 0, 0, PROBE, PROBE);
    const { data } = ctx.getImageData(0, 0, PROBE, PROBE);
    let [visible, pale] = [0, 0];
    for (let i = 0; i < data.length; i += 4) {
        if (data[i + 3] < 128) continue;
        visible++;
        if (relativeLuminance([data[i], data[i + 1], data[i + 2]]) > 0.75) pale++;
    }
    // A fully opaque square already carries its own background
    return visible > 0 && visible < PROBE * PROBE * 0.98 && pale / visible > 0.9;
}

/** Null when there is no logo or its host does not allow it to be exported. */
export async function loadLogo(url: string | undefined): Promise<PromoLogo | null> {
    // The bundled icon is the platform's, not the association's: the rings stand in for it
    if (!url || url === '/favicon.svg') return null;
    try {
        const image = await loadImage(new URL(url, window.location.origin).href);
        // An SVG with no size reports 0 and would draw as nothing
        if (!image.width || !image.height) return null;
        return { image, light: isLightLogo(image) };
    } catch {
        return null;
    }
}
