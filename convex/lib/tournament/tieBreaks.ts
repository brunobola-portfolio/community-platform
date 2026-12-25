/**
 * What separates teams that are level, in the order the board chose. Names
 * and descriptions live here so the rules screen, the table and the printed
 * sheet always say the same thing.
 */

export const TIE_BREAKS = ['wins', 'headToHead', 'diff', 'diffNoWorst', 'diffNoBest', 'scored', 'buchholz', 'buchholzFine', 'draw'] as const;
export type TieBreak = (typeof TIE_BREAKS)[number];

export interface TieBreakText {
    /** As it reads in a sentence: "desempate por vitórias, confronto direto…". */
    inline: string;
    label: string;
    hint: string;
    /** Column header when the value is shown in the table. */
    short?: string;
}

export const TIE_BREAK_TEXT: Record<TieBreak, TieBreakText> = {
    wins: { inline: 'vitórias', label: 'Vitórias', hint: 'Mais jogos ganhos.' },
    headToHead: { inline: 'confronto direto', label: 'Confronto direto', hint: 'Os jogos entre as equipas empatadas, sejam duas ou mais. Só conta se todas jogaram entre si.' },
    diff: { inline: 'diferença de pontos', label: 'Diferença de pontos', hint: 'Pontos marcados menos pontos sofridos.' },
    diffNoWorst: { inline: 'diferença sem o pior jogo', label: 'Diferença sem o pior jogo', hint: 'Um dia mau não deita tudo a perder.', short: 'Dif. s/ pior' },
    diffNoBest: { inline: 'diferença sem o melhor jogo', label: 'Diferença sem o melhor jogo', hint: 'Uma goleada não decide a classificação.', short: 'Dif. s/ melhor' },
    scored: { inline: 'pontos marcados', label: 'Pontos marcados', hint: 'Quem marcou mais.' },
    buchholz: { inline: 'Buchholz', label: 'Buchholz (vitórias dos adversários)', hint: 'Soma das vitórias dos adversários: vale mais ganhar a quem ganha.', short: 'Bhz' },
    buchholzFine: { inline: 'Buchholz fino', label: 'Buchholz fino (adversários dos adversários)', hint: 'Soma do Buchholz de cada adversário. Separa quem continua empatado no Buchholz.', short: 'Bhz fino' },
    draw: { inline: 'sorteio', label: 'Sorteio', hint: 'O sistema tira à sorte uma vez e mantém sempre o mesmo resultado.' },
};

/** Tie-breaks that only mean something when each round is paired by results. */
export const SWISS_ONLY: readonly TieBreak[] = ['buchholz', 'buchholzFine'];

export const PETANCA_TIE_BREAKS: TieBreak[] = ['wins', 'headToHead', 'diff', 'scored'];
export const SWISS_TIE_BREAKS: TieBreak[] = ['wins', 'headToHead', 'diff', 'buchholz', 'scored'];
/** Rounds ranked by points scored: one very good or very bad match should not settle a tie by itself. */
export const SCORED_TIE_BREAKS: TieBreak[] = ['diff', 'headToHead', 'diffNoWorst', 'diffNoBest'];

export function isTieBreak(value: string): value is TieBreak {
    return (TIE_BREAKS as readonly string[]).includes(value);
}

/** The saved list, without names an older or newer version does not know. */
export function cleanTieBreaks(list: readonly string[] | undefined): TieBreak[] {
    return (list ?? []).filter(isTieBreak);
}

export function tieBreaksError(list: readonly string[]): string | null {
    if (list.some((k) => !isTieBreak(k))) return 'Há um critério de desempate que o site não conhece.';
    if (new Set(list).size !== list.length) return 'O mesmo critério de desempate aparece duas vezes.';
    return null;
}

/** Keeps the order that makes sense for the pairing: Buchholz comes and goes with the Swiss system. */
export function tieBreaksFor(list: readonly string[] | undefined, swiss: boolean): TieBreak[] | undefined {
    if (!list) return undefined;
    const known = cleanTieBreaks(list);
    return swiss ? known : known.filter((k) => !SWISS_ONLY.includes(k));
}

/**
 * The lot a team drew: a number worked out from its id, so the draw is made
 * once, needs no extra field and is the same on every screen and every sheet.
 */
export function lotOf(teamId: string): number {
    let hash = 0x811c9dc5;
    for (let i = 0; i < teamId.length; i++) {
        hash ^= teamId.charCodeAt(i);
        hash = Math.imul(hash, 0x01000193);
    }
    // Ids made one after the other differ only at the end: mix so neighbours land far apart
    hash ^= hash >>> 16;
    hash = Math.imul(hash, 0x85ebca6b);
    hash ^= hash >>> 13;
    return hash >>> 0;
}
