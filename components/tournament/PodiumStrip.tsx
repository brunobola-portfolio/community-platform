import React from 'react';
import { Medal } from 'lucide-react';
import { cn } from '../../utils/cn';
import { teamLabel, type ViewTeam } from '../../utils/tournamentView';

interface PodiumStripProps {
    top: (ViewTeam | undefined)[];
    large?: boolean;
    className?: string;
}

const PLACES = [
    { label: '1.º lugar', medal: 'text-amber-500', ring: 'border-amber-400/50 bg-amber-400/10' },
    { label: '2.º lugar', medal: 'text-slate-400', ring: 'border-slate-400/40 bg-slate-400/10' },
    { label: '3.º lugar', medal: 'text-orange-500', ring: 'border-orange-400/40 bg-orange-400/10' },
];

/** The podium once it is known; the champion's card is the widest. */
export const PodiumStrip: React.FC<PodiumStripProps> = ({ top, large = false, className }) => (
    <div className={cn('grid gap-3 sm:grid-cols-3', className)}>
        {top.map((team, i) => team && (
            <div key={team._id} className={cn('flex items-center gap-3 rounded-2xl border p-4', PLACES[i].ring, i === 0 && 'sm:scale-[1.03]')}>
                <Medal size={large ? 44 : 30} className={PLACES[i].medal} aria-hidden="true" />
                <div className="min-w-0">
                    <div className={cn('font-bold uppercase tracking-widest text-slate-600 dark:text-slate-300', large ? 'text-base' : 'text-xs')}>{PLACES[i].label}</div>
                    <div className={cn('truncate font-semibold text-slate-900 dark:text-white', large ? 'text-3xl' : 'text-lg')}>{teamLabel(team)}</div>
                    {team.players.length > 0 && <div className="truncate text-sm text-slate-600 dark:text-slate-400">{team.players.join(' · ')}</div>}
                </div>
            </div>
        ))}
    </div>
);
