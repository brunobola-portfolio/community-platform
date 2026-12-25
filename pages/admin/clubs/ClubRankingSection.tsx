import React from 'react';
import { Minus, Plus, RotateCcw } from 'lucide-react';
import { Button } from '../../../components/ui/UIComponents';
import { DEFAULT_PARTICIPATION, DEFAULT_RANKING_POINTS, MAX_RANKING_PLACES, MAX_RANKING_POINTS, rankingRulesError } from '../../../convex/lib/clubs/ranking';
import { Field } from '../components/Field';
import { STD_INPUT_CLASS } from '../constants';
import type { AdminClub, ClubDraft, SetClubField } from './clubForm';
import { RankingPreview } from './RankingPreview';

interface ClubRankingSectionProps {
    club: AdminClub;
    draft: ClubDraft;
    set: SetClubField;
    /** The points on screen are not saved yet, so the table below still uses the old ones. */
    pointsChanged: boolean;
}

const toPoints = (value: string) => Math.max(0, Math.min(MAX_RANKING_POINTS, Math.trunc(Number(value)) || 0));

/** How many points each final place gives, and whether the public sees the names. */
export const ClubRankingSection: React.FC<ClubRankingSectionProps> = ({ club, draft, set, pointsChanged }) => {
    const { rankingPoints: points, rankingParticipation: participation } = draft;
    const problem = rankingRulesError({ points, participation });
    const setPoint = (index: number, value: number) => set('rankingPoints', points.map((p, i) => (i === index ? value : p)));

    return (
        <div className="space-y-6">
            <label className="flex cursor-pointer items-start gap-3 rounded-2xl border border-white/10 bg-white/[0.03] p-5">
                <input type="checkbox" checked={draft.showRanking} onChange={e => set('showRanking', e.target.checked)} className="mt-0.5 h-5 w-5 shrink-0 accent-brand-500" />
                <span>
                    <span className="block font-medium text-white">Mostrar o ranking na página do clube</span>
                    <span className="mt-1 block text-sm leading-relaxed text-slate-400">Os nomes dos jogadores ficam públicos: avise-os antes. Só contam os torneios que já mostram a classificação e os jogadores no site. Desligado, só a Direção vê a tabela.</span>
                </span>
            </label>

            <fieldset className="rounded-2xl border border-white/10 bg-white/[0.03] p-5">
                <legend className="px-2 text-sm font-semibold text-white">Pontos por classificação final</legend>
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-8">
                    {points.map((value, i) => (
                        <Field key={i} label={`${i + 1}.º lugar`}><input type="number" inputMode="numeric" min={0} max={MAX_RANKING_POINTS} value={value} onChange={e => setPoint(i, toPoints(e.target.value))} className={STD_INPUT_CLASS} /></Field>
                    ))}
                </div>
                <div className="mt-4 flex flex-wrap gap-2">
                    <Button type="button" variant="outline" disabled={points.length >= MAX_RANKING_PLACES} onClick={() => set('rankingPoints', [...points, participation])}><Plus size={16} /> Mais um lugar</Button>
                    <Button type="button" variant="outline" disabled={points.length <= 1} onClick={() => set('rankingPoints', points.slice(0, -1))}><Minus size={16} /> Menos um lugar</Button>
                    <Button type="button" variant="ghost" onClick={() => { set('rankingPoints', [...DEFAULT_RANKING_POINTS]); set('rankingParticipation', DEFAULT_PARTICIPATION); }}><RotateCcw size={16} /> Repor os habituais</Button>
                </div>
                <div className="mt-5 max-w-sm">
                    <Field label="Participação" hint={`Para quem fica abaixo do ${points.length}.º lugar. 0 = não recebe pontos.`}><input type="number" inputMode="numeric" min={0} max={MAX_RANKING_POINTS} value={participation} onChange={e => set('rankingParticipation', toPoints(e.target.value))} className={STD_INPUT_CLASS} /></Field>
                </div>
                {problem && <p role="alert" className="mt-4 text-sm font-medium text-amber-300">{problem}</p>}
            </fieldset>

            <RankingPreview clubId={club._id} pointsChanged={pointsChanged} />
        </div>
    );
};
