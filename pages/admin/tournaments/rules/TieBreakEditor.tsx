import React from 'react';
import { ArrowDown, ArrowUp, Plus, X } from 'lucide-react';
import { Button } from '../../../../components/ui/UIComponents';
import { SWISS_ONLY, TIE_BREAKS, TIE_BREAK_TEXT, cleanTieBreaks, type TieBreak } from '../../../../convex/lib/tournament/tieBreaks';
import { orderText } from '../../../../utils/tournamentText';
import { RuleToggle } from './RuleToggle';
import type { RuleSectionProps } from './draft';

/** The usual order of each kind of table, offered as the starting point when the board wants to choose. */
const USUAL: Record<'points' | 'scored', TieBreak[]> = {
    points: ['headToHead', 'diff', 'scored', 'wins'],
    scored: ['wins', 'diff', 'headToHead'],
};

const ICON_BUTTON = 'flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-white/10 text-slate-300 transition hover:bg-white/5 hover:text-white focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-brand-500 disabled:opacity-30';

/** What separates level teams, in order: read it as a sentence, move a line up or down to change it. */
export const TieBreakEditor: React.FC<RuleSectionProps> = ({ draft, onChange, locked }) => {
    const swiss = draft.format === 'rounds' && draft.pairing === 'swiss';
    const offered = TIE_BREAKS.filter(k => swiss || !SWISS_ONLY.includes(k));
    const chosen = cleanTieBreaks(draft.scoring.tieBreaks).filter(k => offered.includes(k));
    const custom = draft.scoring.tieBreaks !== undefined;
    const save = (tieBreaks: TieBreak[] | undefined) => onChange({ scoring: { ...draft.scoring, tieBreaks } });
    const move = (from: number, to: number) => {
        const next = [...chosen];
        next.splice(to, 0, ...next.splice(from, 1));
        save(next);
    };

    return (
        <div className="space-y-3 md:col-span-2">
            <RuleToggle checked={custom} disabled={locked} onChange={v => save(v ? USUAL[draft.scoring.rankBy] : undefined)} label="Escolher a ordem dos desempates" hint={orderText({ ...draft.scoring, tieBreaks: custom ? chosen : undefined })} />
            {custom && (
                <>
                    <ol className="space-y-2" aria-label="Ordem dos desempates">
                        {chosen.map((key, i) => (
                            <li key={key} className="flex items-center gap-2 rounded-xl border border-white/10 bg-black/20 p-2 pl-3">
                                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-brand-500/20 text-sm font-bold text-brand-200">{i + 1}</span>
                                <span className="min-w-0 flex-1">
                                    <span className="block text-sm font-medium text-white">{TIE_BREAK_TEXT[key].label}</span>
                                    <span className="block text-xs text-slate-400">{TIE_BREAK_TEXT[key].hint}</span>
                                </span>
                                <button type="button" className={ICON_BUTTON} disabled={locked || i === 0} onClick={() => move(i, i - 1)} aria-label={`Subir ${TIE_BREAK_TEXT[key].inline}`}><ArrowUp size={16} /></button>
                                <button type="button" className={ICON_BUTTON} disabled={locked || i === chosen.length - 1} onClick={() => move(i, i + 1)} aria-label={`Descer ${TIE_BREAK_TEXT[key].inline}`}><ArrowDown size={16} /></button>
                                <button type="button" className={ICON_BUTTON} disabled={locked} onClick={() => save(chosen.filter(k => k !== key))} aria-label={`Tirar ${TIE_BREAK_TEXT[key].inline}`}><X size={16} /></button>
                            </li>
                        ))}
                    </ol>
                    <div className="flex flex-wrap gap-2">
                        {offered.filter(k => !chosen.includes(k)).map(key => (
                            <Button key={key} type="button" size="sm" variant="outline" className="h-11" disabled={locked} title={TIE_BREAK_TEXT[key].hint} onClick={() => save([...chosen, key])}>
                                <Plus size={14} /> {TIE_BREAK_TEXT[key].label}
                            </Button>
                        ))}
                    </div>
                    {!chosen.includes('draw') && <p className="text-xs text-slate-400">Sem «Sorteio» no fim, um empate absoluto na linha de apuramento aparece como aviso, para a Direção decidir.</p>}
                </>
            )}
        </div>
    );
};
