import React, { useEffect, useRef, useState } from 'react';
import { ChevronDown, Printer } from 'lucide-react';
import { Button } from '../../../components/ui/UIComponents';
import { useData } from '../../../context/DataContext';
import { bracketHtml, howToHtml, roundSheetsHtml, standingsHtml, teamsHtml, type PrintContext } from '../../../utils/tournamentPrint';
import { printPage } from '../../../utils/tournamentPrintPage';
import { courtNoun } from '../../../utils/tournamentText';
import { CertificatesModal } from './CertificatesModal';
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

/**
 * The printouts of the day and the certificates, branded with the association's name, logo and colour.
 * The list hangs from the row of buttons (the closest positioned parent): on a phone this button may
 * sit at either side, and a list tied to it would leave the screen.
 */
export const PrintMenu: React.FC<PrintMenuProps> = ({ event, tournament, teams, matches, notify }) => {
    const { settings } = useData();
    const [open, setOpen] = useState(false);
    const [certificates, setCertificates] = useState(false);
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
        date: event.date,
        location: event.location,
        tournament,
        teams,
        matches,
        onePerson: (event.teamSize ?? 1) < 2,
        liveUrl: tournament.publicResults && event.status !== 'draft' ? absoluteUrl(tournamentPath(event.slug)) : undefined,
    });

    const print = (html: string) => {
        setOpen(false);
        if (!printPage(html)) notify('O browser bloqueou a janela de impressão. Permita janelas para este site e tente de novo.', 'error');
    };

    const items = [
        { label: 'Como se joga', hint: 'As regras deste torneio por palavras, para afixar antes do sorteio.', disabled: false, html: () => howToHtml(context()) },
        { label: 'Folhas das jornadas', hint: `Uma página por jornada, com ${courtNoun(tournament).many} e quadrados para os pontos.`, disabled: !matches.length, html: () => roundSheetsHtml(context()) },
        { label: 'Classificação', hint: 'A tabela neste momento.', disabled: !teams.length, html: () => standingsHtml(context(), new Date().toLocaleString('pt-PT')) },
        ...(matches.some(m => m.stage === 'knockout') ? [{ label: 'Quadro', hint: 'A fase final numa folha horizontal, para afixar.', disabled: false, html: () => bracketHtml(context()) }] : []),
        { label: 'Equipas e pagamentos', hint: 'Para a mesa das inscrições.', disabled: !teams.length, html: () => teamsHtml(context()) },
    ];

    return (
        <div ref={ref}>
            <Button size="sm" variant="outline" aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen(o => !o)}>
                <Printer size={14} /> Imprimir <ChevronDown size={14} />
            </Button>
            {open && (
                <div role="menu" className="absolute inset-x-0 top-full z-30 mt-2 overflow-hidden sm:right-auto sm:w-72 xl:left-auto xl:right-0 rounded-2xl border border-white/10 bg-slate-950 shadow-2xl">
                    {items.map(item => (
                        <button key={item.label} type="button" role="menuitem" disabled={item.disabled} onClick={() => print(item.html())} className="block w-full px-4 py-3 text-left hover:bg-white/5 focus-visible:bg-white/5 focus-visible:outline-hidden disabled:opacity-40">
                            <span className="block text-sm font-medium text-white">{item.label}</span>
                            <span className="block text-xs text-slate-400">{item.hint}</span>
                        </button>
                    ))}
                    <button type="button" role="menuitem" disabled={!teams.length} onClick={() => { setOpen(false); setCertificates(true); }} className="block w-full border-t border-white/10 px-4 py-3 text-left hover:bg-white/5 focus-visible:bg-white/5 focus-visible:outline-hidden disabled:opacity-40">
                        <span className="block text-sm font-medium text-white">Certificados…</span>
                        <span className="block text-xs text-slate-400">Participação e pódio, por jogador ou por equipa.</span>
                    </button>
                </div>
            )}
            {certificates && <CertificatesModal context={context()} onPrint={print} onClose={() => setCertificates(false)} />}
        </div>
    );
};
