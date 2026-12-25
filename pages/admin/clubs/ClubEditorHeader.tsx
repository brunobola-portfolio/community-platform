import React, { useState } from 'react';
import { useMutation } from 'convex/react';
import { ArrowLeft, ExternalLink, Eye, EyeOff, Globe, Loader2 } from 'lucide-react';
import { Button } from '../../../components/ui/UIComponents';
import { useData } from '../../../context/DataContext';
import { api } from '../../../convex/_generated/api';
import { clubPath } from '../../../utils/share';
import { ConfirmAction } from '../tournaments/ConfirmAction';
import { useRun, type Notify } from '../tournaments/useRun';
import { joinList, missingForPage, type AdminClub } from './clubForm';
import { ClubStatusBadge } from './ClubRow';

interface ClubEditorHeaderProps {
    club: AdminClub;
    dirty: boolean;
    notify: Notify;
    onBack: () => void;
}

/** Which club this is, whether the public sees it, and the one button that changes that. */
export const ClubEditorHeader: React.FC<ClubEditorHeaderProps> = ({ club, dirty, notify, onBack }) => {
    const update = useMutation(api.clubs.update);
    const { logActivity } = useData();
    const { busy, run } = useRun(notify);
    const [askHide, setAskHide] = useState(false);
    const missing = missingForPage(club);

    const setPublished = async (published: boolean) => {
        const result = await run(() => update({ id: club._id, published }), published ? 'Página publicada. Já aparece em Clubes, no menu do site.' : 'Página escondida do site.');
        if (!result.ok) return;
        setAskHide(false);
        logActivity('update', 'Clube', `${published ? 'Clube publicado' : 'Clube escondido'}: ${club.name}`);
    };

    return (
        <header className="space-y-4">
            <button type="button" onClick={onBack} className="inline-flex min-h-11 items-center gap-1.5 rounded-lg text-sm text-slate-400 hover:text-white focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-brand-500"><ArrowLeft size={16} aria-hidden="true" /> Todos os clubes</button>
            <div className="flex flex-col gap-4 rounded-3xl border border-white/10 bg-linear-to-br from-brand-950/50 via-slate-950/40 to-transparent p-5 md:flex-row md:items-center md:justify-between md:p-6">
                <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-3"><h2 className="text-2xl font-semibold text-white">{club.name}</h2><ClubStatusBadge published={club.published} /></div>
                    <p className="mt-1 text-sm text-slate-400">{club.modality} · {clubPath(club.slug)}</p>
                </div>
                <div className="flex flex-wrap gap-2">
                    <Button variant="outline" onClick={() => window.open(clubPath(club.slug), '_blank', 'noopener')}>
                        {club.published ? <><ExternalLink size={16} /> Ver página</> : <><Eye size={16} /> Pré-visualizar</>}
                    </Button>
                    {club.published
                        ? <Button variant="ghost" disabled={busy} onClick={() => setAskHide(true)}><EyeOff size={16} /> Esconder</Button>
                        : <Button disabled={busy || dirty} title={dirty ? 'Guarde as alterações antes de publicar' : undefined} onClick={() => void setPublished(true)}>{busy ? <Loader2 size={16} className="animate-spin" /> : <><Globe size={16} /> Publicar</>}</Button>}
                </div>
            </div>
            {!club.published && (
                <p className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-sm leading-relaxed text-amber-100">
                    A página está em rascunho: o público ainda não a vê. {missing.length ? `Para ficar completa, falta ${joinList(missing)}.` : 'Está completa e pronta a publicar.'}
                </p>
            )}
            {askHide && (
                <ConfirmAction
                    icon={<EyeOff size={20} />}
                    eyebrow="Página do clube"
                    title="Esconder a página?"
                    description="Sai do menu e da lista de clubes, e as ligações partilhadas deixam de abrir. Os eventos continuam na agenda."
                    confirmLabel="Esconder"
                    tone="warning"
                    busy={busy}
                    onCancel={() => setAskHide(false)}
                    onConfirm={() => void setPublished(false)}
                >
                    <p className="text-sm text-slate-400">Nada se apaga. Pode voltar a publicar quando quiser.</p>
                </ConfirmAction>
            )}
        </header>
    );
};
