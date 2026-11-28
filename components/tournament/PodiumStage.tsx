import React from 'react';
import { Trophy } from 'lucide-react';
import { cn } from '../../utils/cn';
import { teamLabel, type ViewTeam } from '../../utils/tournamentView';

interface PodiumStageProps {
    top: (ViewTeam | undefined)[];
    /** Points per team id, shown under the name when the table counts them. */
    scores?: Map<string, number>;
    scoreLabel?: string;
}

/** Second, first, third: the order of a real podium, so the champion stands in the middle. */
const ORDER = [1, 0, 2];

const STEP = [
    { place: '1.º', height: 'h-[42vh]', tone: 'from-amber-400/40 to-amber-500/5 border-amber-300/60', medal: 'bg-amber-400 text-amber-950' },
    { place: '2.º', height: 'h-[32vh]', tone: 'from-slate-300/30 to-slate-400/5 border-slate-300/40', medal: 'bg-slate-200 text-slate-900' },
    { place: '3.º', height: 'h-[24vh]', tone: 'from-orange-400/30 to-orange-500/5 border-orange-300/40', medal: 'bg-orange-400 text-orange-950' },
];

/**
 * The podium for the venue TV at prize-giving: three steps across the whole
 * screen, names in big type and the points each team made.
 */
export const PodiumStage: React.FC<PodiumStageProps> = ({ top, scores, scoreLabel = 'pontos' }) => (
    <div className="flex h-full items-end justify-center gap-6 pb-2">
        {ORDER.map(i => {
            const team = top[i];
            if (!team) return <div key={i} className="w-1/4" />;
            const score = scores?.get(team._id);
            return (
                <div key={team._id} className="flex w-1/4 flex-col items-center gap-4 text-center">
                    {i === 0 && <Trophy size={64} className="text-amber-300" aria-hidden="true" />}
                    <div className="space-y-1">
                        <p className="text-4xl font-bold leading-tight text-white xl:text-5xl">{teamLabel(team)}</p>
                        {team.players.length > 0 && <p className="text-xl text-slate-300">{team.players.join(' · ')}</p>}
                        {score !== undefined && <p className="text-2xl tabular-nums text-slate-400">{score.toLocaleString('pt-PT')} {scoreLabel.toLowerCase()}</p>}
                    </div>
                    <div className={cn('flex w-full items-start justify-center rounded-t-3xl border border-b-0 bg-linear-to-b pt-6', STEP[i].height, STEP[i].tone)}>
                        <span className={cn('flex h-20 w-20 items-center justify-center rounded-full text-3xl font-black shadow-lg', STEP[i].medal)}>{STEP[i].place}</span>
                    </div>
                </div>
            );
        })}
    </div>
);
