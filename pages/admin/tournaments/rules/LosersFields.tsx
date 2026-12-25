import React from 'react';
import { RuleToggle } from './RuleToggle';
import type { RuleSectionProps } from './draft';

/** The brackets of those who lose, always in sight: clubs decide and announce them before the draw. */
export const LosersFields: React.FC<RuleSectionProps> = ({ draft, onChange, locked }) => {
    if (draft.format === 'league' || (draft.format === 'rounds' && draft.qualifiers === 0)) return null;
    const direct = draft.format === 'knockout';
    return (
        <fieldset disabled={locked} className="grid gap-4 rounded-2xl border border-white/10 bg-white/[0.03] p-5 md:grid-cols-2">
            <legend className="px-2 text-sm font-semibold text-white">E quem perde?</legend>
            <RuleToggle checked={draft.consolation ?? false} onChange={v => onChange({ consolation: v })} label="Consolação" hint={direct ? 'Segundo quadro para quem perde o primeiro jogo. Só com 6 ou mais equipas.' : 'Segundo quadro para quem não passa à fase final, se forem pelo menos duas equipas.'} disabled={locked} />
            {draft.consolation ? (
                <>
                    <RuleToggle checked={draft.complementary ?? false} onChange={v => onChange({ complementary: v })} label="Complementar" hint="Terceiro quadro para quem perde o primeiro jogo da consolação. Só quando a consolação tem 6 ou mais equipas." disabled={locked} />
                    <RuleToggle checked={draft.sideThirdPlace ?? false} onChange={v => onChange({ sideThirdPlace: v })} label="3.º e 4.º lugar também na consolação" hint="Desligado: as duas equipas que perdem as meias-finais ficam em 3.º." disabled={locked} />
                </>
            ) : <p className="self-center text-sm text-slate-400">Desligada: quem perde sai do torneio.</p>}
        </fieldset>
    );
};
