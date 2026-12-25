import React, { useState } from 'react';
import { useMutation } from 'convex/react';
import { ChevronDown, Loader2, Lock, Save, SlidersHorizontal, Trash2 } from 'lucide-react';
import { Button } from '../../../components/ui/UIComponents';
import { Field } from '../components/Field';
import { AdminSelect } from '../components/AdminSelect';
import { DeleteConfirmDialog } from '../components/DeleteConfirmDialog';
import { api } from '../../../convex/_generated/api';
import type { Doc } from '../../../convex/_generated/dataModel';
import { findPreset, presetFamilies, variantsOf } from '../../../convex/lib/tournament/rules';
import type { Event } from '../../../types';
import { VariantPicker } from './VariantPicker';
import { DayFields } from './rules/DayFields';
import { FormatFields } from './rules/FormatFields';
import { LosersFields } from './rules/LosersFields';
import { ScoringFields } from './rules/ScoringFields';
import { toArgs, withPreset, type RuleDraft } from './rules/draft';
import { useRun, type Notify } from './useRun';

interface RulesViewProps {
    event: Event;
    tournament: Doc<'tournaments'>;
    notify: Notify;
}

/**
 * The rules of this tournament. Structural ones lock at the draw (shown with
 * a padlock); fee, tables, the clock, visibility and notes change at any time.
 * A game with ready-made ways to play shows those first and folds the rest.
 */
export const RulesView: React.FC<RulesViewProps> = ({ event, tournament, notify }) => {
    const update = useMutation(api.tournaments.updateSettings);
    const remove = useMutation(api.tournaments.remove);
    const { busy, run } = useRun(notify);
    const [draft, setDraft] = useState<RuleDraft>(() => ({ ...tournament }));
    const [confirmDelete, setConfirmDelete] = useState(false);
    const locked = tournament.status !== 'setup';
    const change = (patch: Partial<RuleDraft>) => setDraft(d => ({ ...d, ...patch }));
    const preset = findPreset(draft.preset);
    const variants = variantsOf(draft.preset);
    const family = variants[0]?.id ?? preset.id;
    const section = { draft, onChange: change, locked };
    const details = (
        <div className="space-y-6">
            <FormatFields {...section} />
            <ScoringFields {...section} />
        </div>
    );

    return (
        <div className="space-y-6">
            {locked && <p className="flex items-center gap-2 rounded-xl border border-white/10 bg-white/[0.03] p-3 text-sm text-slate-300"><Lock size={16} aria-hidden="true" /> O sorteio já foi feito: formato e pontuação ficam fixos. Para os mudar, refaça o sorteio em Jogos.</p>}

            <fieldset disabled={locked} className="space-y-4 rounded-2xl border border-white/10 bg-white/[0.03] p-5">
                <legend className="px-2 text-sm font-semibold text-white">Modalidade</legend>
                <Field label="Modalidade" hint={variants.length ? undefined : preset.hint}>
                    <AdminSelect value={family} onChange={e => setDraft(d => withPreset(d, e.target.value))}>
                        {presetFamilies().map(p => <option key={p.id} value={p.id}>{p.label}</option>)}
                    </AdminSelect>
                </Field>
                <VariantPicker preset={draft.preset} disabled={locked} onPick={id => setDraft(d => withPreset(d, id))} />
            </fieldset>

            <LosersFields {...section} />

            {variants.length ? (
                <details className="group">
                    <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 rounded-2xl border border-white/10 bg-white/[0.03] px-5 py-3 text-sm font-semibold text-white focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-brand-500">
                        <SlidersHorizontal size={16} aria-hidden="true" /> Ajustar regras
                        <span className="font-normal text-slate-400">jornadas, pontos, apurados, desempates</span>
                        <ChevronDown size={16} aria-hidden="true" className="ml-auto transition group-open:rotate-180" />
                    </summary>
                    <div className="mt-4">{details}</div>
                </details>
            ) : details}

            <DayFields {...section} event={event} />

            <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-between">
                <Button variant="ghost" className="text-red-300 hover:text-red-200" onClick={() => setConfirmDelete(true)}><Trash2 size={16} /> Apagar torneio</Button>
                <Button disabled={busy} onClick={() => void run(() => update({ id: tournament._id, ...toArgs(draft, locked) }), 'Regras guardadas.')}>{busy ? <Loader2 size={16} className="animate-spin" /> : <Save size={16} />} Guardar regras</Button>
            </div>

            {confirmDelete && (
                <DeleteConfirmDialog
                    deleteConfirm={{ type: 'tournament', id: tournament._id, title: `o torneio de ${event.title}` }}
                    isDeleting={busy}
                    onCancel={() => setConfirmDelete(false)}
                    onConfirm={() => { setConfirmDelete(false); void run(() => remove({ id: tournament._id }), 'Torneio apagado. O evento e as inscrições ficaram.'); }}
                />
            )}
        </div>
    );
};
