
/**
 * Login Modal Component
 *
 * Sign-in for members and for whoever runs the site (administrators and the board's profiles). There is no self sign-up: accounts are
 * given by an administrator (Acessos tab) and the server refuses any other
 * sign-up once an administrator exists, so the modal explains how to ask for one.
 */

import React, { useEffect, useState } from 'react';
import { useAuthActions } from "@convex-dev/auth/react";
import { useConvexAuth } from "convex/react";
import { Link } from 'react-router-dom';
import { Eye, EyeOff, Loader2, LogIn, ShieldCheck, UserCircle } from 'lucide-react';
import { Button, Modal, Input, cn } from './ui/UIComponents';
import { HELP_PARAM } from '../content/help';

/** Past this, a session that never opened is reported instead of a spinner forever. */
const SESSION_TIMEOUT_MS = 10_000;

export interface LoginModalProps {
  isOpen: boolean;
  onClose: () => void;
  mode: 'USER' | 'ADMIN';
  /** The session closed without the person asking: say so, instead of a window out of nowhere. */
  sessionEnded?: boolean;
  onLogin: (role: 'USER' | 'ADMIN') => void;
}

export const LoginModal: React.FC<LoginModalProps> = ({ isOpen, onClose, mode, sessionEnded, onLogin }) => {
  const { signIn } = useAuthActions();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [visible, setVisible] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');
  // signIn resolves before the Convex client has re-authenticated; navigating then
  // lands on a protected route that still sees "signed out" and bounces to /, which
  // read as "the first login does nothing". We wait for the session instead.
  const { isAuthenticated } = useConvexAuth();
  const [awaitingSession, setAwaitingSession] = useState(false);

  useEffect(() => {
    if (!awaitingSession || !isAuthenticated) return;
    setAwaitingSession(false);
    setIsLoading(false);
    onLogin(mode);
    onClose();
  }, [awaitingSession, isAuthenticated, mode, onClose, onLogin]);

  useEffect(() => {
    if (!awaitingSession) return;
    const timer = setTimeout(() => {
      setAwaitingSession(false);
      setIsLoading(false);
      setError('A sessão está a demorar a abrir. Verifique a ligação e tente de novo.');
    }, SESSION_TIMEOUT_MS);
    return () => clearTimeout(timer);
  }, [awaitingSession]);

  // The modal stays mounted for the whole session; wiping on close keeps
  // credentials from lingering on shared computers.
  useEffect(() => {
    if (isOpen) return;
    setEmail('');
    setPassword('');
    setVisible(false);
    setError('');
  }, [isOpen]);

  const handleAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setError('');
    try {
      await signIn("password", { email: email.trim(), password, flow: 'signIn' });
      setAwaitingSession(true);
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : String(err);
      const lowerError = errorMessage.toLowerCase();

      // Production redacts Convex Auth errors (InvalidSecret, InvalidAccountId, too many
      // attempts) to "Server Error"; apart from the network, a refused sign-in is the credentials
      if (/network|fetch|connect|offline|websocket/.test(lowerError)) {
        setError('Sem ligação ao servidor. Verifique a internet e tente de novo.');
      } else {
        setError('Email ou palavra-passe incorretos. Depois de várias tentativas, aguarde uns minutos ou peça uma nova à direção.');
      }
      setIsLoading(false);
    }
  };

  const isAdmin = mode === 'ADMIN';

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={isAdmin ? 'Acesso reservado' : 'Portal do Sócio'}
      eyebrow={isAdmin ? 'Gestão do site' : 'Área de sócio'}
      description={isAdmin
        ? 'Para a direção e para quem ajuda a gerir o site. Use o email e a palavra-passe que recebeu.'
        : 'Aceda aos seus documentos, quotas e cartão digital.'}
      icon={isAdmin ? <ShieldCheck size={20} /> : <UserCircle size={20} />}
      size="sm"
      footer={
        <div className="space-y-3">
          <Button
            type="submit"
            form="login-form"
            className={cn(
              'h-12 w-full text-base font-semibold',
              isAdmin && 'border-amber-500/50 bg-amber-600 hover:bg-amber-500 shadow-[inset_0_1px_0_rgba(255,255,255,0.18),0_4px_20px_rgba(245,158,11,0.3)]',
            )}
            disabled={isLoading}
          >
            {isLoading ? <Loader2 className="animate-spin" /> : <><LogIn size={18} /> Entrar</>}
          </Button>
          <p className="text-center text-xs leading-relaxed text-slate-600 dark:text-slate-400">
            {isAdmin
              ? 'Esqueceu-se da palavra-passe? Um administrador do site gera-lhe uma nova em Acessos.'
              : <>Ainda não tem conta ou esqueceu-se da palavra-passe? A direção trata disso.{' '}
                  <Link to={`/ajuda?${HELP_PARAM}=esqueci-palavra-passe`} onClick={onClose} className="rounded-sm font-semibold text-brand-700 underline-offset-2 hover:underline focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-brand-500 dark:text-brand-400">Saber como</Link>
                </>}
          </p>
        </div>
      }
    >
      <form id="login-form" onSubmit={handleAuth} className="space-y-4">
        {sessionEnded && !error && (
          <p className="rounded-xl bg-amber-500/10 px-3 py-2 text-center text-sm text-amber-800 ring-1 ring-amber-500/20 dark:text-amber-300" role="status">
            A sua sessão terminou. Entre de novo para continuar. Se não conseguir, fale com a direção.
          </p>
        )}
        {error && (
          <p className="rounded-xl bg-red-500/10 px-3 py-2 text-center text-xs text-red-600 ring-1 ring-red-500/20 dark:text-red-400" role="alert">
            {error}
          </p>
        )}

        <div className="space-y-1.5">
          <label htmlFor="login-email" className="ml-1 text-[10px] font-bold uppercase tracking-widest text-slate-600 dark:text-slate-400">Email</label>
          <Input
            id="login-email"
            placeholder="nome@exemplo.pt"
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={e => setEmail(e.target.value)}
            className="border-slate-900/5 bg-slate-900/3 focus:border-brand-500/40 dark:border-white/5 dark:bg-white/3"
          />
        </div>
        <div className="space-y-1.5">
          <label htmlFor="login-password" className="ml-1 text-[10px] font-bold uppercase tracking-widest text-slate-600 dark:text-slate-400">Palavra-passe</label>
          <Input
            id="login-password"
            placeholder="••••••••"
            type={visible ? 'text' : 'password'}
            autoComplete="current-password"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            required
            value={password}
            onChange={e => setPassword(e.target.value)}
            className="border-slate-900/5 bg-slate-900/3 focus:border-brand-500/40 dark:border-white/5 dark:bg-white/3"
          />
          <button
            type="button"
            onClick={() => setVisible(v => !v)}
            className="inline-flex min-h-11 items-center gap-2 rounded-lg px-1 text-xs font-semibold text-slate-600 hover:text-slate-900 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-brand-500 dark:text-slate-400 dark:hover:text-white"
          >
            {visible ? <EyeOff size={14} aria-hidden="true" /> : <Eye size={14} aria-hidden="true" />} {visible ? 'Ocultar' : 'Mostrar'} palavra-passe
          </button>
        </div>
      </form>
    </Modal>
  );
};
