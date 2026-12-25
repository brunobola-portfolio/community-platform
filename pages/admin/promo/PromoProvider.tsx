import React, { Suspense, lazy, useState } from 'react';
import type { Event } from '../../../types';
import type { AdminFormData } from '../types';
import { PromoContext } from './PromoContext';

const PromoDialog = lazy(() => import('./PromoDialog').then(m => ({ default: m.PromoDialog })));

interface PromoProviderProps {
    notify: (message: string, type?: 'success' | 'error' | 'info') => void;
    /** Given only to people who may write news: receives the news form already filled in. */
    onCreatePost?: (data: AdminFormData) => void;
    /** Opens the event form, where the AI poster lives. */
    onAiPoster?: (event: Event) => void;
    children: React.ReactNode;
}

/** One promo dialog for the whole backoffice, so a list row or a tournament header only needs a button. */
export const PromoProvider: React.FC<PromoProviderProps> = ({ notify, onCreatePost, onAiPoster, children }) => {
    const [event, setEvent] = useState<Event | null>(null);
    const close = () => setEvent(null);
    return (
        <PromoContext.Provider value={setEvent}>
            {children}
            {event && (
                <Suspense fallback={null}>
                    <PromoDialog
                        key={event.id}
                        event={event}
                        notify={notify}
                        onClose={close}
                        onCreatePost={onCreatePost && (data => { close(); onCreatePost(data); })}
                        onAiPoster={onAiPoster && (() => { close(); onAiPoster(event); })}
                    />
                </Suspense>
            )}
        </PromoContext.Provider>
    );
};
