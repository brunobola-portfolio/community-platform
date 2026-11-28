import React, { useState } from 'react';
import { useMutation } from 'convex/react';
import { Loader2, Lock, Save, Trash2 } from 'lucide-react';
import { Button } from '../../../components/ui/UIComponents';
import { Field } from '../components/Field';
import { AdminSelect } from '../components/AdminSelect';
import { DeleteConfirmDialog } from '../components/DeleteConfirmDialog';
import { STD_INPUT_CLASS } from '../constants';
import { api } from '../../../convex/_generated/api';
import type { Doc } from '../../../convex/_generated/dataModel';
import { FORMAT_LABELS, SUECA_GAME_OPTIONS, SUECA_POINTS_PER_GAME, TOURNAMENT_PRESETS, findPreset, type TournamentFormat } from '../../../convex/lib/tournament/rules';
import type { Event } from '../../../types';
import { useRun, type Notify } from './useRun';

interface RulesViewProps {
    event: Event;
    tournament: Doc<'tournaments'>;
    notify: Notify;
}

type Draft = Pick<Doc<'tournaments'>, 'preset' | 'format' | 'legs' | 'teamSize' | 'scoreLabel' | 'gamesPerMatch' | 'scoring' | 'groupCount' | 'qualifiersPerGroup' | 'thirdPlace' | 'tables' | 'feePerPlayer' | 'publicResults' | 'showPlayers' | 'notes'>;

const Toggle: React.FC<{ checked: boolean; onChange: (v: boolean) => void; label: string; hint: string; disabled?: boolean }> = ({ checked, onChange, label, hint, disabled }) => (
    <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-white/10 bg-black/20 p-3">
        <input type="checkbox" checked={checked} disabled={disabled} onChange={e => onChange(e.target.checked)} className="mt-0.5 h-5 w-5 accent-brand-500" />
        <span><span className="block text-sm font-medium text-white">{label}</span><span className="block text-xs text-slate-400">{hint}</span></span>
    </label>
);

/**
 * The rules of this tournament. Structural ones lock at the draw (shown with
 * a padlock); fee, tables, visibility and notes change at any time.
 */
export const RulesView: React.FC<RulesViewProps> = ({ event, tournament, notify }) => {
    const update = useMutation(api.tournaments.updateSettings);
    const remove = useMutation(api.tournaments.remove);
    const { busy, run } = useRun(notify);
    const [draft, setDraft] = useState<Draft>(() => ({ ...tournament }));
    const [confirmDelete, setConfirmDelete] = useState(false);
    const locked = tournament.status !== 'setup';
    const set = <K extends keyof Draft>(key: K, value: Draft[K]) => setDraft(d => ({ ...d, [key]: value }));
    const setScoring = (patch: Partial<Draft['scoring']>) => setDraft(d => ({ ...d, scoring: { ...d.scoring, ...patch } }));
    const sueca = draft.scoring.fixedTotal !== undefined;

    const applyPreset = (id: string) => {
        const p = findPreset(id);
        setDraft(d => ({ ...d, preset: p.id, format: p.format, scoreLabel: p.scoreLabel, gamesPerMatch: p.gamesPerMatch, scoring: p.scoring, thirdPlace: p.format !== 'league', groupCount: p.format === 'groups' ? d.groupCount ?? 2 : d.groupCount, qualifiersPerGroup: p.format === 'groups' ? d.qualifiersPerGroup ?? 2 : d.qualifiersPerGroup }));
    };

    const save = () => {
        const common = { id: tournament._id, tables: draft.tables ?? 0, feePerPlayer: draft.feePerPlayer ?? 0, publicResults: draft.publicResults, showPlayers: draft.showPlayers, notes: draft.notes ?? '', scoreLabel: draft.scoreLabel };
        const structural = locked ? {} : { preset: draft.preset, format: draft.format, legs: draft.legs, teamSize: draft.teamSize, gamesPerMatch: draft.gamesPerMatch, scoring: draft.scoring, groupCount: draft.groupCount, qualifiersPerGroup: draft.qualifiersPerGroup, thirdPlace: draft.thirdPlace };
        void run(() => update({ ...common, ...structural }), 'Regras guardadas.');
    };

    const num = (value: string) => (value === '' ? undefined : Number(value));

    return (
        <div className="space-y-6">
            {locked && <p className="flex items-center gap-2 rounded-xl border border-white/10 bg-white/[0.03] p-3 text-sm text-slate-300"><Lock size={16} aria-hidden="true" /> O sorteio já foi feito: formato e pontuação ficam fixos. Para os mudar, refaça o sorteio em Jogos.</p>}

            <fieldset disabled={locked} className="grid gap-4 rounded-2xl border border-white/10 bg-white/[0.03] p-5 md:grid-cols-2">
                <legend className="px-2 text-sm font-semibold text-white">Formato</legend>
                <Field label="Modalidade" hint={findPreset(draft.preset).hint}>
                    <AdminSelect value={draft.preset} onChange={e => applyPreset(e.target.value)}>
                        {TOURNAMENT_PRESETS.map(p => <option key={p.id} value={p.id}>{p.label}</option>)}
                    </AdminSelect>
                </Field>
                <Field label="Formato">
                    <AdminSelect value={draft.format} onChange={e => set('format', e.target.value as TournamentFormat)}>
                        {(Object.keys(FORMAT_LABELS) as TournamentFormat[]).map(f => <option key={f} value={f}>{FORMAT_LABELS[f]}</option>)}
                    </AdminSelect>
                </Field>
                <Field label="Jogadores por equipa">
                    <input type="number" min={1} max={20} value={draft.teamSize} onChange={e => set('teamSize', Number(e.target.value) || 1)} className={STD_INPUT_CLASS} />
                </Field>
                {draft.format !== 'knockout' && (
                    <Field label="Voltas" hint="Duas voltas: cada par joga duas vezes.">
                        <AdminSelect value={draft.legs} onChange={e => set('legs', Number(e.target.value))}>
                            <option value={1}>Uma volta</option>
                            <option value={2}>Duas voltas</option>
                        </AdminSelect>
                    </Field>
                )}
                {draft.format === 'groups' && (
                    <>
                        <Field label="Número de grupos"><input type="number" min={1} max={16} value={draft.groupCount ?? 2} onChange={e => set('groupCount', Number(e.target.value) || 1)} className={STD_INPUT_CLASS} /></Field>
                        <Field label="Apurados por grupo"><input type="number" min={1} max={8} value={draft.qualifiersPerGroup ?? 2} onChange={e => set('qualifiersPerGroup', Number(e.target.value) || 1)} className={STD_INPUT_CLASS} /></Field>
                    </>
                )}
                {draft.format !== 'league' && <Toggle checked={draft.thirdPlace} onChange={v => set('thirdPlace', v)} label="Jogo do 3.º e 4.º lugar" hint="Os vencidos das meias-finais disputam o último lugar do pódio." disabled={locked} />}
            </fieldset>

            <fieldset disabled={locked} className="grid gap-4 rounded-2xl border border-white/10 bg-white/[0.03] p-5 md:grid-cols-2">
                <legend className="px-2 text-sm font-semibold text-white">Pontuação</legend>
                <Toggle checked={sueca} disabled={locked} onChange={v => setDraft(d => ({ ...d, gamesPerMatch: v ? d.gamesPerMatch ?? 5 : undefined, scoring: { ...d.scoring, fixedTotal: v ? (d.gamesPerMatch ?? 5) * SUECA_POINTS_PER_GAME : undefined } }))} label="Total fixo por encontro (Sueca)" hint="Cada jogo vale 120 pontos; ao escrever os pontos de uma dupla, a outra fica com o resto." />
                {sueca ? (
                    <Field label="Jogos por encontro" hint={`Total do encontro: ${(draft.gamesPerMatch ?? 5) * SUECA_POINTS_PER_GAME} pontos.`}>
                        <AdminSelect value={draft.gamesPerMatch ?? 5} onChange={e => { const g = Number(e.target.value); setDraft(d => ({ ...d, gamesPerMatch: g, scoring: { ...d.scoring, fixedTotal: g * SUECA_POINTS_PER_GAME } })); }}>
                            {SUECA_GAME_OPTIONS.map(g => <option key={g} value={g}>{g} jogos</option>)}
                        </AdminSelect>
                    </Field>
                ) : <div />}
                <Field label="A classificação ordena por">
                    <AdminSelect value={draft.scoring.rankBy} onChange={e => setScoring({ rankBy: e.target.value as Draft['scoring']['rankBy'] })}>
                        <option value="scored">Total de pontos marcados (Sueca tradicional)</option>
                        <option value="points">Pontos de jogo: vitória, empate, derrota</option>
                    </AdminSelect>
                </Field>
                <Toggle checked={draft.scoring.allowDraws} disabled={locked} onChange={v => setScoring({ allowDraws: v })} label="Há empates" hint="Nas eliminatórias nunca há: pede-se quem passa." />
                {draft.scoring.rankBy === 'points' && (
                    <div className="grid grid-cols-3 gap-3 md:col-span-2">
                        <Field label="Vitória"><input type="number" min={0} max={100} value={draft.scoring.winPoints} onChange={e => setScoring({ winPoints: Number(e.target.value) })} className={STD_INPUT_CLASS} /></Field>
                        <Field label="Empate"><input type="number" min={0} max={100} value={draft.scoring.drawPoints} onChange={e => setScoring({ drawPoints: Number(e.target.value) })} className={STD_INPUT_CLASS} /></Field>
                        <Field label="Derrota"><input type="number" min={0} max={100} value={draft.scoring.lossPoints} onChange={e => setScoring({ lossPoints: Number(e.target.value) })} className={STD_INPUT_CLASS} /></Field>
                    </div>
                )}
            </fieldset>

            <fieldset className="grid gap-4 rounded-2xl border border-white/10 bg-white/[0.03] p-5 md:grid-cols-2">
                <legend className="px-2 text-sm font-semibold text-white">No dia</legend>
                <Field label="Nome do resultado" hint="Pontos, Golos, Frames…"><input maxLength={30} value={draft.scoreLabel} onChange={e => set('scoreLabel', e.target.value)} className={STD_INPUT_CLASS} /></Field>
                <Field label="Mesas ou campos disponíveis" hint="Vazio: uma mesa por jogo. Menos mesas = jogos em espera."><input type="number" min={0} max={200} value={draft.tables ?? ''} onChange={e => set('tables', num(e.target.value))} className={STD_INPUT_CLASS} /></Field>
                <Field label="Inscrição por jogador (€)" hint={event.entryPrice ? `O evento indica ${event.entryPrice} €.` : undefined}><input type="number" min={0} step="0.5" value={draft.feePerPlayer ?? ''} onChange={e => set('feePerPlayer', num(e.target.value))} className={STD_INPUT_CLASS} /></Field>
                <Field label="Notas internas" hint="Prémios, árbitro, horários. Não aparecem no site."><textarea rows={3} maxLength={2000} value={draft.notes ?? ''} onChange={e => set('notes', e.target.value)} className={STD_INPUT_CLASS} /></Field>
                <Toggle checked={draft.publicResults} onChange={v => set('publicResults', v)} label="Classificação ao vivo no site" hint="Página pública com jogos e tabela, atualizada a cada resultado." />
                <Toggle checked={draft.showPlayers} onChange={v => set('showPlayers', v)} label="Mostrar nomes dos jogadores no site" hint="Desligado: o site mostra a letra e o nome da equipa; equipas sem nome aparecem como «Equipa A»." />
            </fieldset>

            <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-between">
                <Button variant="ghost" className="text-red-300 hover:text-red-200" onClick={() => setConfirmDelete(true)}><Trash2 size={16} /> Apagar torneio</Button>
                <Button disabled={busy} onClick={save}>{busy ? <Loader2 size={16} className="animate-spin" /> : <Save size={16} />} Guardar regras</Button>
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
