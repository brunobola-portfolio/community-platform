import { FORMATS, type FormatId, type PromoCard } from '../../utils/promo/card';
import { promoColors, type PromoStyle } from '../../utils/promo/colors';
import type { PromoFonts } from './canvas';
import type { PromoLogo } from './pieces';
import { PAINT } from './styles';

export interface PromoAssets {
    fonts: PromoFonts;
    logo: PromoLogo | null;
    photo: HTMLImageElement | null;
    brandColor?: string;
    accentColor?: string;
}

/** Draws one image; `scale` below the format's own gives a light preview of the A4 sheet. */
export function drawPromo(card: PromoCard, format: FormatId, style: PromoStyle, assets: PromoAssets, scale: number = FORMATS[format].scale): HTMLCanvasElement {
    const { width, height } = FORMATS[format];
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(width * scale);
    canvas.height = Math.round(height * scale);
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('canvas not available');
    ctx.scale(scale, scale);
    ctx.imageSmoothingQuality = 'high';
    // Without a usable photograph the brand colour is the closest in weight
    const effective = style === 'photo' && !assets.photo ? 'brand' : style;
    PAINT[effective]({
        pen: { ctx, scale, fonts: assets.fonts, colors: promoColors(effective, assets.brandColor, assets.accentColor) },
        card, format, logo: assets.logo, photo: assets.photo, width, height,
    });
    return canvas;
}

export function toPng(canvas: HTMLCanvasElement): Promise<Blob> {
    return new Promise((resolve, reject) => {
        try {
            canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('empty image'))), 'image/png');
        } catch (error) {
            reject(error instanceof Error ? error : new Error('image not exportable'));
        }
    });
}
