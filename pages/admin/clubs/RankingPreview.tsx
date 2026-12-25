import React, { useState } from 'react';
import { useQuery } from 'convex/react';
import { AlertTriangle, EyeOff, Loader2 } from 'lucide-react';
import type { HiddenReason } from '../../../convex/lib/clubs/season';
import { RankingTable } from '../../../components/clubs/RankingTable';
import { api } from '../../../convex/_generated/api';
import type { Id } from '../../../convex/_generated/dataModel';
import { AdminSelect } from '../components/AdminSelect';

interface RankingPreviewProps {
    clubId: Id<'clubs'>;
    pointsChanged: boolean;
}

/** Two spellings of one person split their points; only the board can tell if they are the same. */
const NameWarnings: React.FC<{ similar: { a: string; b: string }[]; nameless: number }> = ({ similar, nameless }) => {
    if (!similar.length && !nameless) return null;
    return (
        <div className="border-t border-white/10 bg-amber-500/10 p-5 text-sm leading-relaxed text-amber-100">
            <p className="flex items-center gap-2 font-semibold"><AlertTriangle size={16} aria-hidden="true" /> Confira os nomes</p>
            {similar.length > 0 && (
                <>
                    <p className="mt-2">Estes nomes são parecidos e contam em separado. Se forem a mesma pessoa, escreva-os iguais em Torneios, na lista de equipas.</p>
                    <ul className="mt-2 list-disc space-y-1 pl-5">{similar.map(pair => <li key={`${pair.a}|${pair.b}`}>{pair.a} e {pair.b}</li>)}</ul>
                </>
            )}
            {nameless > 0 && <p className="mt-2">{nameless === 1 ? 'Uma equipa não tem' : `${nameless} equipas não têm`} nomes de jogadores, por isso os seus pontos não contam para ninguém.</p>}
        </div>
    );
};

const REASON_TEXT: Record<HiddenReason, string> = {
    draftEvent: 'com o evento em rascunho',
    hiddenResults: 'com a classificação escondida do site',
    hiddenPlayers: 'sem os nomes dos jogadores no site',
};

/** The board sees the full table; this says what a visitor does not get, and where to change it. */
const PublicDifference: React.FC<{ leftOut: Record<HiddenReason, number> }> = ({ leftOut }) => {
    const reasons = (Object.keys(REASON_TEXT) as HiddenReason[]).filter(r => leftOut[r] > 0);
    if (!reasons.length) return null;
    const total = reasons.reduce((sum, r) => sum + leftOut[r], 0);
    return (
        <div className="border-t border-white/10 p-5 text-sm leading-relaxed text-slate-300">
            <p className="flex items-center gap-2 font-semibold text-white"><EyeOff size={16} aria-hidden="true" /> {total === 1 ? '1 torneio fica' : `${total} torneios ficam`} fora do ranking público</p>
            <ul className="mt-2 list-disc space-y-1 pl-5">{reasons.map(r => <li key={r}>{leftOut[r]} {REASON_TEXT[r]}</li>)}</ul>
            <p className="mt-2 text-slate-400">Para os incluir, publique o evento e ligue as duas opções do site em Torneios, no separador Regras.</p>
        </div>
    );
};

/** The table as it stands now, with what may be wrong in it. */
export const RankingPreview: React.FC<RankingPreviewProps> = ({ clubId, pointsChanged }) => {
    const [season, setSeason] = useState<number>();
    const data = useQuery(api.clubs.rankingPreview, { id: clubId, season });

    if (data === undefined) return <div className="flex justify-center py-10 text-slate-400"><Loader2 className="animate-spin" aria-label="A carregar o ranking" /></div>;
    if (data === null) {
        return (
            <p className="rounded-2xl border border-dashed border-white/15 p-8 text-center text-sm leading-relaxed text-slate-400">
                A tabela aparece quando terminar o primeiro torneio deste clube.
            </p>
        );
    }
    return (
        <section className="overflow-hidden rounded-2xl border border-white/10 bg-dark-surface">
            <div className="flex flex-col gap-3 border-b border-white/10 p-5 sm:flex-row sm:items-center sm:justify-between">
                <div>
                    <h3 className="font-semibold text-white">Época de {data.season}</h3>
                    <p className="text-sm text-slate-400">{data.tournamentCount === 1 ? '1 torneio terminado' : `${data.tournamentCount} torneios terminados`}, de janeiro a dezembro.</p>
                    {pointsChanged && <p className="mt-1 text-sm text-amber-300">Guarde para ver a tabela com os pontos novos.</p>}
                </div>
                {data.seasons.length > 1 && (
                    <AdminSelect aria-label="Escolher o ano" value={season ?? data.season} onChange={e => setSeason(Number(e.target.value))}>
                        {data.seasons.map(year => <option key={year} value={year}>{year}</option>)}
                    </AdminSelect>
                )}
            </div>
            {data.rows.length ? <RankingTable key={data.season} season={data.season} rows={data.rows} /> : <p className="p-5 text-sm text-slate-400">Nenhuma equipa tem nomes de jogadores nesta época.</p>}
            <PublicDifference leftOut={data.leftOut} />
            <NameWarnings similar={data.similar} nameless={data.teamsWithoutPlayers} />
        </section>
    );
};
