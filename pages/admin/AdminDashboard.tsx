import React, { useMemo } from 'react';
import { useQuery } from 'convex/react';
import { Flag } from 'lucide-react';
import { api } from '../../convex/_generated/api';
import { PlatformVersionCard } from './components/PlatformVersionCard';
import { ActivityLogPanel } from './dashboard/ActivityLogPanel';
import { PendingPanel } from './dashboard/PendingPanel';
import { Shortcuts } from './dashboard/Shortcuts';
import { StatCards } from './dashboard/StatCards';
import { UpcomingPanel } from './dashboard/UpcomingPanel';
import { upcomingEvents } from './dashboard/summary';
import type { AdminDashboardProps } from './types';

/** Says whose events these are, or the numbers below would look wrong to someone limited to some clubs. */
const ClubsNote: React.FC = () => {
    const clubs = useQuery(api.access.clubOptions);
    if (!clubs) return null;
    return (
        <p className="flex items-start gap-3 rounded-2xl border border-white/10 bg-white/5 p-4 text-sm text-slate-300">
            <Flag size={18} className="mt-0.5 shrink-0 text-brand-400" aria-hidden="true" />
            {clubs.length
                ? <span>Está a gerir os eventos de <strong className="text-white">{clubs.map(c => c.name).join(', ')}</strong>.</span>
                : <span>Ainda não tem nenhum clube atribuído. Peça a um administrador que o escolha em Acessos.</span>}
        </p>
    );
};

/** Início: what needs attention today, limited to what the signed-in person looks after. */
export const AdminDashboard: React.FC<AdminDashboardProps> = ({
    areas, limitedToClubs, events, registrations, dashboardStats, activityLogs, aiStats,
    onViewRegistration, onShortcut, onNewEvent, onOpenRegistrations, onOpenTournament,
}) => {
    const upcoming = useMemo(() => upcomingEvents(events, registrations), [events, registrations]);
    const eventTitles = useMemo(() => new Map(events.map(e => [e.id, e.title])), [events]);
    const can = (area: string) => areas.includes(area);

    return (
        <div className="animate-fade-in-up space-y-6 md:space-y-8">
            {limitedToClubs && <ClubsNote />}
            <Shortcuts areas={areas} onSelect={onShortcut} />
            <StatCards areas={areas} dashboardStats={dashboardStats} aiStats={aiStats} upcomingCount={upcoming.length} />
            <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-2">
                {can('events') && (
                    <>
                        <PendingPanel pending={dashboardStats.pendingRegistrations} eventTitles={eventTitles} onView={onViewRegistration} />
                        <UpcomingPanel events={upcoming} onOpenRegistrations={onOpenRegistrations} onOpenTournament={onOpenTournament} onNewEvent={onNewEvent} />
                    </>
                )}
                {can('logs') && <ActivityLogPanel logs={activityLogs} />}
                {can('settings') && <PlatformVersionCard />}
            </div>
        </div>
    );
};
