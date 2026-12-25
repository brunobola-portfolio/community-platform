import React, { useEffect } from 'react';
import { CheckCircle2, KeyRound } from 'lucide-react';
import { Button } from './ui/UIComponents';
import { Modal } from './ui/Modal';
import { PasswordFields } from './account/PasswordFields';
import { useChangePassword } from '../hooks/useChangePassword';

interface ChangePasswordModalProps {
    isOpen: boolean;
    onClose: () => void;
    /** The person still has the temporary password: it is not asked for again. */
    temporary?: boolean;
}

const FORM_ID = 'change-password-form';

/** Replaces the signed-in person's password; used by the member area and the backoffice. */
export const ChangePasswordModal: React.FC<ChangePasswordModalProps> = ({ isOpen, onClose, temporary = false }) => {
    const state = useChangePassword(temporary);
    const { reset } = state;

    // Passwords must not survive a closed dialog (shared computers at the association)
    useEffect(() => { if (!isOpen) reset(); }, [isOpen, reset]);

    return (
        <Modal
            isOpen={isOpen}
            onClose={onClose}
            icon={<KeyRound size={20} />}
            eyebrow="A minha conta"
            title={temporary ? 'Escolher a minha palavra-passe' : 'Alterar palavra-passe'}
            description={state.done ? undefined : 'As outras sessões abertas com a sua conta terminam.'}
            size="sm"
            footer={state.done ? (
                <Button type="button" className="w-full" onClick={onClose}>Fechar</Button>
            ) : (
                <div className="flex gap-3">
                    <Button type="button" variant="ghost" className="flex-1" onClick={onClose}>Cancelar</Button>
                    <Button type="submit" form={FORM_ID} className="flex-1" disabled={state.busy || !state.ready}>
                        {state.busy ? 'A guardar…' : 'Guardar'}
                    </Button>
                </div>
            )}
        >
            {state.done ? (
                <div className="flex items-start gap-3 rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-4 text-sm text-emerald-800 dark:text-emerald-200">
                    <CheckCircle2 size={18} className="mt-0.5 shrink-0" aria-hidden="true" />
                    <p>Palavra-passe alterada. Use-a da próxima vez que entrar.</p>
                </div>
            ) : (
                <PasswordFields formId={FORM_ID} state={state} temporary={temporary} />
            )}
        </Modal>
    );
};
