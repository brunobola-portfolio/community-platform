import React from 'react';

interface StatCardProps {
    label: string;
    value: React.ReactNode;
    icon: React.ReactNode;
    gradient: string;
    footer: React.ReactNode;
}

export const StatCard: React.FC<StatCardProps> = ({ label, value, icon, gradient, footer }) => (
    <div className={`relative overflow-hidden rounded-2xl border border-white/10 bg-linear-to-br ${gradient} p-5 shadow-lg`}>
        <div className="flex items-start justify-between">
            <p className="text-xs font-bold uppercase text-slate-400">{label}</p>
            {icon}
        </div>
        <p className="mt-2 text-3xl font-bold tabular-nums text-white">{value}</p>
        <div className="mt-2 text-xs text-slate-400">{footer}</div>
    </div>
);
