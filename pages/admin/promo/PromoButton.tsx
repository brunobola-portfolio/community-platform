import React from 'react';
import { Megaphone } from 'lucide-react';
import { Button } from '../../../components/ui/UIComponents';
import type { Event } from '../../../types';
import { usePromo } from './PromoContext';

interface PromoButtonProps {
    event: Event;
    /** Icon only, for the actions of a list row. */
    compact?: boolean;
}

export const PromoButton: React.FC<PromoButtonProps> = ({ event, compact = false }) => {
    const open = usePromo();
    if (!open) return null;
    const title = 'Cartaz, imagens e textos prontos para as redes';
    if (compact) {
        return (
            <Button size="sm" variant="ghost" aria-label={`Divulgar: ${event.title}`} title={`Divulgar: ${title.toLowerCase()}`} onClick={() => open(event)}>
                <Megaphone size={16} />
            </Button>
        );
    }
    return (
        <Button size="sm" variant="outline" title={title} onClick={() => open(event)}>
            <Megaphone size={14} /> Divulgar
        </Button>
    );
};
