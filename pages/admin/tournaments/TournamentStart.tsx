import React, { useState } from 'react';
import { useMutation } from 'convex/react';
import { Check, Loader2, Sparkles } from 'lucide-react';
import { Button } from '../../../components/ui/UIComponents';
import { api } from '../../../convex/_generated/api';
import type { Id } from '../../../convex/_generated/dataModel';
import { FORMAT_LABELS, findPreset, presetFamilies, presetForModality } from '../../../convex/lib/tournament/rules';
import { formatEventDate } from '../../../utils/share';
import { cn } from '../../../utils/cn';
import type { Event } from '../../../types';
import { Field } from '../components/Field';
import { STD_INPUT_CLASS } from '../constants';
import { LastRules } from './LastRules';
import { TeamSizePicker } from './TeamSizePicker';
import { VariantPicker } from './VariantPicker';
import { useRun, type Notify } from './useRun';

interface TournamentStartProps {
    event: Event;
    notify: Notify;
}

/**
 * First visit to a tournament event: choose the game and the rules come with
 * it. Everything stays adjustable in «Regras» until the draw.
 */
export const TournamentStart: React.FC<TournamentStartProps> = ({ event, notify }) => {
    const create = useMutation(api.tournaments.create);
    const { busy, run } = useRun(notify);
    const [preset, setPreset] = useState(() => presetForModality(event.tournamentType ?? event.title).id);
    const [size, setSize] = useState<number | null>(null);
    const [courts, setCourts] = useState('');
    const chosen = findPreset(preset);
    const teamSize = size ?? (event.teamSize && event.teamSize >= 1 ? event.teamSize : chosen.teamSize);

    const prepare = () => void run(
        () => create({ eventId: event.id as Id<'events'>, preset, ...(chosen.family ? { teamSize, tables: Number(courts) || 0 } : {}) }),
        'Torneio preparado. Agora junte as equipas.',
    );

    const repeat = (copyFrom: Id<'tournaments'>, title: string) => void run(
        () => create({ eventId: event.id as Id<'events'>, copyFrom }),
        `Torneio preparado com as regras de «${title}». Agora junte as equipas.`,
    );

    return (
        <section className="rounded-3xl border border-white/10 bg-linear-to-br from-brand-950/40 to-transparent p-6 md:p-8">
            <p className="text-xs font-bold uppercase tracking-widest text-brand-400">Passo 1 de 4 · Preparar</p>
            <h2 className="mt-2 text-2xl font-semibold text-white">{event.title}</h2>
            <p className="mt-1 text-sm text-slate-400">{formatEventDate(event.date)} · {event.location}</p>
            <p className="mt-4 max-w-2xl text-sm text-slate-300">
                Escolha a modalidade. As regras (formato, pontuação, desempates) vêm preenchidas e podem ser ajustadas em <b>Regras</b> até ao sorteio.
            </p>

            <LastRules eventId={event.id} disabled={busy} onUse={repeat} />

            <div role="radiogroup" aria-label="Modalidade" className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
                {presetFamilies().map(p => {
                    const active = p.id === preset || (Boolean(p.family) && p.family === chosen.family);
                    return (
                        <button
                            key={p.id}
                            type="button"
                            role="radio"
                            aria-checked={active}
                            onClick={() => { if (!active) setPreset(p.id); }}
                            className={cn(
                                'relative flex flex-col items-start justify-start rounded-2xl border p-4 text-left transition focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-brand-500',
                                active ? 'border-brand-500 bg-brand-500/10' : 'border-white/10 bg-white/[0.02] hover:border-white/25',
                            )}
                        >
                            {active && <Check size={16} className="absolute right-3 top-3 text-brand-400" aria-hidden="true" />}
                            <div className="font-semibold text-white">{p.label}</div>
                            <div className="mt-1 text-xs text-brand-300">{p.family ? 'Várias formas de jogar · individual, dupletes ou tripletes' : `${FORMAT_LABELS[p.format]} · ${p.teamSize === 1 ? 'individual' : `equipas de ${p.teamSize}`}`}</div>
                            <p className="mt-2 text-xs leading-relaxed text-slate-400">{p.family ? 'Jogos a 13 pontos: jornadas, séries com consolação, sistema suíço ou eliminatória.' : p.hint}</p>
                        </button>
                    );
                })}
            </div>

            {chosen.family && (
                <div className="mt-6 space-y-5 rounded-2xl border border-white/10 bg-black/20 p-5">
                    <div>
                        <h3 className="mb-3 text-base font-semibold text-white">Como se joga este torneio?</h3>
                        <VariantPicker preset={preset} onPick={setPreset} />
                    </div>
                    <div className="grid gap-5 sm:grid-cols-2">
                        <div>
                            <p className="mb-1.5 text-sm font-semibold text-white">Equipas</p>
                            <TeamSizePicker preset={preset} value={teamSize} onChange={setSize} />
                        </div>
                        <Field label="Quantas pistas há?" hint="Serve para chamar os jogos e calcular a duração. Pode mudar no dia.">
                            <input type="number" inputMode="numeric" min={1} max={200} value={courts} onChange={e => setCourts(e.target.value)} className={STD_INPUT_CLASS} />
                        </Field>
                    </div>
                </div>
            )}

            <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center">
                <Button disabled={busy} onClick={prepare}>
                    {busy ? <Loader2 size={16} className="animate-spin" /> : <Sparkles size={16} />} Preparar o torneio
                </Button>
                <p className="text-xs text-slate-400">Não mexe nas inscrições nem no evento publicado.</p>
            </div>
        </section>
    );
};
