import React, { useEffect, useRef, useState } from 'react';
import { ChevronDown, Printer } from 'lucide-react';
import { Button } from '../../../components/ui/UIComponents';
import { useData } from '../../../context/DataContext';
import { printDoorList } from '../../../utils/doorList';
import { roundSheetsHtml, standingsHtml, teamsHtml, type PrintContext } from '../../../utils/tournamentPrint';
import { absoluteUrl, formatEventDate, tournamentPath } from '../../../utils/share';
import type { Doc } from '../../../convex/_generated/dataModel';
import type { ViewMatch, ViewTeam } from '../../../utils/tournamentView';
import type { Event } from '../../../types';
import type { Notify } from './useRun';

interface PrintMenuProps {
    event: Event;
    tournament: Doc<'tournaments'>;
    teams: ViewTeam[];
    matches: ViewMatch[];
    notify: Notify;
}

/** The three printouts of the day, branded with the association's name, logo and colour. */
export const PrintMenu: React.FC<PrintMenuProps> = ({ event, tournament, teams, matches, notify }) => {
    const { settings } = useData();
    const [open, setOpen] = useState(false);
    const ref = useRef<HTMLDivElement>(null);

    useEffect(() => {
        if (!open) return;
        const close = (e: MouseEvent | KeyboardEvent) => {
            if (e instanceof KeyboardEvent ? e.key === 'Escape' : !ref.current?.contains(e.target as Node)) setOpen(false);
        };
        document.addEventListener('mousedown', close);
        document.addEventListener('keydown', close);
        return () => { document.removeEventListener('mousedown', close); document.removeEventListener('keydown', close); };
    }, [open]);

    const context = (): PrintContext => ({
        brand: {
            siteName: settings.siteName,
            // The print window has no base URL of its own: give it an absolute one
            logoUrl: settings.logoUrl ? new URL(settings.logoUrl, window.location.origin).href : undefined,
            color: settings.brandColor,
        },
        title: event.title,
        when: `${formatEventDate(event.date)} · ${event.location}`,
        tournament,
        teams,
        matches,
        liveUrl: tournament.publicResults && event.status !== 'draft' ? absoluteUrl(tournamentPath(event.slug)) : undefined,
    });

    const print = (html: string) => {
        setOpen(false);
        if (!printDoorList(html)) notify('O browser bloqueou a janela de impressão. Permita janelas para este site e tente de novo.', 'error');
    };

    const items = [
        { label: 'Folhas das jornadas', hint: 'Uma página por jornada, com mesas e quadrados para os pontos.', disabled: !matches.length, html: () => roundSheetsHtml(context()) },
        { label: 'Classificação', hint: 'A tabela neste momento.', disabled: !teams.length, html: () => standingsHtml(context(), new Date().toLocaleString('pt-PT')) },
        { label: 'Equipas e pagamentos', hint: 'Para a mesa das inscrições.', disabled: !teams.length, html: () => teamsHtml(context()) },
    ];

    return (
        <div ref={ref} className="relative">
            <Button size="sm" variant="outline" aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen(o => !o)}>
                <Printer size={14} /> Imprimir <ChevronDown size={14} />
            </Button>
            {open && (
                <div role="menu" className="absolute right-0 z-30 mt-2 w-72 overflow-hidden rounded-2xl border border-white/10 bg-slate-950 shadow-2xl">
                    {items.map(item => (
                        <button key={item.label} type="button" role="menuitem" disabled={item.disabled} onClick={() => print(item.html())} className="block w-full px-4 py-3 text-left hover:bg-white/5 focus-visible:bg-white/5 focus-visible:outline-hidden disabled:opacity-40">
                            <span className="block text-sm font-medium text-white">{item.label}</span>
                            <span className="block text-xs text-slate-400">{item.hint}</span>
                        </button>
                    ))}
                </div>
            )}
        </div>
    );
};
