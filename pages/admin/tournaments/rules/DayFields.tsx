import React from 'react';
import { Field } from '../../components/Field';
import { STD_INPUT_CLASS } from '../../constants';
import { isTeamEvent } from '../../../../utils/registrationState';
import { courtNoun } from '../../../../utils/tournamentText';
import { eventFeePerPlayer } from '../../../../utils/tournamentView';
import type { Event } from '../../../../types';
import { RuleToggle } from './RuleToggle';
import { toNumber, type RuleSectionProps } from './draft';

interface DayFieldsProps extends RuleSectionProps {
    event: Event;
}

/** What the event charges; a team price copied into this field would be paid once per player. */
function priceHint(event: Event, teamSize: number): string | undefined {
    const each = eventFeePerPlayer(event.entryPrice, event.teamSize, teamSize);
    if (!event.entryPrice || !each) return undefined;
    const euros = (value: number) => `${value.toLocaleString('pt-PT')} €`;
    return isTeamEvent(event) ? `O evento cobra ${euros(event.entryPrice)} por equipa: ${euros(each)} por jogador.` : `O evento indica ${euros(each)}.`;
}

/** What can change at any time, even with the tournament running. */
export const DayFields: React.FC<DayFieldsProps> = ({ event, draft, onChange }) => {
    const { many } = courtNoun(draft);
    const courts = many === 'pistas';
    return (
        <fieldset className="grid gap-4 rounded-2xl border border-white/10 bg-white/[0.03] p-5 md:grid-cols-2">
            <legend className="px-2 text-sm font-semibold text-white">No dia</legend>
            <Field label={courts ? 'Pistas disponíveis' : 'Mesas ou campos disponíveis'} hint={`Vazio: ${courts ? 'uma pista' : 'uma mesa'} por jogo. Menos ${many} = jogos em espera.`}><input type="number" inputMode="numeric" min={0} max={200} value={draft.tables ?? ''} onChange={e => onChange({ tables: toNumber(e.target.value) })} className={STD_INPUT_CLASS} /></Field>
            <Field label="Limite de tempo por jogo (minutos)" hint="Vazio: sem limite. Com limite, ganha quem estiver à frente no fim do tempo."><input type="number" inputMode="numeric" min={5} max={600} value={draft.timeLimitMinutes ?? ''} onChange={e => onChange({ timeLimitMinutes: toNumber(e.target.value) })} className={STD_INPUT_CLASS} /></Field>
            <RuleToggle checked={draft.freeTables ?? false} onChange={v => onChange({ freeTables: v })} label={`Chamar os jogos para as ${many} livres`} hint={`O site sugere o próximo jogo assim que ${courts ? 'uma pista' : 'uma mesa'} fica livre. Desligado: cada jogo tem ${courts ? 'pista marcada' : 'mesa marcada'} no sorteio.`} />
            <Field label="Nome do resultado" hint="Pontos, Golos, Frames…"><input maxLength={30} value={draft.scoreLabel} onChange={e => onChange({ scoreLabel: e.target.value })} className={STD_INPUT_CLASS} /></Field>
            <Field label="Inscrição por jogador (€)" hint={priceHint(event, draft.teamSize)}><input type="number" min={0} step="0.5" value={draft.feePerPlayer ?? ''} onChange={e => onChange({ feePerPlayer: toNumber(e.target.value) })} className={STD_INPUT_CLASS} /></Field>
            <Field label="Notas internas" hint="Prémios, árbitro, horários. Não aparecem no site."><textarea rows={3} maxLength={2000} value={draft.notes ?? ''} onChange={e => onChange({ notes: e.target.value })} className={STD_INPUT_CLASS} /></Field>
            <RuleToggle checked={draft.publicResults} onChange={v => onChange({ publicResults: v })} label="Classificação ao vivo no site" hint="Página pública com jogos e tabela, atualizada a cada resultado." />
            <RuleToggle checked={draft.showPlayers} onChange={v => onChange({ showPlayers: v })} label="Mostrar nomes dos jogadores no site" hint="Desligado: o site mostra a letra e o nome da equipa; equipas sem nome aparecem como «Equipa A»." />
        </fieldset>
    );
};
