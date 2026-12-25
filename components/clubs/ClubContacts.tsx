import React from 'react';
import { Clock, Mail, MapPin, Phone, UserRound } from 'lucide-react';
import { cn } from '../../utils/cn';
import { absoluteUrl, clubPath } from '../../utils/share';
import { clubShareText, type ClubPageData } from '../../utils/clubView';
import { ShareBar } from '../ui/ShareBar';
import { CARD } from './linkStyles';

interface ClubContactsProps {
    club: ClubPageData['club'];
}

const LINK = 'inline-flex min-h-11 items-center break-all rounded-lg font-semibold text-brand-700 underline-offset-4 hover:underline focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-brand-500 dark:text-brand-300';

const Row: React.FC<{ icon: React.ElementType; label: string; children: React.ReactNode }> = ({ icon: Icon, label, children }) => (
    <div className="flex items-start gap-3">
        <Icon size={18} aria-hidden="true" className="mt-1 shrink-0 text-brand-700 dark:text-brand-400" />
        <div className="min-w-0">
            <dt className="text-sm text-slate-600 dark:text-slate-400">{label}</dt>
            <dd className="text-slate-900 dark:text-white">{children}</dd>
        </div>
    </div>
);

/** When, where and who to call; the board wrote these contacts to be public. */
export const ClubContacts: React.FC<ClubContactsProps> = ({ club }) => {
    const hasDetails = club.schedule || club.venue || club.contactName || club.contactPhone || club.contactEmail;
    // A draft without details would draw an empty card
    if (!hasDetails && !club.published) return null;
    return (
        <aside className={cn(CARD, 'space-y-6 p-6 lg:sticky lg:top-28')} aria-label="Horário e contactos">
            {hasDetails && (
                <>
                    <h2 className="font-serif text-xl font-semibold text-slate-900 dark:text-white">Aparecer ou falar connosco</h2>
                    <dl className="space-y-4">
                        {club.schedule && <Row icon={Clock} label="Horário">{club.schedule}</Row>}
                        {club.venue && <Row icon={MapPin} label="Local">{club.venue}</Row>}
                        {club.contactName && <Row icon={UserRound} label="Contacto">{club.contactName}</Row>}
                        {club.contactPhone && <Row icon={Phone} label="Telefone"><a className={LINK} href={`tel:${club.contactPhone.replace(/[^+\d]/g, '')}`}>{club.contactPhone}</a></Row>}
                        {club.contactEmail && <Row icon={Mail} label="Email"><a className={LINK} href={`mailto:${club.contactEmail}`}>{club.contactEmail}</a></Row>}
                    </dl>
                </>
            )}
            {club.published && (
                <div className={cn(hasDetails && 'border-t border-slate-900/10 pt-6 dark:border-white/10')}>
                    <h2 className="mb-3 text-sm font-semibold text-slate-900 dark:text-white">Partilhar o clube</h2>
                    <ShareBar url={absoluteUrl(clubPath(club.slug))} title={club.name} text={clubShareText(club)} />
                </div>
            )}
        </aside>
    );
};
