import React, { useState } from 'react';
import { useAction } from 'convex/react';
import { ConvexError } from 'convex/values';
import type { FunctionReturnType } from 'convex/server';
import { CheckCircle2, Loader2, PlugZap, XCircle } from 'lucide-react';
import { AssistantText } from '../../../components/ai/AssistantText';
import { Button } from '../../../components/ui/UIComponents';
import { api } from '../../../convex/_generated/api';
import { formatUsd } from '../../../convex/lib/aiCost';
import { seconds, testArgs, type SetupForm } from './assistantSetup';

type TestResult = FunctionReturnType<typeof api.aiProviderTools.testProvider>;

/** Slower than this to the first word and visitors notice the wait. */
const SLOW_MS = 3_000;

const openInNewTab = (path: string) => { window.open(path, '_blank', 'noopener'); };

const Failure: React.FC<{ message: string }> = ({ message }) => (
    <p className="flex items-start gap-2 rounded-xl border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-300">
        <XCircle size={17} aria-hidden="true" className="mt-0.5 shrink-0" /> {message}
    </p>
);

const Success: React.FC<{ result: TestResult }> = ({ result }) => {
    const first = result.firstTokenMs ?? result.totalMs;
    return (
        <div className="space-y-3 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-4">
            <p className="flex items-start gap-2 text-sm font-semibold text-emerald-300">
                <CheckCircle2 size={17} aria-hidden="true" className="mt-0.5 shrink-0" /> Está a funcionar
            </p>
            <dl className="grid grid-cols-3 gap-3 text-xs text-slate-400">
                <div><dt>Começou a responder em</dt><dd className="mt-0.5 text-base font-semibold text-white">{seconds(first)}</dd></div>
                <div><dt>Acabou em</dt><dd className="mt-0.5 text-base font-semibold text-white">{seconds(result.totalMs)}</dd></div>
                <div><dt>Custou</dt><dd className="mt-0.5 text-base font-semibold text-white">{formatUsd(result.costUsd)}</dd></div>
            </dl>
            {first > SLOW_MS && <p className="text-xs text-amber-300">Os visitantes vão notar a espera. Experimente a opção Rápido.</p>}
            <div className="rounded-lg bg-black/30 p-3 text-sm text-slate-200">
                <p className="mb-1 text-xs text-slate-400">{result.question}</p>
                <AssistantText text={result.answer ?? ''} onNavigate={openInNewTab} />
            </div>
            <p className="truncate font-mono text-xs text-slate-400">{result.model}</p>
        </div>
    );
};

/** Asks a real question with what is on the form, saved or not, and shows the answer and the wait. */
export const ProviderTestPanel: React.FC<{ form: SetupForm }> = ({ form }) => {
    const test = useAction(api.aiProviderTools.testProvider);
    const [testing, setTesting] = useState(false);
    const [result, setResult] = useState<TestResult | null>(null);
    const [failure, setFailure] = useState<string | null>(null);

    const run = async () => {
        setTesting(true);
        setResult(null);
        setFailure(null);
        try {
            const answer = await test(testArgs(form));
            if (answer.ok) setResult(answer);
            else setFailure(answer.error ?? 'O teste falhou. Tente de novo.');
        } catch (e) {
            setFailure(e instanceof ConvexError ? String(e.data) : 'Não foi possível fazer o teste. Confirme a ligação à internet e tente de novo.');
        } finally {
            setTesting(false);
        }
    };

    return (
        <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-3">
                <Button onClick={() => void run()} disabled={testing} className="whitespace-nowrap">
                    {testing ? <Loader2 size={16} className="animate-spin" /> : <PlugZap size={16} />} {testing ? 'A testar…' : 'Testar'}
                </Button>
                <span className="text-xs text-slate-400">Faz uma pergunta real com o que está no ecrã, mesmo antes de guardar.</span>
            </div>
            <div aria-live="polite">
                {result && <Success result={result} />}
                {failure && <Failure message={failure} />}
            </div>
        </div>
    );
};
