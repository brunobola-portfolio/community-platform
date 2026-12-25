import React, { useState } from 'react';
import { useAction } from 'convex/react';
import { AlertTriangle, Loader2, Sparkles } from 'lucide-react';
import { Button } from '../../../components/ui/UIComponents';
import { api } from '../../../convex/_generated/api';
import { CHANNEL_LABEL, factChanges, plainReply, type Channel } from '../../../utils/promo/copy';

interface ImproveTextProps {
    channel: Channel;
    text: string;
    /** The tone the association chose for its content. */
    tone: string;
    onUse: (text: string) => void;
}

const instructions = (tone: string, channel: Channel) =>
    `${tone || 'Próximo e claro'}, para uma publicação no ${CHANNEL_LABEL[channel]}. Texto simples, sem HTML e sem emojis. `
    + 'Não acrescentes factos nem promessas: mantém iguais datas, horas, preços, locais, nomes, ligações, hashtags e a divisão em linhas';

/**
 * The rewrite is a proposal, never an overwrite: both versions stay side by
 * side until someone picks one, and any figure that changed is pointed out.
 */
export const ImproveText: React.FC<ImproveTextProps> = ({ channel, text, tone, onUse }) => {
    const enhance = useAction(api.aiText.enhanceText);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState(false);
    const [proposal, setProposal] = useState<{ before: string; after: string } | null>(null);

    const run = async () => {
        setBusy(true);
        setError(false);
        try {
            const { enhancedText } = await enhance({ text, tone: instructions(tone, channel) });
            setProposal({ before: text, after: plainReply(enhancedText) });
        } catch (e) {
            console.error('Promo text enhancement failed:', e);
            setError(true);
        } finally { setBusy(false); }
    };

    if (!proposal || proposal.before !== text) {
        return (
            <div>
                <Button size="sm" variant="ghost" className="h-11" disabled={busy || text.trim().length < 10} onClick={() => void run()}>
                    {busy ? <><Loader2 size={16} className="animate-spin" /> A escrever…</> : <><Sparkles size={16} /> Melhorar com IA</>}
                </Button>
                {error && <p role="alert" className="mt-1 text-xs text-red-300">O assistente de texto está indisponível. O seu texto não mudou; tente daqui a pouco.</p>}
            </div>
        );
    }

    const { missing, added } = factChanges(proposal.before, proposal.after);
    return (
        <div className="space-y-3 rounded-2xl border border-white/10 bg-black/20 p-4" role="group" aria-label="Proposta da IA">
            <div className="grid gap-3 sm:grid-cols-2">
                {([['Antes', proposal.before], ['Depois', proposal.after]] as const).map(([label, value]) => (
                    <div key={label} className="min-w-0">
                        <p className="mb-1 text-xs font-semibold text-slate-400">{label}</p>
                        <p className="custom-scrollbar max-h-56 overflow-y-auto whitespace-pre-wrap break-words rounded-xl bg-slate-950/50 p-3 text-sm text-slate-200">{value}</p>
                    </div>
                ))}
            </div>
            {(missing.length > 0 || added.length > 0) && (
                <p role="alert" className="flex items-start gap-2 rounded-xl border border-amber-400/30 bg-amber-400/10 px-3 py-2 text-xs text-amber-200">
                    <AlertTriangle size={14} className="mt-0.5 shrink-0" aria-hidden="true" />
                    <span>
                        Confirme antes de usar.
                        {missing.length > 0 && ` Desapareceu: ${missing.join(', ')}.`}
                        {added.length > 0 && ` Apareceu de novo: ${added.join(', ')}.`}
                    </span>
                </p>
            )}
            <div className="flex flex-wrap gap-2">
                <Button size="sm" className="h-11" onClick={() => { onUse(proposal.after); setProposal(null); }}>Usar esta versão</Button>
                <Button size="sm" variant="ghost" className="h-11" onClick={() => setProposal(null)}>Manter a minha</Button>
            </div>
        </div>
    );
};
