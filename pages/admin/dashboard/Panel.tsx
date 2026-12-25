import React from 'react';

interface PanelProps {
    icon: React.ReactNode;
    title: string;
    children: React.ReactNode;
}

export const Panel: React.FC<PanelProps> = ({ icon, title, children }) => (
    <section className="flex max-h-112 flex-col rounded-2xl border border-white/10 bg-dark-surface p-5 shadow-lg sm:p-6">
        <h2 className="mb-4 flex items-center gap-2 font-bold text-white">{icon} {title}</h2>
        <div className="custom-scrollbar min-h-0 flex-1 overflow-y-auto pr-1">{children}</div>
    </section>
);
