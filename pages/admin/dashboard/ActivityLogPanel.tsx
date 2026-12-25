import React from 'react';
import { History } from 'lucide-react';
import type { ActivityLog } from '../../../types';
import { cn } from '../../../utils/cn';
import { Panel } from './Panel';

const ACTION_LABELS: Record<string, string> = { create: 'Criado', update: 'Alterado', delete: 'Apagado' };
const SHOWN = 10;

const when = (timestamp: ActivityLog['timestamp']) =>
    new Date(timestamp).toLocaleString('pt-PT', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });

/** What changed last, and who changed it. */
export const ActivityLogPanel: React.FC<{ logs: ActivityLog[] }> = ({ logs }) => (
    <Panel icon={<History size={18} className="text-slate-400" aria-hidden="true" />} title="Últimas alterações">
        {logs.length === 0 && (
            <p className="rounded-xl border border-dashed border-white/10 p-6 text-center text-sm text-slate-400">
                Ainda não há atividade registada. As alterações feitas no backoffice aparecem aqui.
            </p>
        )}
        <ul className="space-y-4">
            {logs.slice(0, SHOWN).map((log, i) => (
                <li key={log.id} className="flex gap-3">
                    <span className={cn('mt-1.5 h-2 w-2 shrink-0 rounded-full', i === 0 ? 'bg-brand-500' : 'bg-slate-600')} aria-hidden="true" />
                    <div className="min-w-0">
                        <p className="wrap-break-word text-sm leading-snug text-slate-300">{log.description}</p>
                        <p className="mt-1 wrap-break-word text-xs text-slate-400">
                            {ACTION_LABELS[log.action] ?? log.action} · {when(log.timestamp)}{log.user && ` · ${log.user}`}
                        </p>
                    </div>
                </li>
            ))}
        </ul>
    </Panel>
);
