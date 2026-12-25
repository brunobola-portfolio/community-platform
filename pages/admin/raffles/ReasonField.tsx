import React from 'react';
import { Field } from '../components/Field';
import { STD_INPUT_CLASS } from '../constants';
import { MAX_REASON, validReason } from '../../../convex/lib/raffles/amend';
import { MIN_REASON } from '../../../convex/lib/raffles/rules';
import { cn } from '../../../utils/cn';

interface ReasonFieldProps {
    value: string;
    onChange: (value: string) => void;
    placeholder: string;
    /** True after somebody tried to go on without a reason. */
    missing: boolean;
}

export const hasReason = (value: string) => validReason(value) !== undefined;

/** Whatever touches a number that already won is explained in writing. */
export const ReasonField: React.FC<ReasonFieldProps> = ({ value, onChange, placeholder, missing }) => (
    <div className="space-y-2">
        <Field label="Motivo" hint="Fica registado com a data e o seu nome. Não aparece no site.">
            <textarea required maxLength={MAX_REASON} value={value} onChange={e => onChange(e.target.value)} placeholder={placeholder} className={cn(STD_INPUT_CLASS, 'h-24 text-base')} />
        </Field>
        {missing && !hasReason(value) && <p role="alert" className="text-sm text-red-300">Escreva o motivo, com pelo menos {MIN_REASON} letras.</p>}
    </div>
);
