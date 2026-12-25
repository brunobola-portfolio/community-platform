import { ConvexError } from "convex/values";
import type { Doc } from "../../_generated/dataModel";
import { sanitizeContentServer, validateEmail, validateMaxLength } from "../validation";
import { DEFAULT_PARTICIPATION, rankingRulesError } from "./ranking";

/** What the club form sends; an empty text clears the field. */
export interface ClubInput {
    name?: string;
    modality?: string;
    tagline?: string;
    description?: string;
    rules?: string;
    schedule?: string;
    venue?: string;
    contactName?: string;
    contactPhone?: string;
    contactEmail?: string;
    showRanking?: boolean;
    /** Empty = back to the usual points. */
    rankingPoints?: number[];
    rankingParticipation?: number;
}

const TEXT_LIMITS = {
    tagline: ["frase de apresentação", 160],
    schedule: ["horário", 200],
    venue: ["local", 200],
    contactName: ["nome do contacto", 100],
    contactPhone: ["telefone", 30],
    contactEmail: ["email", 200],
} as const;
const HTML_LIMITS = { description: ["apresentação", 10000], rules: ["regulamento", 30000] } as const;

/** The visual editor leaves "<p><br></p>" behind when someone deletes everything. */
function isBlankHtml(html: string): boolean {
    return !/<img\b/i.test(html) && !html.replace(/<[^>]*>/g, "").replace(/&nbsp;/g, " ").trim();
}

function required(value: string, label: string, max: number): string {
    const text = value.replace(/\s+/g, " ").trim();
    if (!text) throw new ConvexError(`Escreva ${label} do clube.`);
    validateMaxLength(text, label, max);
    return text;
}

function cleanTexts(input: ClubInput): Partial<Doc<"clubs">> {
    const out: Partial<Doc<"clubs">> = {};
    if (input.name !== undefined) out.name = required(input.name, "o nome", 80);
    if (input.modality !== undefined) out.modality = required(input.modality, "a modalidade", 60);
    for (const key of Object.keys(TEXT_LIMITS) as (keyof typeof TEXT_LIMITS)[]) {
        const value = input[key]?.trim();
        if (value === undefined) continue;
        const [label, max] = TEXT_LIMITS[key];
        validateMaxLength(value, label, max);
        out[key] = value || undefined;
    }
    for (const key of Object.keys(HTML_LIMITS) as (keyof typeof HTML_LIMITS)[]) {
        const value = input[key];
        if (value === undefined) continue;
        const [label, max] = HTML_LIMITS[key];
        validateMaxLength(value, label, max);
        out[key] = isBlankHtml(value) ? undefined : sanitizeContentServer(value);
    }
    return out;
}

/**
 * Trims, checks and sanitises what the form sent. The result is a patch: a key
 * set to undefined removes the field, a key left out stays as it was.
 */
export function cleanClubInput(input: ClubInput): Partial<Doc<"clubs">> {
    const out = cleanTexts(input);
    if (out.contactEmail && !validateEmail(out.contactEmail)) {
        throw new ConvexError("O email de contacto não parece válido. Confirme se está completo.");
    }
    if (out.contactPhone && !/^[+\d][\d\s().-]{5,}$/.test(out.contactPhone)) {
        throw new ConvexError("O telefone só pode ter números, espaços e o sinal +.");
    }
    if (input.showRanking !== undefined) out.showRanking = input.showRanking;
    if (input.rankingPoints !== undefined) {
        const participation = input.rankingParticipation ?? DEFAULT_PARTICIPATION;
        const problem = input.rankingPoints.length ? rankingRulesError({ points: input.rankingPoints, participation }) : null;
        if (problem) throw new ConvexError(problem);
        out.rankingPoints = input.rankingPoints.length ? input.rankingPoints : undefined;
        out.rankingParticipation = input.rankingPoints.length ? participation : undefined;
    }
    return out;
}
