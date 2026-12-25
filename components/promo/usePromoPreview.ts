import { useEffect, useState } from 'react';
import { FORMATS, type FormatId, type PromoCard } from '../../utils/promo/card';
import type { PromoStyle } from '../../utils/promo/colors';
import { drawPromo, toPng, type PromoAssets } from './renderPromo';

export interface PromoPreview { url: string; blob: Blob }

/** Redraws whenever something changes; the last image stays up meanwhile, so choices do not flash. */
export function usePromoPreview(card: PromoCard | null, format: FormatId, style: PromoStyle, assets: PromoAssets | null): { preview: PromoPreview | null; failed: boolean } {
    const [preview, setPreview] = useState<PromoPreview | null>(null);
    const [failed, setFailed] = useState(false);

    useEffect(() => {
        if (!card || !assets) return;
        let active = true;
        const draw = async () => {
            // On screen the printed sheet does not need its 300 dpi
            const blob = await toPng(drawPromo(card, format, style, assets, Math.min(1, FORMATS[format].scale)));
            if (active) { setPreview({ blob, url: URL.createObjectURL(blob) }); setFailed(false); }
        };
        draw().catch((error: unknown) => {
            console.error('Promo image failed:', error);
            if (active) setFailed(true);
        });
        return () => { active = false; };
    }, [card, format, style, assets]);

    useEffect(() => () => { if (preview) URL.revokeObjectURL(preview.url); }, [preview]);

    return { preview, failed };
}
