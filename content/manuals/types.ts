/**
 * Printable manuals, written as data. A manual strings together guides from
 * the help center (content/help) with its own chapters, checklists and tables,
 * so a button renamed in a guide is renamed in every manual that uses it.
 * scripts/manual.mjs renders a manual with an instance's brand; see docs/MANUALS.md.
 */

/** Identity of the association a manual is printed for; read from a JSON file per instance. */
export interface ManualBrand {
    name: string;
    fullName?: string;
    tagline?: string;
    /** Data URI (the generator embeds the file given in the brand JSON). */
    logo?: string;
    colors: {
        primary: string;
        primaryDeep?: string;
        accent?: string;
        ink?: string;
        paper?: string;
        muted?: string;
        line?: string;
    };
    fonts?: { heading?: string; body?: string; mono?: string; googleFontsUrl?: string };
    website?: string;
    contact?: { email?: string; phone?: string };
}

export type ManualTone = 'tip' | 'warning' | 'info';

/** Frame drawn around a screenshot: a browser window, a phone or a TV. */
export type ManualDevice = 'desktop' | 'phone' | 'screen';

/**
 * Text fields accept **bold** and {siteName}. A "guide" block embeds a help
 * tutorial by id; an "image" block names a screenshot the generator looks up
 * in the instance's screenshot folder and leaves out when it is missing.
 */
export type ManualBlock =
    | { kind: 'text'; text: string }
    | { kind: 'guide'; id: string; heading?: string }
    | { kind: 'checklist'; title: string; items: string[] }
    | { kind: 'table'; title?: string; head: string[]; rows: string[][] }
    | { kind: 'callout'; tone: ManualTone; title?: string; text: string }
    | { kind: 'image'; shot: string; caption: string; device?: ManualDevice }
    /** Two to four screenshots side by side, e.g. the same moment on three phones. */
    | { kind: 'gallery'; device?: ManualDevice; items: { shot: string; caption: string }[] }
    | { kind: 'flow'; steps: { title: string; text: string }[] };

export interface ManualChapter {
    id: string;
    title: string;
    /** One or two sentences: what the chapter gets done. */
    lead: string;
    blocks: ManualBlock[];
}

export interface Manual {
    id: string;
    title: string;
    subtitle: string;
    /** Who it is for, shown on the cover ("Direção e voluntários"). */
    audience: string;
    /** Bump when the content changes, like a document revision. */
    version: string;
    chapters: ManualChapter[];
    /** Loose sheets, one per person, read standing up: larger type, and "Ficha" instead of "Capítulo". */
    handout?: boolean;
    /** One-page summary printed last, to cut out and keep at the table. */
    quickCard?: { title: string; items: { label: string; text: string }[] };
}
