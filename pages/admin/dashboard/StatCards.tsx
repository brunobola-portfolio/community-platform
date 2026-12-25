import React from 'react';
import { useQuery } from 'convex/react';
import { Activity, CalendarDays, CheckCircle2, FileText, Server, Wallet } from 'lucide-react';
import { api } from '../../../convex/_generated/api';
import type { AdminDashboardProps } from '../types';
import { AIMonthTile } from '../ai/AIMonthTile';
import { StatCard } from './StatCard';

/** Real members and their quotas; the team shown on the site is another list. */
const MembersCard: React.FC = () => {
    const profiles = useQuery(api.memberProfiles.list);
    const year = new Date().getFullYear();
    const paid = profiles?.filter(p => Number(p.quotaPaidUntil) >= year).length ?? 0;
    return (
        <StatCard
            label="Sócios registados"
            value={profiles ? profiles.length : '…'}
            icon={<Wallet className="text-brand-500/50" size={20} aria-hidden="true" />}
            gradient="from-dark-surface to-brand-900/10"
            footer={profiles ? `${paid} com a quota de ${year} paga` : 'A contar…'}
        />
    );
};

const SystemCard: React.FC<Pick<AdminDashboardProps, 'aiStats'>> = ({ aiStats }) => (
    <StatCard
        label="Sistema"
        value={<span className="flex items-center gap-2 text-xl"><span className="h-2 w-2 animate-pulse rounded-full bg-green-500" aria-hidden="true" /> Operacional</span>}
        icon={<Server className="text-blue-400/50" size={20} aria-hidden="true" />}
        gradient="from-dark-surface to-blue-900/10"
        footer={aiStats?.avgLatency != null ? `Assistente IA: ${(aiStats.avgLatency / 1000).toFixed(1)}s de resposta média` : 'Backend Convex em tempo real'}
    />
);

type StatCardsProps = Pick<AdminDashboardProps, 'areas' | 'dashboardStats' | 'aiStats'> & { upcomingCount: number };

/** One card per thing the person looks after; nothing about areas they cannot open. */
export const StatCards: React.FC<StatCardsProps> = ({ areas, dashboardStats, aiStats, upcomingCount }) => {
    const { confirmedRegistrations, pendingRegistrations, publishedPosts, draftPosts } = dashboardStats;
    const can = (area: string) => areas.includes(area);
    return (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {can('events') && (
                <>
                    <StatCard label="Próximos eventos" value={upcomingCount} icon={<CalendarDays className="text-brand-500/50" size={20} aria-hidden="true" />} gradient="from-dark-surface to-brand-900/10" footer="Na agenda, com rascunhos" />
                    <StatCard label="Inscrições confirmadas" value={confirmedRegistrations} icon={<CheckCircle2 className="text-emerald-500/50" size={20} aria-hidden="true" />} gradient="from-dark-surface to-emerald-900/10" footer="Em todos os eventos" />
                    <StatCard label="Inscrições por confirmar" value={pendingRegistrations.length} icon={<Activity className="text-amber-500/50" size={20} aria-hidden="true" />} gradient="from-dark-surface to-amber-900/10" footer={pendingRegistrations.length ? 'Estão em «Por tratar», aqui em baixo' : 'Tudo em dia'} />
                </>
            )}
            {can('members') && <MembersCard />}
            {can('news') && <StatCard label="Notícias publicadas" value={publishedPosts} icon={<FileText className="text-sky-400/50" size={20} aria-hidden="true" />} gradient="from-dark-surface to-sky-900/10" footer={draftPosts === 1 ? '1 rascunho por publicar' : `${draftPosts} rascunhos por publicar`} />}
            {can('settings') && <SystemCard aiStats={aiStats} />}
            {can('ai') && <AIMonthTile />}
        </div>
    );
};
