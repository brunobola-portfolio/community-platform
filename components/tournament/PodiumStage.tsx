import React from 'react';
import { Trophy } from 'lucide-react';
import { cn } from '../../utils/cn';
import { teamLabel, type PodiumPlace } from '../../utils/tournamentView';

interface PodiumStageProps {
    top: PodiumPlace[];
    /** Points per team id, shown under the name when the table counts them. */
    scores?: Map<string, number>;
    scoreLabel?: string;
}

/** Second, first, third: the order of a real podium, so the champion stands in the middle. */
const ORDER = [2, 1, 3];
/** Names one step can hold before they would run off the top of the screen. */
const MAX_ON_STEP = 5;

const STEP = [
    { place: '1.º', height: 'h-[24vh] lg:h-[42vh]', tone: 'from-amber-400/40 to-amber-500/5 border-amber-300/60', medal: 'bg-amber-400 text-amber-950' },
    { place: '2.º', height: 'h-[17vh] lg:h-[32vh]', tone: 'from-slate-300/30 to-slate-400/5 border-slate-300/40', medal: 'bg-slate-200 text-slate-900' },
    { place: '3.º', height: 'h-[12vh] lg:h-[24vh]', tone: 'from-orange-400/30 to-orange-500/5 border-orange-300/40', medal: 'bg-orange-400 text-orange-950' },
];

interface StepNamesProps { entries: PodiumPlace[]; scores?: Map<string, number>; scoreLabel: string }

/** Who stands on a step: one team in the biggest type, or several that share the place. */
const StepNames: React.FC<StepNamesProps> = ({ entries, scores, scoreLabel }) => {
    const shared = entries.length > 1;
    const score = scores?.get(entries[0].team._id);
    return (
        <div className="space-y-3">
            {entries.slice(0, MAX_ON_STEP).map(({ team }) => (
                <div key={team._id} className="space-y-1">
                    <p className={cn('break-words font-bold leading-tight text-white', shared ? 'text-base sm:text-xl lg:text-2xl xl:text-3xl' : 'text-lg sm:text-2xl lg:text-4xl xl:text-5xl')}>{teamLabel(team)}</p>
                    {team.players.length > 0 && entries.length <= 2 && <p className="text-xs text-slate-300 sm:text-base lg:text-xl">{team.players.join(' · ')}</p>}
                </div>
            ))}
            {entries.length > MAX_ON_STEP && <p className="text-sm text-slate-300 lg:text-xl">e mais {entries.length - MAX_ON_STEP}</p>}
            {score !== undefined && <p className="text-sm tabular-nums text-slate-400 sm:text-lg lg:text-2xl">{score.toLocaleString('pt-PT')} {scoreLabel.toLowerCase()}</p>}
        </div>
    );
};

/**
 * The podium for the venue TV at prize-giving: three steps across the whole
 * screen, names in big type and the points each team made. Two champions
 * share the first step, and the second stays empty.
 */
export const PodiumStage: React.FC<PodiumStageProps> = ({ top, scores, scoreLabel = 'pontos' }) => (
    <div className="flex min-h-[80%] items-end justify-center gap-2 pb-2 sm:gap-4 lg:h-full lg:gap-6">
        {ORDER.map(place => {
            const entries = top.filter(p => p.place === place);
            const step = STEP[place - 1];
            if (!entries.length) return <div key={place} className="w-1/3 lg:w-1/4" />;
            return (
                <div key={place} className="flex w-1/3 min-w-0 flex-col items-center gap-3 text-center lg:w-1/4 lg:gap-4">
                    {place === 1 && <Trophy className="h-10 w-10 text-amber-300 lg:h-16 lg:w-16" aria-hidden="true" />}
                    <StepNames entries={entries} scores={scores} scoreLabel={scoreLabel} />
                    <div className={cn('flex w-full items-start justify-center rounded-t-3xl border border-b-0 bg-linear-to-b pt-4 lg:pt-6', step.height, step.tone)}>
                        <span className={cn('flex h-12 w-12 items-center justify-center rounded-full text-lg lg:h-20 lg:w-20 lg:text-3xl font-black shadow-lg', step.medal)}>{step.place}</span>
                    </div>
                </div>
            );
        })}
    </div>
);
