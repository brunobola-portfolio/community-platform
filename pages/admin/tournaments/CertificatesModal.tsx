import React, { useState } from 'react';
import { Award, Printer } from 'lucide-react';
import { Button, Modal } from '../../../components/ui/UIComponents';
import { cn } from '../../../utils/cn';
import { certificatesFor, certificatesHtml, type CertificateOptions } from '../../../utils/tournamentCertificates';
import type { PrintContext } from '../../../utils/tournamentPrintPage';
import { plural } from '../../../utils/tournamentText';

interface CertificatesModalProps {
    context: PrintContext;
    onPrint: (html: string) => void;
    onClose: () => void;
}

interface Choice<T extends string> { value: T; title: string; text: string; disabled?: boolean }

function Choices<T extends string>({ legend, options, value, onChange }: { legend: string; options: Choice<T>[]; value: T; onChange: (value: T) => void }) {
    return (
        <fieldset>
            <legend className="mb-2 text-sm font-medium text-slate-200">{legend}</legend>
            <div className="grid gap-2 sm:grid-cols-2">
                {options.map(o => (
                    <label key={o.value} className={cn('flex cursor-pointer items-start gap-3 rounded-2xl border p-3 text-sm transition has-focus-visible:ring-2 has-focus-visible:ring-brand-500', value === o.value ? 'border-brand-500 bg-brand-500/10' : 'border-white/10 hover:border-white/25', o.disabled && 'cursor-not-allowed opacity-50')}>
                        <input type="radio" name={legend} checked={value === o.value} disabled={o.disabled} onChange={() => onChange(o.value)} className="mt-0.5 h-4 w-4 accent-brand-500" />
                        <span><span className="block font-semibold text-white">{o.title}</span><span className="block text-xs text-slate-400">{o.text}</span></span>
                    </label>
                ))}
            </div>
        </fieldset>
    );
}

/** Which certificates to print, how many come out, and the two print settings people miss. */
export const CertificatesModal: React.FC<CertificatesModalProps> = ({ context, onPrint, onClose }) => {
    const finished = context.tournament.status === 'finished';
    const [kind, setKind] = useState<CertificateOptions['kind']>(finished ? 'podium' : 'participation');
    const [per, setPer] = useState<CertificateOptions['per']>('player');
    const count = certificatesFor(context, { kind, per }).length;
    return (
        <Modal
            isOpen
            onClose={onClose}
            icon={<Award size={20} />}
            eyebrow="Imprimir"
            title="Certificados"
            description="Folhas A4 na horizontal, com o nome, o logótipo e a cor da associação."
            size="md"
            footer={
                <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                    <Button variant="ghost" onClick={onClose}>Fechar</Button>
                    <Button disabled={!count} onClick={() => onPrint(certificatesHtml(context, { kind, per }))}><Printer size={16} /> Imprimir {plural(count, 'certificado', 'certificados')}</Button>
                </div>
            }
        >
            <div className="space-y-5">
                <Choices<CertificateOptions['kind']> legend="Que certificados?" value={kind} onChange={setKind} options={[
                    { value: 'participation', title: 'Participação', text: 'Para todas as equipas que não desistiram.' },
                    { value: 'podium', title: 'Pódio', text: finished ? 'Do 1.º ao 3.º lugar, também na consolação e na complementar, se as houver.' : 'Disponível depois de terminar o torneio.', disabled: !finished },
                ]} />
                <Choices<CertificateOptions['per']> legend="Um por quem?" value={per} onChange={setPer} options={[
                    { value: 'player', title: 'Por jogador', text: 'Cada pessoa leva o seu. Sem nomes escritos, sai um por equipa.' },
                    { value: 'team', title: 'Por equipa', text: 'Um só, com os nomes dos jogadores por baixo.' },
                ]} />
                <p className="text-xs text-slate-400">Na janela de impressão, escolha orientação <b className="text-slate-200">horizontal</b> e margens <b className="text-slate-200">nenhumas</b>.</p>
            </div>
        </Modal>
    );
};
