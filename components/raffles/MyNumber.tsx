import React, { useId, useState } from 'react';
import { Clock3, HelpCircle, PartyPopper, Ticket } from 'lucide-react';
import { Input } from '../ui/UIComponents';
import { cn } from '../../utils/cn';
import { checkNumber, type CheckResult, type PublicPrize } from '../../utils/raffleView';

interface MyNumberProps {
    raffle: { firstNumber: number; ticketCount: number; prizes: PublicPrize[] };
}

const TONE: Record<CheckResult['tone'], { icon: React.ElementType; className: string }> = {
    win: { icon: PartyPopper, className: 'border-emerald-600/40 bg-emerald-50 text-emerald-900 dark:border-emerald-400/40 dark:bg-emerald-500/15 dark:text-emerald-100' },
    lose: { icon: Ticket, className: 'border-slate-300 bg-slate-50 text-slate-800 dark:border-white/15 dark:bg-white/5 dark:text-slate-200' },
    wait: { icon: Clock3, className: 'border-brand-500/40 bg-brand-500/10 text-slate-900 dark:text-slate-100' },
    invalid: { icon: HelpCircle, className: 'border-amber-600/40 bg-amber-50 text-amber-900 dark:border-amber-400/40 dark:bg-amber-500/10 dark:text-amber-100' },
};

/** "Did mine win?" The answer comes from the results already on the page and says nothing about who bought what. */
export const MyNumber: React.FC<MyNumberProps> = ({ raffle }) => {
    const id = useId();
    const [value, setValue] = useState('');
    const result = checkNumber(raffle, value);
    const tone = result && TONE[result.tone];

    return (
        <section className="rounded-3xl border border-slate-200 bg-white p-5 dark:border-white/10 dark:bg-white/[0.03]">
            <label htmlFor={id} className="block text-lg font-semibold text-slate-900 dark:text-white">O meu número</label>
            <p id={`${id}-hint`} className="mt-1 text-sm text-slate-600 dark:text-slate-400">Escreva o número do seu bilhete para saber se ganhou.</p>
            <Input id={id} aria-describedby={`${id}-hint`} inputMode="numeric" autoComplete="off" maxLength={7} placeholder={`Ex.: ${raffle.firstNumber + 11}`} value={value} onChange={(e) => setValue(e.target.value)} className="mt-3 text-lg tabular-nums" />
            <div role="status" className="mt-3 empty:hidden">
                {result && tone && (
                    <p className={cn('flex items-start gap-3 rounded-2xl border p-4 text-sm font-medium', tone.className)}>
                        <tone.icon size={20} aria-hidden="true" className="shrink-0" /> <span>{result.text}</span>
                    </p>
                )}
            </div>
        </section>
    );
};
