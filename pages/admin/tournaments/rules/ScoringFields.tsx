import React from 'react';
import { Field } from '../../components/Field';
import { AdminSelect } from '../../components/AdminSelect';
import { STD_INPUT_CLASS } from '../../constants';
import { SUECA_GAME_OPTIONS, SUECA_POINTS_PER_GAME, byeScore } from '../../../../convex/lib/tournament/rules';
import { countsWinsOnly } from '../../../../utils/tournamentText';
import { RuleToggle } from './RuleToggle';
import { TieBreakEditor } from './TieBreakEditor';
import { toNumber, withGames, type RuleDraft, type RuleSectionProps } from './draft';

const WINS_ONLY = { winPoints: 1, drawPoints: 0, lossPoints: 0 };
const LEAGUE = { winPoints: 3, drawPoints: 1, lossPoints: 0 };

type Ranking = 'scored' | 'points' | 'wins';

/** How a result is written and what the table counts: locked by the draw. */
export const ScoringFields: React.FC<RuleSectionProps> = (props) => {
    const { draft, onChange, locked } = props;
    const { scoring } = draft;
    const setScoring = (patch: Partial<RuleDraft['scoring']>) => onChange({ scoring: { ...scoring, ...patch } });
    const sueca = scoring.fixedTotal !== undefined;
    const games = draft.gamesPerMatch ?? 5;
    const ranking: Ranking = scoring.rankBy === 'scored' ? 'scored' : countsWinsOnly(scoring) ? 'wins' : 'points';
    const hasFinal = draft.format !== 'league' && !(draft.format === 'rounds' && draft.qualifiers === 0);
    const barrage = draft.format === 'groups' && draft.groupMode === 'barrage';
    const bye = byeScore(scoring);

    const setRanking = (value: Ranking) => {
        if (value === 'scored') setScoring({ rankBy: 'scored' });
        else setScoring({ rankBy: 'points', ...(value === 'wins' ? WINS_ONLY : ranking === 'wins' ? LEAGUE : {}) });
    };

    return (
        <fieldset disabled={locked} className="grid gap-4 rounded-2xl border border-white/10 bg-white/[0.03] p-5 md:grid-cols-2">
            <legend className="px-2 text-sm font-semibold text-white">Pontuação</legend>
            <RuleToggle checked={sueca} disabled={locked} onChange={v => onChange(withGames(draft, v ? games : undefined))} label="Total fixo por encontro (Sueca)" hint="Cada jogo vale 120 pontos; ao escrever os pontos de uma dupla, a outra fica com o resto." />
            {sueca ? (
                <Field label="Jogos por encontro" hint={`Total do encontro: ${games * SUECA_POINTS_PER_GAME} pontos.`}>
                    <AdminSelect value={games} onChange={e => onChange(withGames(draft, Number(e.target.value)))}>
                        {SUECA_GAME_OPTIONS.map(g => <option key={g} value={g}>{g} jogos</option>)}
                    </AdminSelect>
                </Field>
            ) : (
                <div className="grid grid-cols-2 gap-3">
                    <Field label="Ganha quem chega a" hint="Vazio: resultado livre.">
                        <input type="number" inputMode="numeric" min={1} max={999} value={scoring.targetScore ?? ''} onChange={e => setScoring({ targetScore: toNumber(e.target.value), ...(e.target.value === '' ? { targetScoreKnockout: undefined, targetScoreBarrage: undefined } : {}) })} className={STD_INPUT_CLASS} />
                    </Field>
                    {barrage && scoring.targetScore !== undefined && (
                        <Field label="Na barragem" hint="Vazio: igual. Nos campeonatos joga-se a 11.">
                            <input type="number" inputMode="numeric" min={1} max={999} value={scoring.targetScoreBarrage ?? ''} onChange={e => setScoring({ targetScoreBarrage: toNumber(e.target.value) })} className={STD_INPUT_CLASS} />
                        </Field>
                    )}
                    {hasFinal && scoring.targetScore !== undefined && draft.format !== 'knockout' && (
                        <Field label="Na fase final" hint="Vazio: igual.">
                            <input type="number" inputMode="numeric" min={1} max={999} value={scoring.targetScoreKnockout ?? ''} onChange={e => setScoring({ targetScoreKnockout: toNumber(e.target.value) })} className={STD_INPUT_CLASS} />
                        </Field>
                    )}
                </div>
            )}
            <Field label="A classificação ordena por">
                <AdminSelect value={ranking} onChange={e => setRanking(e.target.value as Ranking)}>
                    <option value="wins">Vitórias</option>
                    <option value="points">Pontos de jogo: vitória, empate, derrota</option>
                    <option value="scored">Total de pontos marcados</option>
                </AdminSelect>
            </Field>
            <RuleToggle checked={scoring.allowDraws} disabled={locked} onChange={v => setScoring({ allowDraws: v })} label="Há empates" hint="Nas eliminatórias nunca há: pede-se quem passa." />
            {ranking === 'points' && (
                <div className="grid grid-cols-3 gap-3 md:col-span-2">
                    <Field label="Vitória"><input type="number" min={0} max={100} value={scoring.winPoints} onChange={e => setScoring({ winPoints: Number(e.target.value) })} className={STD_INPUT_CLASS} /></Field>
                    <Field label="Empate"><input type="number" min={0} max={100} value={scoring.drawPoints} onChange={e => setScoring({ drawPoints: Number(e.target.value) })} className={STD_INPUT_CLASS} /></Field>
                    <Field label="Derrota"><input type="number" min={0} max={100} value={scoring.lossPoints} onChange={e => setScoring({ lossPoints: Number(e.target.value) })} className={STD_INPUT_CLASS} /></Field>
                </div>
            )}
            {draft.format === 'rounds' && <p className="text-xs text-slate-400 md:col-span-2">Com número ímpar, a equipa isenta ganha esse jogo por {bye.won}–{bye.lost}. Se uma equipa desistir, o adversário de cada jogo que faltava ganha da mesma forma.</p>}
            <TieBreakEditor {...props} />
        </fieldset>
    );
};
