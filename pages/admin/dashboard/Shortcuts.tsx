import React from 'react';
import { Bell, Calendar, ClipboardCheck, FileText, Flag, Gift, Handshake, Image as ImageIcon, PenTool, Trophy, Wallet, type LucideIcon } from 'lucide-react';
import type { Tab } from '../types';
import { shortcutsFor, type Shortcut } from './summary';

interface ShortcutsProps {
    areas: readonly string[];
    onSelect: (shortcut: Shortcut) => void;
}

const ICONS: Partial<Record<Tab, LucideIcon>> = {
    events: Calendar, news: FileText, registrations: ClipboardCheck, tournaments: Trophy, 'member-quotas': Wallet,
    notifications: Bell, gallery: ImageIcon, raffles: Gift, sponsors: Handshake, clubs: Flag,
};

/** What this person most often comes to do, one tap away. */
export const Shortcuts: React.FC<ShortcutsProps> = ({ areas, onSelect }) => (
    <nav aria-label="Atalhos" className="grid grid-cols-2 gap-3 lg:grid-cols-3">
        {shortcutsFor(areas).map(shortcut => {
            const Icon = ICONS[shortcut.tab] ?? PenTool;
            return (
                <button
                    key={shortcut.tab}
                    type="button"
                    onClick={() => onSelect(shortcut)}
                    className="flex min-h-14 items-center gap-3 rounded-2xl border border-white/10 bg-dark-surface px-4 py-3 text-left text-sm font-semibold text-white transition-colors hover:border-brand-500/50 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-brand-500"
                >
                    <Icon size={18} className="shrink-0 text-brand-400" aria-hidden="true" /> {shortcut.label}
                </button>
            );
        })}
    </nav>
);
