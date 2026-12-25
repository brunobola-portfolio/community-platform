import React, { useState } from 'react';
import { Loader2, Trophy } from 'lucide-react';
import { Modal } from '../../../../components/ui/UIComponents';
import { cn } from '../../../../utils/cn';

interface ScorePadProps {
    winner: string;
    loser: string;
    /** Points that win the match. */
    target: number;
    /** With a time limit the winner may have stopped short of the target. */
    timed: boolean;
    busy: boolean;
    onPick: (won: number, lost: number) => void;
    onClose: () => void;
}

const KEY = 'flex h-14 items-center justify-center rounded-2xl border text-2xl font-bold tabular-nums transition focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-brand-500 disabled:opacity-50';

/**
 * The second tap of a result: who won is known, so only the other side's
 * points are missing. One tap saves "13 – 8", even with one hand by the court.
 */
export const ScorePad: React.FC<ScorePadProps> = ({ winner, loser, target, timed, busy, onPick, onClose }) => {
    const [won, setWon] = useState(target);
    return (
        <Modal
            isOpen
            onClose={onClose}
            icon={<Trophy size={20} />}
            eyebrow={`Ganhou com ${won}`}
            title={winner}
            description={`Quantos pontos fez ${loser}? Um toque guarda o resultado.`}
            size="sm"
        >
            <div className="space-y-5">
                {timed && (
                    <fieldset>
                        <legend className="mb-2 text-sm text-slate-300">Acabou por tempo? Escolha os pontos de quem ganhou.</legend>
                        <div className="grid grid-cols-7 gap-1.5">
                            {Array.from({ length: target }, (_, i) => target - i).map(n => (
                                <button key={n} type="button" aria-pressed={won === n} onClick={() => setWon(n)} className={cn('h-11 rounded-xl border text-sm font-semibold tabular-nums transition focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-brand-500', won === n ? 'border-brand-500 bg-brand-500/20 text-white' : 'border-white/10 text-slate-400 hover:text-white')}>{n}</button>
                            ))}
                        </div>
                    </fieldset>
                )}
                <div role="group" aria-label={`Pontos de ${loser}`} className="grid grid-cols-4 gap-2">
                    {Array.from({ length: won }, (_, n) => (
                        <button key={n} type="button" disabled={busy} aria-label={`${won} a ${n}`} onClick={() => onPick(won, n)} className={cn(KEY, 'border-white/10 bg-white/[0.04] text-white hover:border-brand-500 hover:bg-brand-500/15 active:bg-brand-500/30')}>
                            {n}
                        </button>
                    ))}
                </div>
                {busy && <p role="status" className="flex items-center gap-2 text-sm text-slate-400"><Loader2 size={16} className="animate-spin" /> A guardar…</p>}
            </div>
        </Modal>
    );
};
