import { useCallback, useEffect, useState } from 'react';
import type { Settings } from '../../types';
import { canDisplay, loadFonts, loadImage, loadLogo } from './assets';
import type { PromoAssets } from './renderPromo';

/**
 * "blocked": the picture shows on the site, but its host does not let anyone copy it into an image.
 * "unreadable": this browser cannot show it at all (an AVIF on an older Safari, a file that is gone).
 */
export type PhotoState = 'none' | 'loading' | 'ready' | 'blocked' | 'unreadable';

type BrandSettings = Pick<Settings, 'brandColor' | 'accentColor' | 'fontHeading' | 'fontBody' | 'logoUrl'>;

/** Loads what the drawings need; `assets` is null until typefaces and logo are in. */
export function usePromoAssets(settings: BrandSettings, imageUrl: string | undefined, sample: string) {
    const { brandColor, accentColor, fontHeading, fontBody, logoUrl } = settings;
    const [base, setBase] = useState<Omit<PromoAssets, 'photo'> | null>(null);
    const [photo, setPhoto] = useState<HTMLImageElement | null>(null);
    const [photoState, setPhotoState] = useState<PhotoState>(imageUrl ? 'loading' : 'none');

    useEffect(() => {
        let active = true;
        void Promise.all([loadFonts({ color: brandColor, heading: fontHeading, body: fontBody }, sample), loadLogo(logoUrl)])
            .then(([fonts, logo]) => { if (active) setBase({ fonts, logo, brandColor, accentColor }); });
        return () => { active = false; };
    }, [brandColor, accentColor, fontHeading, fontBody, logoUrl, sample]);

    useEffect(() => {
        if (!imageUrl) return;
        let active = true;
        const url = new URL(imageUrl, window.location.origin).href;
        loadImage(url).then(
            (image) => { if (active) { setPhoto(image); setPhotoState('ready'); } },
            async () => {
                const shows = await canDisplay(url);
                if (active) setPhotoState(shows ? 'blocked' : 'unreadable');
            },
        );
        return () => { active = false; };
    }, [imageUrl]);

    /** A picture from this device: never leaves the browser. False when it cannot be read. */
    const pickPhoto = useCallback(async (file: File): Promise<boolean> => {
        const url = URL.createObjectURL(file);
        try {
            setPhoto(await loadImage(url));
            setPhotoState('ready');
            return true;
        } catch {
            return false;
        } finally {
            // Once decoded the element keeps its pixels
            URL.revokeObjectURL(url);
        }
    }, []);

    return { base, photo, photoState, pickPhoto };
}
