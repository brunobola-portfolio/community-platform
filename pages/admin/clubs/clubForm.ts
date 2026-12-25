import type { FunctionArgs, FunctionReturnType } from 'convex/server';
import type { api } from '../../../convex/_generated/api';
import { DEFAULT_PARTICIPATION, DEFAULT_RANKING_POINTS, rankingRules } from '../../../convex/lib/clubs/ranking';
import { slugify } from '../../../utils/text';

export type AdminClub = FunctionReturnType<typeof api.clubs.listAll>[number];

/** Suggestions only: each association writes what its sections really are. */
export const MODALITY_SUGGESTIONS = ['Petanca', 'Sueca', 'Futsal', 'Snooker', 'Malha', 'Dardos', 'Ténis de mesa', 'Teatro', 'Música', 'Dança', 'Caminhadas', 'Leitura'];

/** The whole form, every field filled so the inputs stay controlled. */
export interface ClubDraft {
    name: string;
    modality: string;
    tagline: string;
    description: string;
    rules: string;
    schedule: string;
    venue: string;
    contactName: string;
    contactPhone: string;
    contactEmail: string;
    imageUrl: string;
    showRanking: boolean;
    rankingPoints: number[];
    rankingParticipation: number;
}

export type SetClubField = <K extends keyof ClubDraft>(key: K, value: ClubDraft[K]) => void;

export function draftFrom(club: AdminClub): ClubDraft {
    const rules = rankingRules(club);
    return {
        name: club.name,
        modality: club.modality,
        tagline: club.tagline ?? '',
        description: club.description ?? '',
        rules: club.rules ?? '',
        schedule: club.schedule ?? '',
        venue: club.venue ?? '',
        contactName: club.contactName ?? '',
        contactPhone: club.contactPhone ?? '',
        contactEmail: club.contactEmail ?? '',
        imageUrl: club.imageUrl ?? '',
        showRanking: club.showRanking === true,
        rankingPoints: [...rules.points],
        rankingParticipation: rules.participation,
    };
}

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

/** Only what the person changed: someone else's edit to another field, saved meanwhile, is kept. */
export function changedFields(saved: ClubDraft, edits: Partial<ClubDraft>): Partial<ClubDraft> {
    return Object.fromEntries(Object.entries(edits).filter(([key, value]) => !same(value, saved[key as keyof ClubDraft])));
}

type ClubUpdate = FunctionArgs<typeof api.clubs.update>;

export function toClubUpdate(club: AdminClub, draft: ClubDraft, changes: Partial<ClubDraft>): ClubUpdate {
    const { imageUrl, rankingPoints, rankingParticipation, ...texts } = changes;
    const args: ClubUpdate = { id: club._id, ...texts };
    if (imageUrl !== undefined) args.externalImage = imageUrl;
    if (rankingPoints !== undefined || rankingParticipation !== undefined) {
        // An empty list means "the usual points", so a later change to them reaches this club too
        const usual = same(draft.rankingPoints, DEFAULT_RANKING_POINTS) && draft.rankingParticipation === DEFAULT_PARTICIPATION;
        args.rankingPoints = usual ? [] : draft.rankingPoints;
        args.rankingParticipation = draft.rankingParticipation;
    }
    // The address follows the name only until the page is first published
    if (changes.name && !club.published) args.slug = slugify(changes.name);
    return args;
}

/** What a visitor would miss on the page, in the words of the form. */
export function missingForPage(club: AdminClub): string[] {
    return [
        !club.description && !club.tagline && 'a apresentação',
        !club.imageUrl && 'a fotografia',
        !club.schedule && 'o horário',
        !club.contactPhone && !club.contactEmail && 'um contacto',
    ].filter((item): item is string => Boolean(item));
}

/** "a apresentação, a fotografia e o horário" */
export function joinList(items: string[]): string {
    return items.length < 2 ? items.join('') : `${items.slice(0, -1).join(', ')} e ${items[items.length - 1]}`;
}
