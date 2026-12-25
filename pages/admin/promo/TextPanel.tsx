import React from 'react';
import { Copy, MessageCircle, RotateCcw } from 'lucide-react';
import { Button } from '../../../components/ui/UIComponents';
import { Facebook } from '../../../components/ui/BrandIcons';
import { copyText } from '../../../components/promo/deliver';
import { CHANNEL_LABEL, withoutLink, type Channel } from '../../../utils/promo/copy';
import { facebookShareUrl, whatsappShareUrl } from '../../../utils/share';
import { cn } from '../../../utils/cn';
import { STD_INPUT_CLASS } from '../constants';
import { Field } from '../components/Field';
import { ChoiceGroup } from './ChoiceGroup';
import { ImproveText } from './ImproveText';

interface TextPanelProps {
    channel: Channel;
    onChannel: (channel: Channel) => void;
    text: string;
    edited: boolean;
    onText: (text: string) => void;
    onReset: () => void;
    url: string;
    /** Undefined when no AI is configured. */
    aiTone?: string;
    notify: (message: string, type?: 'success' | 'error' | 'info') => void;
}

const CHANNELS = Object.keys(CHANNEL_LABEL) as Channel[];

const HINT: Record<Channel, string> = {
    whatsapp: 'O WhatsApp mostra a pré-visualização da página a partir da ligação.',
    facebook: 'O Facebook não aceita texto de outros sites: ao abrir, o texto fica copiado para o colar.',
    instagram: 'As ligações não abrem nas legendas do Instagram: ponha a do evento na bio. Descarregue a imagem e publique na aplicação.',
};

export const TextPanel: React.FC<TextPanelProps> = ({ channel, onChannel, text, edited, onText, onReset, url, aiTone, notify }) => {
    const copy = async () => {
        const ok = await copyText(text);
        notify(ok ? 'Texto copiado.' : 'O browser não deixou copiar. Selecione o texto e copie à mão.', ok ? 'success' : 'error');
    };
    const openFacebook = async () => {
        const copied = await copyText(text);
        const opened = window.open(facebookShareUrl(url), '_blank', 'width=640,height=720');
        if (!opened) notify('O browser bloqueou a janela do Facebook. Permita janelas para este site e tente de novo.', 'error');
        else if (copied) notify('Texto copiado: cole-o na publicação do Facebook.', 'info');
    };

    return (
        <section aria-label="Texto" className="space-y-4">
            <ChoiceGroup name="promo-channel" legend="Texto" options={CHANNELS.map(id => ({ id, label: CHANNEL_LABEL[id] }))} value={channel} onChange={onChannel} />
            <Field label={`Texto para ${CHANNEL_LABEL[channel]}`} hint={HINT[channel]}>
                <textarea value={text} onChange={e => onText(e.target.value)} rows={13} className={cn(STD_INPUT_CLASS, 'resize-y text-base leading-relaxed md:text-sm')} />
            </Field>
            <div className="flex flex-wrap gap-2">
                <Button size="sm" className="h-11" onClick={() => void copy()}><Copy size={16} /> Copiar texto</Button>
                {channel === 'whatsapp' && (
                    <Button size="sm" variant="outline" className="h-11" onClick={() => window.open(whatsappShareUrl(withoutLink(text, url), url), '_blank', 'noopener')}>
                        <MessageCircle size={16} /> Abrir WhatsApp
                    </Button>
                )}
                {channel === 'facebook' && <Button size="sm" variant="outline" className="h-11" onClick={() => void openFacebook()}><Facebook size={16} /> Abrir Facebook</Button>}
                {edited && <Button size="sm" variant="ghost" className="h-11" onClick={onReset}><RotateCcw size={16} /> Repor texto</Button>}
            </div>
            {aiTone !== undefined && <ImproveText key={channel} channel={channel} text={text} tone={aiTone} onUse={onText} />}
        </section>
    );
};
