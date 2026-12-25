import { useMemo, useState } from 'react';
import { useQuery } from 'convex/react';
import { api } from '../../../convex/_generated/api';
import type { Id } from '../../../convex/_generated/dataModel';
import { drawPromo, toPng } from '../../../components/promo/renderPromo';
import { usePromoAssets } from '../../../components/promo/usePromoAssets';
import { usePromoPreview } from '../../../components/promo/usePromoPreview';
import { FORMAT_IDS, imageFileName, looksLikePoster, promoCard, type FormatId } from '../../../utils/promo/card';
import type { PromoStyle } from '../../../utils/promo/colors';
import { CHANNEL_LABEL, promoText, type Channel } from '../../../utils/promo/copy';
import { promoFacts, promoTournament } from '../../../utils/promo/facts';
import { availableMoments, pointsToTournament, type MomentId } from '../../../utils/promo/moments';
import { zip } from '../../../utils/promo/zip';
import { absoluteUrl, eventPath, tournamentPath } from '../../../utils/share';
import type { Event, Settings } from '../../../types';

const CHANNELS = Object.keys(CHANNEL_LABEL) as Channel[];

/** State of the promo dialog: what can be announced, the texts (with the person's edits) and the images. */
export function usePromoKit(event: Event, settings: Settings) {
    // Fixed while the dialog is open: the choices must not shift under the person's hands at midnight
    const [now] = useState(() => new Date());
    const [pickedMoment, setMoment] = useState<MomentId | null>(null);
    const [format, setFormat] = useState<FormatId>('post');
    const [pickedStyle, setStyle] = useState<PromoStyle | null>(null);
    const [edits, setEdits] = useState<Record<string, string>>({});
    const data = useQuery(api.tournaments.forEvent, { eventId: event.id as Id<'events'> });

    const facts = useMemo(
        () => (data === undefined ? null : promoFacts(event, data ? promoTournament(data.tournament, data.teams, data.matches) : undefined, now)),
        [event, data, now],
    );
    const moments = useMemo(() => (facts ? availableMoments(facts) : []), [facts]);
    const moment = moments.find((m) => m.id === pickedMoment)?.id ?? moments[0]?.id ?? null;
    const url = absoluteUrl(moment && facts && pointsToTournament(moment, facts) ? tournamentPath(event.slug) : eventPath(event.slug));

    const { base, photo, photoState, pickPhoto } = usePromoAssets(settings, event.imageUrl, `${event.title}${event.location}${settings.siteName}`);
    const style = pickedStyle ?? (photo && !looksLikePoster(photo.width, photo.height) ? 'photo' : 'brand');
    const assets = useMemo(() => (base ? { ...base, photo } : null), [base, photo]);
    const card = useMemo(() => (moment && facts ? promoCard(moment, facts, url, settings.siteName) : null), [moment, facts, url, settings.siteName]);
    // Wait for the photograph so the first image shown is the one that will stay
    const { preview, failed } = usePromoPreview(card, format, style, photoState === 'loading' ? null : assets);

    const template = (channel: Channel) => (moment && facts
        ? promoText(channel, moment, facts, { url, siteName: settings.siteName, locality: settings.locality, modality: event.tournamentType })
        : '');
    const text = (channel: Channel) => edits[`${moment}:${channel}`] ?? template(channel);
    const setText = (channel: Channel, value: string | null) => setEdits((prev) => {
        const next = { ...prev };
        if (value === null) delete next[`${moment}:${channel}`];
        else next[`${moment}:${channel}`] = value;
        return next;
    });

    const render = async (which: FormatId): Promise<Blob> => {
        if (!card || !assets) throw new Error('promo kit not ready');
        return toPng(drawPromo(card, which, style, assets));
    };
    const fileName = (which: FormatId) => imageFileName(event.slug, which);
    /** The four images and the texts in one file. */
    const bundle = async (): Promise<Blob> => {
        const entries: { name: string; data: Uint8Array }[] = [];
        for (const id of FORMAT_IDS) entries.push({ name: fileName(id), data: new Uint8Array(await (await render(id)).arrayBuffer()) });
        const texts = CHANNELS.map((c) => `${CHANNEL_LABEL[c].toUpperCase()}\n\n${text(c)}`).join('\n\n----------\n\n');
        entries.push({ name: 'textos.txt', data: new TextEncoder().encode(texts.replace(/\n/g, '\r\n')) });
        return new Blob([zip(entries)], { type: 'application/zip' });
    };

    return {
        loading: data === undefined, facts, moments, moment, setMoment, url, card,
        format, setFormat, style, setStyle, photoState, pickPhoto, preview, failed,
        text, setText, isEdited: (channel: Channel) => edits[`${moment}:${channel}`] !== undefined,
        render, fileName, bundle,
    };
}
