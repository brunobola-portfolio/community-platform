import React from 'react';
import { Field } from '../../components/Field';
import { AdminSelect } from '../../components/AdminSelect';
import { STD_INPUT_CLASS } from '../../constants';
import { DEFAULT_QUALIFIERS, DEFAULT_ROUNDS, FORMAT_LABELS, MAX_ROUNDS, findPreset, type TournamentFormat } from '../../../../convex/lib/tournament/rules';
import { TeamSizePicker } from '../TeamSizePicker';
import { RuleToggle } from './RuleToggle';
import type { RuleSectionProps } from './draft';

const QUALIFIER_OPTIONS = [2, 4, 8, 16, 32];

/** How many rounds, how they are drawn and who goes on. */
const RoundsFields: React.FC<RuleSectionProps> = ({ draft, onChange }) => {
    const qualifiers = draft.qualifiers ?? DEFAULT_QUALIFIERS;
    const options = QUALIFIER_OPTIONS.includes(qualifiers) || !qualifiers ? QUALIFIER_OPTIONS : [...QUALIFIER_OPTIONS, qualifiers].sort((a, b) => a - b);
    return (
        <>
            <Field label="Jornadas" hint="Quantos jogos faz cada equipa antes da fase final.">
                <input type="number" inputMode="numeric" min={1} max={MAX_ROUNDS} value={draft.roundCount ?? DEFAULT_ROUNDS} onChange={e => onChange({ roundCount: Number(e.target.value) || 1 })} className={STD_INPUT_CLASS} />
            </Field>
            <Field label="Como se sorteiam as jornadas" hint={draft.pairing === 'swiss' ? 'Cada jornada sorteia-se depois de acabar a anterior.' : 'As folhas de todas as jornadas ficam prontas a imprimir.'}>
                <AdminSelect value={draft.pairing ?? 'random'} onChange={e => onChange({ pairing: e.target.value === 'swiss' ? 'swiss' : 'random' })}>
                    <option value="random">Todas à partida, à sorte</option>
                    <option value="swiss">Suíço: uma de cada vez, por resultados</option>
                </AdminSelect>
            </Field>
            <Field label="Vão à fase final">
                <AdminSelect value={qualifiers} onChange={e => onChange({ qualifiers: Number(e.target.value) })}>
                    <option value={0}>Ninguém: decide a classificação</option>
                    {options.map(n => <option key={n} value={n}>As {n} melhores</option>)}
                </AdminSelect>
            </Field>
        </>
    );
};

const GroupFields: React.FC<RuleSectionProps> = ({ draft, onChange }) => {
    const barrage = draft.groupMode === 'barrage';
    return (
        <>
            <Field label="Jogos do grupo" hint={barrage ? 'Os grupos formam-se sozinhos, de 4 (ou de 3 se for preciso), e passam 2.' : undefined}>
                <AdminSelect value={draft.groupMode ?? 'all'} onChange={e => onChange({ groupMode: e.target.value === 'barrage' ? 'barrage' : 'all' })}>
                    <option value="all">Todos contra todos no grupo</option>
                    <option value="barrage">Séries: grupos de 4 com barragem</option>
                </AdminSelect>
            </Field>
            {!barrage && (
                <>
                    <Field label="Número de grupos"><input type="number" min={1} max={16} value={draft.groupCount ?? 2} onChange={e => onChange({ groupCount: Number(e.target.value) || 1 })} className={STD_INPUT_CLASS} /></Field>
                    <Field label="Apurados por grupo"><input type="number" min={1} max={8} value={draft.qualifiersPerGroup ?? 2} onChange={e => onChange({ qualifiersPerGroup: Number(e.target.value) || 1 })} className={STD_INPUT_CLASS} /></Field>
                </>
            )}
        </>
    );
};

/** Who plays whom: locked by the draw. */
export const FormatFields: React.FC<RuleSectionProps> = (props) => {
    const { draft, onChange, locked } = props;
    const barrage = draft.format === 'groups' && draft.groupMode === 'barrage';
    const twoLegs = draft.format === 'league' || (draft.format === 'groups' && !barrage);
    const hasFinal = draft.format !== 'league' && !(draft.format === 'rounds' && draft.qualifiers === 0);
    return (
        <fieldset disabled={locked} className="grid gap-4 rounded-2xl border border-white/10 bg-white/[0.03] p-5 md:grid-cols-2">
            <legend className="px-2 text-sm font-semibold text-white">Formato</legend>
            <Field label="Formato">
                <AdminSelect value={draft.format} onChange={e => onChange({ format: e.target.value as TournamentFormat })}>
                    {(Object.keys(FORMAT_LABELS) as TournamentFormat[]).map(f => <option key={f} value={f}>{FORMAT_LABELS[f]}</option>)}
                </AdminSelect>
            </Field>
            {findPreset(draft.preset).teamSizes
                ? <TeamSizePicker preset={draft.preset} value={draft.teamSize} onChange={teamSize => onChange({ teamSize })} disabled={locked} />
                : (
                    <Field label="Jogadores por equipa">
                        <input type="number" min={1} max={20} value={draft.teamSize} onChange={e => onChange({ teamSize: Number(e.target.value) || 1 })} className={STD_INPUT_CLASS} />
                    </Field>
                )}
            {draft.format === 'rounds' && <RoundsFields {...props} />}
            {draft.format === 'groups' && <GroupFields {...props} />}
            {twoLegs && (
                <Field label="Voltas" hint="Duas voltas: cada par joga duas vezes.">
                    <AdminSelect value={draft.legs} onChange={e => onChange({ legs: Number(e.target.value) })}>
                        <option value={1}>Uma volta</option>
                        <option value={2}>Duas voltas</option>
                    </AdminSelect>
                </Field>
            )}
            {hasFinal && (
                <>
                    <RuleToggle checked={draft.thirdPlace} onChange={v => onChange({ thirdPlace: v })} label="Jogo do 3.º e 4.º lugar" hint="Os vencidos das meias-finais disputam o último lugar do pódio." disabled={locked} />
                    <RuleToggle checked={draft.redraw ?? false} onChange={v => onChange({ redraw: v })} label="Novo sorteio em cada ronda da fase final" hint="Quando uma ronda acaba, sorteia-se a seguinte. Desligado: o quadro fica fixo do princípio ao fim." disabled={locked} />
                    <RuleToggle checked={draft.consolation ?? false} onChange={v => onChange({ consolation: v })} label="Consolação" hint={draft.format === 'knockout' ? 'Segundo quadro para quem perde o primeiro jogo. Só com 6 ou mais equipas.' : 'Segundo quadro para quem não passa à fase final, se forem pelo menos duas equipas.'} disabled={locked} />
                    {draft.consolation && (
                        <>
                            <RuleToggle checked={draft.complementary ?? false} onChange={v => onChange({ complementary: v })} label="Complementar" hint="Terceiro quadro para quem perde o primeiro jogo da consolação. Só quando a consolação tem 6 ou mais equipas." disabled={locked} />
                            <RuleToggle checked={draft.sideThirdPlace ?? false} onChange={v => onChange({ sideThirdPlace: v })} label="3.º e 4.º lugar também na consolação" hint="Desligado: as duas equipas que perdem as meias-finais ficam em 3.º." disabled={locked} />
                        </>
                    )}
                </>
            )}
        </fieldset>
    );
};
