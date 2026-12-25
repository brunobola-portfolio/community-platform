import React from 'react';
import { Globe } from 'lucide-react';
import { Field } from '../components/Field';
import { MediaStudio } from '../editors/MediaStudio';
import { RichTextEditor } from '../editors/RichTextEditor';
import { STD_INPUT_CLASS } from '../constants';
import { MODALITY_SUGGESTIONS, type ClubDraft, type SetClubField } from './clubForm';

interface ClubSectionProps {
    draft: ClubDraft;
    set: SetClubField;
}

const PANEL = 'rounded-2xl border border-white/10 bg-white/[0.03] p-5';

/** What the page says about the club. */
export const ClubPageSection: React.FC<ClubSectionProps> = ({ draft, set }) => (
    <div className="grid gap-6 lg:grid-cols-3">
        <div className={`${PANEL} space-y-5`}>
            <Field label="Nome do clube"><input required maxLength={80} value={draft.name} onChange={e => set('name', e.target.value)} className={STD_INPUT_CLASS} /></Field>
            <Field label="Modalidade ou atividade"><input required maxLength={60} list="club-modalities" value={draft.modality} onChange={e => set('modality', e.target.value)} className={STD_INPUT_CLASS} /></Field>
            <datalist id="club-modalities">{MODALITY_SUGGESTIONS.map(s => <option key={s} value={s} />)}</datalist>
            <MediaStudio label="Fotografia do clube" imageUrl={draft.imageUrl} onChange={url => set('imageUrl', url)} />
        </div>
        <div className={`${PANEL} space-y-5 lg:col-span-2`}>
            <Field label="Frase de apresentação" hint="Uma frase, por baixo do nome. É também o que aparece ao partilhar a página."><input maxLength={160} value={draft.tagline} onChange={e => set('tagline', e.target.value)} className={STD_INPUT_CLASS} placeholder="Ex: Treinos ao sábado e lugar para quem nunca jogou." /></Field>
            <RichTextEditor label="Apresentação" value={draft.description} onChange={v => set('description', v)} height="h-72" />
        </div>
    </div>
);

/** When, where and who to call. The notice comes first: these contacts leave the backoffice. */
export const ClubInfoSection: React.FC<ClubSectionProps> = ({ draft, set }) => (
    <div className="space-y-6">
        <fieldset className={`${PANEL} grid gap-5 md:grid-cols-2`}>
            <legend className="px-2 text-sm font-semibold text-white">Quando e onde</legend>
            <Field label="Horário" hint="Como diria a quem pergunta."><input maxLength={200} value={draft.schedule} onChange={e => set('schedule', e.target.value)} className={STD_INPUT_CLASS} placeholder="Ex: Sábados, das 15:00 às 18:00" /></Field>
            <Field label="Local"><input maxLength={200} value={draft.venue} onChange={e => set('venue', e.target.value)} className={STD_INPUT_CLASS} placeholder="Ex: Campo de jogos, atrás da sede" /></Field>
        </fieldset>
        <fieldset className={`${PANEL} grid gap-5 md:grid-cols-3`}>
            <legend className="px-2 text-sm font-semibold text-white">Contacto público</legend>
            <p className="flex gap-3 rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-sm leading-relaxed text-amber-100 md:col-span-3">
                <Globe size={18} aria-hidden="true" className="mt-0.5 shrink-0" />
                <span><b>Qualquer pessoa na internet vê estes contactos.</b> Escreva só o que a pessoa aceitou mostrar. Se tiver dúvidas, use o telefone e o email da associação.</span>
            </p>
            <Field label="Nome"><input maxLength={100} value={draft.contactName} onChange={e => set('contactName', e.target.value)} className={STD_INPUT_CLASS} placeholder="Ex: Secção de Petanca" /></Field>
            <Field label="Telefone"><input type="tel" maxLength={30} value={draft.contactPhone} onChange={e => set('contactPhone', e.target.value)} className={STD_INPUT_CLASS} /></Field>
            <Field label="Email"><input type="email" maxLength={200} value={draft.contactEmail} onChange={e => set('contactEmail', e.target.value)} className={STD_INPUT_CLASS} /></Field>
        </fieldset>
    </div>
);

export const ClubRulesSection: React.FC<ClubSectionProps> = ({ draft, set }) => (
    <div className={`${PANEL} space-y-3`}>
        <p className="text-sm text-slate-400">As regras da casa: como se joga, horários do campo, quotas do clube. Vazio, a página não mostra regulamento.</p>
        <RichTextEditor label="Regulamento" value={draft.rules} onChange={v => set('rules', v)} height="h-96" />
    </div>
);
