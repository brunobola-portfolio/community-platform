import React from 'react';
import type { ToastState } from '../types';

interface RafflesTabProps {
    notify: (message: string, type?: ToastState['type']) => void;
}

export const RafflesTab: React.FC<RafflesTabProps> = () => null;
