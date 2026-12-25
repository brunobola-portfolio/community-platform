import React, { useState } from 'react';
import { Check, Copy, MessageCircle, MessageSquareText, ShieldAlert } from 'lucide-react';
import { Button } from '../../../components/ui/UIComponents';
import { cn } from '../../../utils/cn';
import { absoluteUrl, whatsappShareUrl } from '../../../utils/share';
import { welcomeMessage, welcomeText } from '../../../utils/accessView';
import { entryPath, type AccessKind } from './accessKinds';

interface CredentialsCardProps {
    email: string;
    password: string;
    name?: string;
    siteName: string;
    kind: AccessKind;
    /** The account existed already: the message speaks of a new password, not of a new access. */
    reset?: boolean;
}

async function copyText(value: string): Promise<boolean> {
    try {
        await navigator.clipboard.writeText(value);
        return true;
    } catch {
        return false;
    }
}

const CopyButton: React.FC<{ value: string; label: string; icon?: React.ReactNode; className?: string; children?: React.ReactNode }> = ({ value, label, icon, className, children }) => {
    const [copied, setCopied] = useState(false);
    const copy = async () => {
        if (!(await copyText(value))) return;
        setCopied(true);
        setTimeout(() => setCopied(false), 1800);
    };
    return (
        <Button type="button" size="sm" variant="outline" onClick={copy} className={cn('h-11 shrink-0', className)} aria-label={label}>
            {copied ? <Check size={14} /> : icon ?? <Copy size={14} />} {copied ? 'Copiado' : children ?? label}
        </Button>
    );
};

const Row: React.FC<{ label: string; copyLabel: string; value: string; mono?: boolean }> = ({ label, copyLabel, value, mono }) => (
    <div className="flex items-center justify-between gap-3 rounded-xl border border-white/10 bg-black/30 px-4 py-3">
        <div className="min-w-0">
            <p className="text-[10px] font-bold uppercase tracking-widest text-slate-400">{label}</p>
            <p className={cn('text-white', mono ? 'whitespace-nowrap font-mono text-lg tracking-wide' : 'break-all text-sm')}>{value}</p>
        </div>
        <CopyButton value={value} label={copyLabel}>Copiar</CopyButton>
    </div>
);

/**
 * Shown once after creating an account or resetting a password: the password
 * is never shown again. The WhatsApp link carries the invitation only, because
 * its text stays in the browser history; the password is copied in the same tap
 * for the message that follows.
 */
export const CredentialsCard: React.FC<CredentialsCardProps> = ({ email, password, name, siteName, kind, reset }) => {
    const [sent, setSent] = useState<'copied' | 'manual' | null>(null);
    const link = absoluteUrl(entryPath(kind));
    const message = welcomeMessage({ name, email, siteName, link, password, reset });

    return (
        <div className="space-y-3">
            <Row label="Email" copyLabel="Copiar email" value={email} />
            <Row label="Palavra-passe temporária" copyLabel="Copiar palavra-passe" value={password} mono />
            <div className="space-y-3 rounded-xl border border-white/10 bg-black/30 p-4">
                <p className="text-sm font-semibold text-white">Enviar à pessoa</p>
                <div className="flex flex-col gap-2 sm:flex-row">
                    <a
                        href={whatsappShareUrl(welcomeText({ name, email, siteName, reset }), link)}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={() => { void copyText(password).then(ok => setSent(ok ? 'copied' : 'manual')); }}
                        className="inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-xl bg-emerald-700 px-4 text-sm font-semibold text-white transition-colors hover:bg-emerald-600 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-brand-500"
                    >
                        <MessageCircle size={16} aria-hidden="true" /> Enviar por WhatsApp
                    </a>
                    <CopyButton value={message} label="Copiar mensagem" icon={<MessageSquareText size={14} />} className="sm:flex-1" />
                </div>
                <p aria-live="polite" className={cn('text-xs leading-relaxed', sent ? 'text-emerald-300' : 'text-slate-400')}>
                    {sent === 'copied' && 'A palavra-passe ficou copiada: volte à conversa e cole-a na mensagem seguinte.'}
                    {sent === 'manual' && 'Falta a palavra-passe: copie-a acima e envie-a na mensagem seguinte.'}
                    {sent === null && 'No WhatsApp, a palavra-passe segue à parte. «Copiar mensagem» junta tudo num só texto.'}
                </p>
            </div>
            <p className="flex items-start gap-2 text-xs text-amber-300">
                <ShieldAlert size={14} className="mt-0.5 shrink-0" aria-hidden="true" />
                Esta palavra-passe só é mostrada agora. Envie-a em privado, nunca para um grupo.
            </p>
        </div>
    );
};
