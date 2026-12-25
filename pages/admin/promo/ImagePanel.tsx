import React, { useRef, useState } from 'react';
import { Copy, Download, ImagePlus, Loader2, Printer, Share2, Sparkles } from 'lucide-react';
import { Button } from '../../../components/ui/UIComponents';
import type { PhotoState } from '../../../components/promo/usePromoAssets';
import type { PromoPreview } from '../../../components/promo/usePromoPreview';
import { canCopyImage, canShareFiles, copyImage, downloadBlob, printSheet, shareImage } from '../../../components/promo/deliver';
import { FORMATS, FORMAT_IDS, type FormatId } from '../../../utils/promo/card';
import type { PromoStyle } from '../../../utils/promo/colors';
import { cn } from '../../../utils/cn';
import { ChoiceGroup } from './ChoiceGroup';

interface ImagePanelProps {
    format: FormatId;
    onFormat: (format: FormatId) => void;
    style: PromoStyle;
    onStyle: (style: PromoStyle) => void;
    photoState: PhotoState;
    onPhoto: (file: File) => void;
    preview: PromoPreview | null;
    failed: boolean;
    alt: string;
    /** Full-resolution file of a format. */
    render: (format: FormatId) => Promise<Blob>;
    fileName: (format: FormatId) => string;
    shareText: string;
    onAiPoster?: () => void;
    notify: (message: string, type?: 'success' | 'error' | 'info') => void;
}

const STYLES: { id: PromoStyle; label: string }[] = [
    { id: 'photo', label: 'Fotografia' },
    { id: 'brand', label: 'Cor da marca' },
    { id: 'light', label: 'Claro' },
];

/** The preview keeps the shape of each format; heights are capped so the buttons stay in view. */
const PREVIEW_SHAPE: Record<FormatId, string> = {
    post: 'aspect-4/5 max-w-72', story: 'aspect-9/16 max-w-56', square: 'aspect-square max-w-80', a4: 'aspect-[1080/1528] max-w-64',
};

const PhotoNote: React.FC<{ state: PhotoState }> = ({ state }) => {
    if (state === 'blocked') return <p role="status" className="text-xs text-amber-200">O site onde está a fotografia deste evento não deixa copiá-la. Carregue-a do seu computador ou use outro estilo.</p>;
    if (state === 'unreadable') return <p role="status" className="text-xs text-amber-200">Este browser não consegue abrir a fotografia deste evento. Escolha uma em JPG ou PNG neste dispositivo ou use outro estilo.</p>;
    if (state === 'none') return <p className="text-xs text-slate-400">Este evento não tem fotografia. Pode usar uma sua; não fica guardada no site.</p>;
    return <p className="text-xs text-slate-400">Se a imagem do evento já é um cartaz com texto, escolha outro estilo ou outra fotografia.</p>;
};

export const ImagePanel: React.FC<ImagePanelProps> = ({ format, onFormat, style, onStyle, photoState, onPhoto, preview, failed, alt, render, fileName, shareText, onAiPoster, notify }) => {
    const fileRef = useRef<HTMLInputElement>(null);
    const [busy, setBusy] = useState(false);
    const ready = Boolean(preview) && !failed && !busy;

    const work = async (task: () => Promise<void>) => {
        setBusy(true);
        try { await task(); } catch (error) {
            console.error('Promo image action failed:', error);
            notify('Não foi possível preparar a imagem. Tente outro estilo.', 'error');
        } finally { setBusy(false); }
    };
    const download = () => work(async () => { downloadBlob(await render(format), fileName(format)); notify('Imagem descarregada.'); });
    const copy = () => work(async () => {
        const ok = await copyImage(render(format));
        notify(ok ? 'Imagem copiada. Cole-a na conversa ou na publicação.' : 'O browser não deixou copiar a imagem. Use Descarregar.', ok ? 'success' : 'error');
    });
    const share = () => work(async () => {
        const result = await shareImage(await render(format), fileName(format), shareText);
        if (result === 'failed') notify('Não foi possível abrir a partilha. Use Descarregar.', 'error');
    });
    const print = () => work(async () => {
        if (!(await printSheet(() => render('a4'), alt))) notify('O browser bloqueou a janela de impressão. Permita janelas para este site e tente de novo.', 'error');
    });

    return (
        <section aria-label="Imagem" className="space-y-4">
            <ChoiceGroup grid name="promo-format" legend="Imagem" options={FORMAT_IDS.map(id => ({ id, label: FORMATS[id].label, hint: FORMATS[id].hint }))} value={format} onChange={onFormat} />
            <div className="flex justify-center rounded-2xl border border-white/10 bg-black/30 p-4">
                <div className={cn('flex w-full items-center justify-center overflow-hidden rounded-lg bg-white/5', PREVIEW_SHAPE[format])} aria-busy={!preview}>
                    {failed && <p role="alert" className="p-4 text-center text-sm text-red-300">Não foi possível desenhar a imagem. Escolha outro estilo.</p>}
                    {!failed && !preview && <Loader2 size={24} className="animate-spin text-slate-400" aria-label="A desenhar a imagem" />}
                    {!failed && preview && <img src={preview.url} alt={alt} className="h-full w-full object-contain" />}
                </div>
            </div>
            <div className="flex flex-wrap justify-center gap-2">
                <Button size="sm" className="h-11" disabled={!ready} onClick={() => void download()}><Download size={16} /> Descarregar</Button>
                {canShareFiles() && <Button size="sm" variant="outline" className="h-11" disabled={!ready} onClick={() => void share()}><Share2 size={16} /> Partilhar</Button>}
                {canCopyImage() && format !== 'a4' && <Button size="sm" variant="outline" className="h-11" disabled={!ready} onClick={() => void copy()}><Copy size={16} /> Copiar imagem</Button>}
                {format === 'a4' && <Button size="sm" variant="outline" className="h-11" disabled={!ready} onClick={() => void print()}><Printer size={16} /> Imprimir cartaz A4</Button>}
            </div>
            <ChoiceGroup name="promo-style" legend="Estilo" options={STYLES.map(s => ({ ...s, disabled: s.id === 'photo' && photoState !== 'ready' }))} value={style} onChange={onStyle} />
            <PhotoNote state={photoState} />
            <div className="flex flex-wrap gap-2">
                <Button size="sm" variant="ghost" className="h-11" onClick={() => fileRef.current?.click()}><ImagePlus size={16} /> Usar outra fotografia</Button>
                {onAiPoster && <Button size="sm" variant="ghost" className="h-11" title="Abre o evento: em Cartaz ou imagem, escolha Gerar com IA" onClick={onAiPoster}><Sparkles size={16} /> Cartaz com IA</Button>}
            </div>
            <input
                ref={fileRef} type="file" accept="image/*" tabIndex={-1} aria-label="Escolher fotografia" className="hidden"
                onChange={e => { const file = e.target.files?.[0]; if (file) onPhoto(file); e.target.value = ''; }}
            />
        </section>
    );
};
