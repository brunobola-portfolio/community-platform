import React from 'react';
import { Loader2 } from 'lucide-react';
import { Button, Modal } from '../../../components/ui/UIComponents';
import { cn } from '../../../utils/cn';

interface ConfirmActionProps {
    icon: React.ReactNode;
    eyebrow: string;
    title: string;
    /** What happens, in one sentence, before anyone presses the button. */
    description: string;
    confirmLabel: string;
    tone?: 'danger' | 'warning' | 'brand';
    busy: boolean;
    onConfirm: () => void;
    onCancel: () => void;
    /** How to undo it, when it can be undone. */
    children?: React.ReactNode;
}

const TONE = {
    danger: 'border-red-500/50 bg-red-600 hover:bg-red-500',
    warning: 'border-amber-500/50 bg-amber-600 hover:bg-amber-500',
    brand: '',
};

/**
 * The second press for actions that change what everyone sees: a result taken
 * back, a team withdrawn, the podium published. The dialog opens with the
 * focus on itself, so a double tap or a second Enter never confirms by accident.
 */
export const ConfirmAction: React.FC<ConfirmActionProps> = ({ icon, eyebrow, title, description, confirmLabel, tone = 'brand', busy, onConfirm, onCancel, children }) => (
    <Modal
        isOpen
        onClose={onCancel}
        icon={icon}
        eyebrow={eyebrow}
        title={title}
        description={description}
        size="sm"
        footer={
            <div className="flex gap-3">
                <Button variant="ghost" className="flex-1" onClick={onCancel} disabled={busy}>Cancelar</Button>
                <Button className={cn('flex-1', TONE[tone])} disabled={busy} onClick={onConfirm}>
                    {busy ? <Loader2 size={16} className="animate-spin" /> : confirmLabel}
                </Button>
            </div>
        }
    >
        {children ?? null}
    </Modal>
);
