import React from 'react';
import type { ToastState } from '../types';

interface ClubsTabProps {
    notify: (message: string, type?: ToastState['type']) => void;
    /** Opens the tournament workspace of one event. */
    onOpenTournament: (eventId: string) => void;
}

export const ClubsTab: React.FC<ClubsTabProps> = () => null;
