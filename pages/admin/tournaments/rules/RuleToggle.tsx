import React from 'react';

interface RuleToggleProps {
    checked: boolean;
    onChange: (v: boolean) => void;
    label: string;
    hint: string;
    disabled?: boolean;
}

export const RuleToggle: React.FC<RuleToggleProps> = ({ checked, onChange, label, hint, disabled }) => (
    <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-white/10 bg-black/20 p-3">
        <input type="checkbox" checked={checked} disabled={disabled} onChange={e => onChange(e.target.checked)} className="mt-0.5 h-5 w-5 shrink-0 accent-brand-500" />
        <span><span className="block text-sm font-medium text-white">{label}</span><span className="block text-xs text-slate-400">{hint}</span></span>
    </label>
);
