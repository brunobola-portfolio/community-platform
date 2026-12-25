import { useState } from 'react';
import { useMutation } from 'convex/react';
import { api } from '../../../../convex/_generated/api';
import type { Doc, Id } from '../../../../convex/_generated/dataModel';
import { complementScore, matchResultError, needsWinner, type ResultInput } from '../../../../convex/lib/tournament/rules';
import type { ViewMatch } from '../../../../utils/tournamentView';
import type { Notify, useRun } from '../useRun';
import { nextScoreInput } from './scoreFields';

type Side = 'A' | 'B';

interface ScoreEntryOptions {
    match: ViewMatch;
    tournament: Doc<'tournaments'>;
    notify: Notify;
    run: ReturnType<typeof useRun>['run'];
    codes: { A?: string; B?: string };
}

/** The numbers being typed for one match, what is wrong with them and how they are saved. */
export function useScoreEntry({ match, tournament, notify, run, codes }: ScoreEntryOptions) {
    const record = useMutation(api.tournamentMatches.recordResult);
    const [editing, setEditing] = useState(false);
    const [scores, setScores] = useState<Record<Side, string>>({ A: '', B: '' });
    const [autoSide, setAutoSide] = useState<Side | null>(null);
    const [winner, setWinner] = useState<Side | undefined>(undefined);

    const { fixedTotal, targetScore } = tournament.scoring;
    const ready = scores.A !== '' && scores.B !== '';
    const input: ResultInput = { scoreA: ready ? Number(scores.A) : NaN, scoreB: ready ? Number(scores.B) : NaN, winner };
    const problem = ready ? matchResultError(tournament, match.stage, input) : null;
    // To 13 there is no tie to settle by hand: one more end is played
    const needsTieBreak = ready && input.scoreA === input.scoreB && needsWinner(tournament, match.stage) && targetScore === undefined;

    const type = (side: Side, value: string) => {
        const clean = value.replace(/[^\d]/g, '').slice(0, 4);
        // With a fixed total the other box always follows: two numbers that must add up
        // to 600 have only one free value, so a correction never leaves a stale sum
        const complement = fixedTotal === undefined || clean === '' ? null : complementScore(tournament.scoring, Number(clean));
        const other = side === 'A' ? 'B' : 'A';
        setScores(s => ({ ...s, [side]: clean, ...(complement === null ? {} : { [other]: String(complement) }) }));
        if (complement !== null) setAutoSide(side);
    };

    const startEdit = () => {
        setScores({ A: match.scoreA !== undefined ? String(match.scoreA) : '', B: match.scoreB !== undefined ? String(match.scoreB) : '' });
        setWinner(match.winner && match.scoreA === match.scoreB ? (match.winner === match.teamA ? 'A' : 'B') : undefined);
        setAutoSide(null);
        setEditing(true);
    };

    const send = async (result: ResultInput) => {
        const done = await run(
            () => record({ id: match._id as Id<'tournamentMatches'>, ...result }),
            ({ undone }) => `Resultado guardado: ${codes.A} ${result.scoreA} – ${result.scoreB} ${codes.B}.${undone ? ' O sorteio seguinte foi anulado, porque mudou quem passa: sorteie de novo.' : ''}`,
        );
        if (done.ok) { setEditing(false); setScores({ A: '', B: '' }); setWinner(undefined); }
        return done.ok;
    };

    const save = async (from: HTMLElement | null) => {
        if (!ready || problem) { if (problem) notify(problem, 'error'); return; }
        const next = nextScoreInput(from);
        if (await send({ ...input, winner: needsTieBreak ? winner : undefined })) requestAnimationFrame(() => next?.focus());
    };

    return { editing, setEditing, scores, autoSide, winner, setWinner, ready, problem, needsTieBreak, type, startEdit, send, save };
}
