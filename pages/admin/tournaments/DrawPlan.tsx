import React from 'react';
import { Clock } from 'lucide-react';
import type { Doc } from '../../../convex/_generated/dataModel';
import { bracketSize, hasThirdPlace } from '../../../convex/lib/tournament/bracket';
import { assumedMinutes } from '../../../convex/lib/tournament/estimate';
import { entryNoun } from '../../../utils/tournamentView';
import { courtNoun, planLines, plural, timeText } from '../../../utils/tournamentText';

interface DrawPlanProps {
    tournament: Doc<'tournaments'>;
    /** Teams still in. */
    count: number;
    /** Minutes per match typed by the board; empty = the figure the site assumes. */
    minutes: string;
    onMinutes: (value: string) => void;
}

/** The formats where everyone in a group meets, and the fixed bracket. */
function classicLines(tournament: Doc<'tournaments'>, n: number): string[] {
    const { one, many } = entryNoun(tournament.teamSize);
    const court = courtNoun(tournament);
    if (tournament.format === 'league') {
        const rounds = (n % 2 === 0 ? n - 1 : n) * tournament.legs;
        const lines = [`${rounds} jornadas, ${(n * (n - 1) / 2) * tournament.legs} jogos, ${plural(Math.floor(n / 2), court.one.toLowerCase(), court.many)} por jornada.`];
        if (n % 2 === 1) lines.push(`Número ímpar de ${many}: em cada jornada ${one === 'equipa' ? 'uma' : 'um'} ${one} fica de folga (cada um folga uma vez).`);
        return lines;
    }
    if (tournament.format === 'groups' && tournament.groupMode !== 'barrage') {
        const g = tournament.groupCount ?? 2;
        return [`${g} grupos de ${Math.floor(n / g)}${n % g ? ` a ${Math.ceil(n / g)}` : ''} ${many}; passam ${tournament.qualifiersPerGroup ?? 2} por grupo para a fase final${tournament.thirdPlace ? ', com jogo do 3.º lugar' : ''}.`];
    }
    if (tournament.format !== 'knockout') return [];
    const size = bracketSize(n);
    const games = n - size / 2;
    const lines = [`Quadro de ${size}: ${games} ${games === 1 ? 'jogo' : 'jogos'} na 1.ª eliminatória${tournament.thirdPlace && hasThirdPlace(n) ? ', com jogo do 3.º lugar' : ''}.`];
    if (size > n) lines.push(`${size - n} ${size - n === 1 ? `${one} passa` : `${many} passam`} diretamente à ronda seguinte (${one === 'equipa' ? 'isentas' : 'isentos'}).`);
    return lines;
}

/** Games played to a number of points, or against the clock, last about the same: only then is a finishing time worth giving. */
const isTimed = (t: Doc<'tournaments'>) => t.scoring.targetScore !== undefined || Boolean(t.timeLimitMinutes);

/** What the draw will produce, in numbers people can check before pressing the button, and how long the day takes. */
export const DrawPlan: React.FC<DrawPlanProps> = ({ tournament, count, minutes, onMinutes }) => {
    const typed = Number(minutes);
    const perMatch = Number.isFinite(typed) && typed > 0 ? typed : undefined;
    return (
        <div className="mt-2 space-y-4">
            <ul className="space-y-1 text-sm text-slate-300">
                {[...classicLines(tournament, count), ...planLines(tournament, count)].map(line => <li key={line}>{line}</li>)}
            </ul>
            {isTimed(tournament) && (
                <div className="flex flex-col gap-3 rounded-2xl border border-white/10 bg-black/20 p-4 sm:flex-row sm:items-center">
                    <p className="flex flex-1 items-start gap-2 text-sm font-medium text-white"><Clock size={16} className="mt-0.5 shrink-0 text-brand-300" aria-hidden="true" /> {timeText(tournament, count, perMatch)}</p>
                    <label className="flex items-center gap-2 text-sm text-slate-300">
                        Minutos por jogo
                        <input type="number" inputMode="numeric" min={5} max={600} value={minutes} placeholder={String(assumedMinutes(tournament, 'league'))} onChange={e => onMinutes(e.target.value)} className="h-11 w-20 rounded-xl border border-slate-700 bg-slate-950/60 text-center text-white outline-hidden focus:border-brand-500 focus:ring-2 focus:ring-brand-500/40" />
                    </label>
                </div>
            )}
        </div>
    );
};
