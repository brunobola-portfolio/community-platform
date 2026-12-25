import React, { useState } from 'react';
import { useMutation } from 'convex/react';
import { Loader2, Users } from 'lucide-react';
import { Button, Modal } from '../../../components/ui/UIComponents';
import { Field } from '../components/Field';
import { STD_INPUT_CLASS } from '../constants';
import { api } from '../../../convex/_generated/api';
import type { Doc, Id } from '../../../convex/_generated/dataModel';
import type { ViewTeam } from '../../../utils/tournamentView';
import { errorText, type Notify } from './useRun';

interface TeamModalProps {
    tournament: Doc<'tournaments'>;
    team?: ViewTeam;
    /** Clubs already written on other teams, offered while typing so they stay spelled the same. */
    clubs: string[];
    notify: Notify;
    onClose: () => void;
}

const FORM_ID = 'tournament-team-form';

/** Adds or corrects a team: name, players, phone and whether it paid. */
export const TeamModal: React.FC<TeamModalProps> = ({ tournament, team, clubs, notify, onClose }) => {
    const add = useMutation(api.tournamentTeams.add);
    const update = useMutation(api.tournamentTeams.update);
    const size = Math.max(tournament.teamSize, team?.players.length ?? 0, 1);
    const [name, setName] = useState(team?.name ?? '');
    const [players, setPlayers] = useState<string[]>(() => Array.from({ length: size }, (_, i) => team?.players[i] ?? ''));
    const [club, setClub] = useState(team?.club ?? '');
    const [phone, setPhone] = useState(team?.phone ?? '');
    const [paid, setPaid] = useState(team?.paid ?? false);
    const [seed, setSeed] = useState(team?.seed ? String(team.seed) : '');
    const [error, setError] = useState<string | null>(null);
    const [saving, setSaving] = useState(false);
    const [count, setCount] = useState(0);

    const reset = () => { setName(''); setPlayers(Array.from({ length: size }, () => '')); setClub(''); setPhone(''); setPaid(false); setSeed(''); };

    const submit = async (another: boolean) => {
        if (!players.some(p => p.trim())) { setError('Escreva o nome de pelo menos um jogador.'); return; }
        setSaving(true);
        setError(null);
        try {
            if (team) {
                await update({ id: team._id as Id<'tournamentTeams'>, name, players, club, phone, paid, seed: seed ? Number(seed) : 0 });
                notify(`Equipa ${team.code} guardada.`);
                onClose();
                return;
            }
            await add({ tournamentId: tournament._id, name, players, club: club.trim() || undefined, phone: phone.trim() || undefined, paid });
            notify('Equipa adicionada.');
            if (another) { reset(); setCount(c => c + 1); requestAnimationFrame(() => document.getElementById(`${FORM_ID}-p0`)?.focus()); }
            else onClose();
        } catch (e) {
            setError(errorText(e, 'Não foi possível guardar a equipa.'));
        } finally {
            setSaving(false);
        }
    };

    return (
        <Modal
            isOpen
            onClose={onClose}
            icon={<Users size={20} />}
            eyebrow={team ? `Equipa ${team.code}` : 'Nova equipa'}
            title={team ? 'Corrigir equipa' : 'Adicionar equipa'}
            description={team ? 'As correções aparecem logo na classificação e nas folhas impressas.' : 'Para quem se inscreveu por telefone ou no bar. Recebe a próxima letra livre.'}
            size="md"
            footer={
                <div className="flex flex-col-reverse gap-2 sm:flex-row sm:items-center sm:justify-end">
                    {count > 0 && <span className="text-xs text-emerald-400 sm:mr-auto">{count} {count === 1 ? 'adicionada' : 'adicionadas'} nesta janela</span>}
                    <Button type="button" variant="ghost" onClick={onClose} disabled={saving}>Fechar</Button>
                    {!team && <Button type="button" variant="outline" onClick={() => void submit(true)} disabled={saving}>Guardar e outra</Button>}
                    <Button type="submit" form={FORM_ID} disabled={saving} className="min-w-[120px]">{saving ? <Loader2 size={16} className="animate-spin" /> : 'Guardar'}</Button>
                </div>
            }
        >
            <form id={FORM_ID} noValidate onSubmit={e => { e.preventDefault(); void submit(false); }} className="space-y-4">
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    {players.map((p, i) => (
                        <Field key={i} label={size === 1 ? 'Nome' : `Jogador ${i + 1}`} hint={i === 0 && size > 1 ? 'Basta um nome; o resto completa-se depois.' : undefined}>
                            <input id={`${FORM_ID}-p${i}`} required={i === 0} maxLength={100} value={p} autoFocus={i === 0} onChange={e => { const next = [...players]; next[i] = e.target.value; setPlayers(next); setError(null); }} className={STD_INPUT_CLASS} />
                        </Field>
                    ))}
                </div>
                <Field label="Nome da equipa (opcional)" hint="Vazio: usa os primeiros nomes dos jogadores.">
                    <input maxLength={80} value={name} onChange={e => setName(e.target.value)} className={STD_INPUT_CLASS} />
                </Field>
                <Field label="Clube (opcional)" hint="De onde vem a equipa. Aparece no site e permite separar equipas do mesmo clube no sorteio.">
                    <input list={`${FORM_ID}-clubs`} maxLength={80} value={club} onChange={e => setClub(e.target.value)} className={STD_INPUT_CLASS} />
                </Field>
                <datalist id={`${FORM_ID}-clubs`}>{clubs.map(c => <option key={c} value={c} />)}</datalist>
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <Field label="Telemóvel">
                        <input type="tel" inputMode="tel" maxLength={40} value={phone} onChange={e => setPhone(e.target.value)} className={STD_INPUT_CLASS} />
                    </Field>
                    {team && tournament.status === 'setup' && (
                        <Field label="Cabeça de série (opcional)" hint="1 = a mais forte. Usado no sorteio por ordem.">
                            <input type="number" inputMode="numeric" min={1} max={999} value={seed} onChange={e => setSeed(e.target.value)} className={STD_INPUT_CLASS} />
                        </Field>
                    )}
                </div>
                <label className="flex cursor-pointer items-center gap-3 rounded-xl border border-white/10 bg-black/20 p-3 text-sm text-slate-200">
                    <input type="checkbox" checked={paid} onChange={e => setPaid(e.target.checked)} className="h-5 w-5 accent-emerald-500" />
                    Inscrição paga
                </label>
                {error && <p role="alert" className="rounded-xl border border-red-500/20 bg-red-500/10 p-3 text-sm text-red-300">{error}</p>}
            </form>
        </Modal>
    );
};
