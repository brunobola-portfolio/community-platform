import type { Doc } from '../../../../convex/_generated/dataModel';
import { matchTarget } from '../../../../convex/lib/tournament/rules';
import type { ViewMatch } from '../../../../utils/tournamentView';

/** Above this the losing score has too many possible values for a grid of buttons. */
const MAX_PAD_TARGET = 21;

/** The points that win this match when they can be tapped instead of typed; undefined otherwise. */
export function padTarget(tournament: Doc<'tournaments'>, match: ViewMatch): number | undefined {
    const target = matchTarget(tournament.scoring, match.stage);
    return target !== undefined && target <= MAX_PAD_TARGET ? target : undefined;
}

/**
 * The first score box of the next match on screen, looked up before saving:
 * once saved, this card loses its boxes and could no longer say where it was.
 */
export function nextScoreInput(from: HTMLElement | null): HTMLInputElement | undefined {
    const inputs = [...document.querySelectorAll<HTMLInputElement>('input[data-score="A"]')];
    if (!from) return inputs[0];
    return inputs.find(i => from !== i && Boolean(from.compareDocumentPosition(i) & Node.DOCUMENT_POSITION_FOLLOWING) && !from.closest('article')?.contains(i));
}

/** Who won, for the bold name: the winner when it is known, the higher score otherwise. */
export function wonBy(match: ViewMatch, side: 'A' | 'B'): boolean {
    if (match.status !== 'played' && !(match.status === 'void' && match.winner)) return false;
    if (match.winner) return match.winner === (side === 'A' ? match.teamA : match.teamB);
    const [a, b] = [match.scoreA ?? 0, match.scoreB ?? 0];
    return side === 'A' ? a > b : b > a;
}
