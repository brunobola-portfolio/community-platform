import React from 'react';
import { Info } from 'lucide-react';

/**
 * Shown wherever a price is set. A reminder for people who have never sold
 * raffle tickets before, not legal advice, and it never blocks anything.
 */
export const PermitNotice: React.FC = () => (
    <div role="note" className="flex items-start gap-3 rounded-xl border border-amber-500/30 bg-amber-500/10 p-4 text-sm text-amber-100">
        <Info size={18} aria-hidden="true" className="mt-0.5 shrink-0" />
        <p>
            Sorteios com venda de números precisam, em regra, de <b>autorização da câmara municipal</b>. Confirme com a câmara antes de começar a vender.
            <span className="mt-1 block text-xs text-amber-200/80">É um lembrete, não é aconselhamento jurídico.</span>
        </p>
    </div>
);
