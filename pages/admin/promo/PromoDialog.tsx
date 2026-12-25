import React, { useState } from 'react';
import { useQuery } from 'convex/react';
import { CalendarOff, FolderDown, Loader2, Megaphone, Newspaper } from 'lucide-react';
import { Button, Modal } from '../../../components/ui/UIComponents';
import { EmptyState } from '../../../components/ui/EmptyState';
import { downloadBlob } from '../../../components/promo/deliver';
import { useData } from '../../../context/DataContext';
import { api } from '../../../convex/_generated/api';
import type { Channel } from '../../../utils/promo/copy';
import { newsDraft } from '../../../utils/promo/news';
import type { Event, Settings } from '../../../types';
import { AI_DRAFT_FLAG, readTimeFor } from '../studio/draftToForm';
import { localStamp } from '../studio/studioCopy';
import type { AdminFormData } from '../types';
import { ChoiceGroup } from './ChoiceGroup';
import { ImagePanel } from './ImagePanel';
import { TextPanel } from './TextPanel';
import { usePromoKit } from './usePromoKit';

interface PromoDialogProps {
    event: Event;
    onClose: () => void;
    notify: (message: string, type?: 'success' | 'error' | 'info') => void;
    onCreatePost?: (data: AdminFormData) => void;
    onAiPoster?: () => void;
}

type Capabilities = { gemini: boolean; openrouter: boolean } | null | undefined;

/** Whether the text provider in use has what it needs; staff do not receive which one it is. */
function hasTextAi(settings: Settings, caps: Capabilities): boolean {
    if (settings.aiProvider === 'custom') return Boolean(settings.customApiUrl);
    if (settings.aiProvider === 'openrouter') return Boolean(caps?.openrouter);
    if (settings.aiProvider === 'gemini') return Boolean(caps?.gemini);
    return Boolean(caps?.gemini || caps?.openrouter);
}

/** From an event to a poster, images for the networks and the text to go with them. Publishes nothing by itself. */
export const PromoDialog: React.FC<PromoDialogProps> = ({ event, onClose, notify, onCreatePost, onAiPoster }) => {
    const { settings } = useData();
    const caps = useQuery(api.aiStudioInfo.capabilities);
    const kit = usePromoKit(event, settings);
    const [channel, setChannel] = useState<Channel>('whatsapp');
    const [bundling, setBundling] = useState(false);
    const { facts, moment, card } = kit;

    const downloadAll = async () => {
        setBundling(true);
        try {
            downloadBlob(await kit.bundle(), `divulgar-${event.slug || 'evento'}.zip`);
            notify('Kit descarregado: quatro imagens e os textos numa pasta comprimida.');
        } catch (error) {
            console.error('Promo kit failed:', error);
            notify('Não foi possível preparar o kit. Descarregue as imagens uma a uma.', 'error');
        } finally { setBundling(false); }
    };

    const pickPhoto = async (file: File) => {
        if (await kit.pickPhoto(file)) kit.setStyle('photo');
        else notify('Não foi possível ler essa imagem. Escolha um ficheiro JPG ou PNG.', 'error');
    };

    const createPost = () => {
        if (!facts || !moment || !onCreatePost) return;
        const draft = newsDraft(moment, facts, kit.text('facebook'), kit.url, settings.siteName);
        onCreatePost({ ...draft, coverUrl: event.imageUrl ?? '', published: true, date: localStamp().minute, readTime: readTimeFor(draft.content), [AI_DRAFT_FLAG]: true });
    };

    const footer = moment ? (
        <div className="flex gap-2 sm:justify-end">
            {onCreatePost && <Button variant="outline" aria-label="Criar notícia com isto" className="flex-1 px-3 sm:flex-none sm:px-6" onClick={createPost}><Newspaper size={16} /> <span>Criar notícia<span className="hidden sm:inline"> com isto</span></span></Button>}
            <Button className="flex-1 whitespace-nowrap px-3 sm:flex-none sm:px-6" disabled={bundling || !kit.preview} onClick={() => void downloadAll()}>
                {bundling ? <><Loader2 size={16} className="animate-spin" /> A preparar…</> : <><FolderDown size={16} /> Descarregar tudo</>}
            </Button>
        </div>
    ) : undefined;

    return (
        <Modal isOpen onClose={onClose} size="xl" icon={<Megaphone size={20} />} eyebrow="Divulgar" title={event.title} description="Escolha o que quer anunciar. A imagem e o texto ficam prontos; publicar é consigo." footer={footer}>
            {kit.loading && <div className="flex justify-center py-20" role="status"><Loader2 size={28} className="animate-spin text-slate-400" /><span className="sr-only">A carregar</span></div>}
            {!kit.loading && !moment && (
                <EmptyState icon={CalendarOff} title="Este evento já passou" description={event.isTournament ? 'O pódio aparece aqui assim que o torneio tiver vencedor.' : 'Para contar como correu, escreva uma notícia ou crie um álbum na Galeria.'} />
            )}
            {!kit.loading && moment && card && (
                <div className="space-y-6">
                    {event.status === 'draft' && (
                        <p role="status" className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-sm text-amber-100">
                            O evento está em <b>rascunho</b>: a ligação e o código QR só abrem depois de o publicar.
                        </p>
                    )}
                    <ChoiceGroup name="promo-moment" legend="O que quer anunciar?" options={kit.moments} value={moment} onChange={id => kit.setMoment(id)} />
                    <div className="grid gap-8 md:grid-cols-2">
                        <ImagePanel
                            format={kit.format} onFormat={kit.setFormat} style={kit.style} onStyle={kit.setStyle}
                            photoState={kit.photoState} onPhoto={file => void pickPhoto(file)}
                            preview={kit.preview} failed={kit.failed} alt={`${card.tag}: ${card.title}`}
                            render={kit.render} fileName={kit.fileName} shareText={kit.text('whatsapp')}
                            onAiPoster={caps?.gemini || caps?.openrouter ? onAiPoster : undefined} notify={notify}
                        />
                        <TextPanel
                            channel={channel} onChannel={setChannel} text={kit.text(channel)} edited={kit.isEdited(channel)}
                            onText={value => kit.setText(channel, value)} onReset={() => kit.setText(channel, null)}
                            url={kit.url} aiTone={hasTextAi(settings, caps) ? settings.contentTone : undefined} notify={notify}
                        />
                    </div>
                </div>
            )}
        </Modal>
    );
};
