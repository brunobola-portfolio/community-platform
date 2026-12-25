
/**
 * Main Layout Component
 *
 * Wraps all public pages with shared UI elements:
 * - Navbar (with active page detection via useLocation)
 * - Footer (hidden on post-details and member-area routes)
 * - Floating AI Chat button & modal
 * - Agenda modal
 * - Contact modal
 * - Login modal
 * - ScrollToTop on route change
 */

import React, { useEffect, useState } from 'react';
import { Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useConvexAuth, useQuery } from 'convex/react';
import { api } from '../convex/_generated/api';
import { Navbar } from '../components/Navbar';
import { Footer } from '../components/Footer';
import { ScrollToTop } from '../components/ScrollToTop';
import { ContactModal } from '../components/ui/ContactModal';
import { AgendaModal } from '../components/ui/AgendaModal';
import { useData } from '../context/DataContext';
import { Loader2, MessageCircle, ShieldCheck, WifiOff, Wrench } from 'lucide-react';
import { LoginModal } from '../components/LoginModal';
import type { LoginRequest } from '../components/ProtectedRoute';
import { AIModal } from '../components/AIModal';
import { useScrollingDown } from '../hooks/useScrollingDown';
import { cn } from '../utils/cn';
import { PAGES } from '../utils/constants';
import { eventPath } from '../utils/share';
import { ToastProvider } from '../context/ToastContext';
import { useClosedSession, useLeave } from '../hooks/useSession';

/** Full-screen service notice used for maintenance and offline states. */
const ServiceScreen: React.FC<{ icon: React.ReactNode; title: string; text: string; onRetry?: () => void; footer?: React.ReactNode }> = ({ icon, title, text, onRetry, footer }) => (
  <div className="min-h-screen bg-slate-50 dark:bg-dark-bg flex items-center justify-center p-6">
    <div className="flex flex-col items-center gap-5 text-center max-w-md">
      <div className="w-16 h-16 rounded-2xl bg-brand-500/10 border border-brand-500/30 flex items-center justify-center text-brand-700 dark:text-brand-400">
        {icon}
      </div>
      <h1 className="text-3xl font-serif text-slate-900 dark:text-white">{title}</h1>
      <p className="text-slate-600 dark:text-slate-400">{text}</p>
      {onRetry && (
        <button
          onClick={onRetry}
          className="px-6 py-3 bg-brand-700 hover:bg-brand-800 text-white rounded-2xl font-medium transition-all active:scale-[0.97] focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2 focus-visible:ring-offset-white dark:focus-visible:ring-offset-dark-bg"
        >
          Tentar novamente
        </button>
      )}
      {footer}
    </div>
  </div>
);

export const MainLayout: React.FC = () => {
  const { events, settings, isBackendDown } = useData();
  const { isAuthenticated, isLoading: authLoading } = useConvexAuth();
  // Whoever runs the site can still browse it during maintenance
  const me = useQuery(api.users.me, isAuthenticated ? {} : 'skip');
  useClosedSession(isAuthenticated, me);
  const handleLogout = useLeave();
  const location = useLocation();
  const navigate = useNavigate();

  const readingDown = useScrollingDown();

  // Derive currentPage from the pathname for Navbar active state
  const currentPage = deriveCurrentPage(location.pathname);

  // UI State
  const [showLogin, setShowLogin] = useState<boolean>(false);
  const [loginMode, setLoginMode] = useState<'USER' | 'ADMIN'>('USER');
  const [sessionEnded, setSessionEnded] = useState<boolean>(false);
  const [showAI, setShowAI] = useState<boolean>(false);
  const [aiInitialQuery, setAiInitialQuery] = useState<string | undefined>(undefined);
  const [showAgenda, setShowAgenda] = useState<boolean>(false);
  const [contactModal, setContactModal] = useState<{ isOpen: boolean; subject?: string }>({ isOpen: false });

  // Opening without a query must clear any stale pending question,
  // otherwise a previous hero-search query would replay on plain opens.
  const openAI = (query?: string) => {
    const trimmed = query?.trim();
    setAiInitialQuery(trimmed ? trimmed : undefined);
    setShowAI(true);
  };

  // A link to /admin or /member opened without a session: the invitation sent to a
  // new person points there, so the sign-in has to come up by itself
  const request = location.state as LoginRequest | null;
  const requestedLogin = request?.login;
  const requestedAfterEnd = request?.sessionEnded ?? false;
  useEffect(() => {
    if (!requestedLogin || authLoading) return;
    if (!isAuthenticated) {
      setLoginMode(requestedLogin);
      setSessionEnded(requestedAfterEnd);
      setShowLogin(true);
    }
    // Consumed, or a reload of the page would ask again
    navigate(location.pathname, { replace: true, state: null });
  }, [requestedLogin, requestedAfterEnd, authLoading, isAuthenticated, navigate, location.pathname]);

  const closeLogin = () => { setShowLogin(false); setSessionEnded(false); };

  const handleOpenLogin = (mode: 'USER' | 'ADMIN') => {
    // Already inside: going straight in beats asking for the password again
    if (isAuthenticated && (mode === 'USER' || me?.areas.length)) {
      navigate(mode === 'ADMIN' ? '/admin' : '/member');
      return;
    }
    setLoginMode(mode);
    setShowLogin(true);
  };

  const handleLoginSuccess = (role: 'USER' | 'ADMIN') => {
    if (role === 'ADMIN') navigate('/admin');
    else navigate('/member');
  };

  const openContact = (subject: string = 'Geral') => setContactModal({ isOpen: true, subject });

  // Determine if footer should be hidden
  const hideFooter = location.pathname.startsWith('/blog/') || location.pathname === '/member';
  // A live scoreboard: the floating chat button would sit on top of the points column on a phone
  const hideChatButton = /\/torneio\/?$/.test(location.pathname);

  if (isBackendDown) {
    return (
      <ServiceScreen
        icon={<WifiOff size={28} />}
        title="Serviço indisponível"
        text="Não foi possível ligar ao servidor. Verifique a sua ligação à internet e tente novamente dentro de momentos."
        onRetry={() => window.location.reload()}
      />
    );
  }

  if (settings.maintenanceMode) {
    // Undecided until the session and the role resolve: an administrator must
    // not see the maintenance notice flash before the site appears
    const roleUnknown = authLoading || (isAuthenticated && me === undefined);
    if (roleUnknown) {
      return (
        <div className="min-h-screen bg-slate-50 dark:bg-dark-bg flex items-center justify-center" role="status" aria-label="A verificar acesso">
          <Loader2 className="w-8 h-8 animate-spin text-brand-500" aria-hidden="true" />
        </div>
      );
    }
    if (!me?.areas.length) {
      return (
        <>
          <ServiceScreen
            icon={<Wrench size={28} />}
            title="Portal em manutenção"
            text="Estamos a fazer melhorias no portal. Voltamos dentro de momentos — obrigado pela paciência."
            footer={
              <button
                type="button"
                onClick={() => handleOpenLogin('ADMIN')}
                className="mt-2 inline-flex items-center gap-2 rounded-full px-4 py-1.5 text-[11px] font-semibold uppercase tracking-widest text-slate-600 transition-colors hover:text-slate-900 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-brand-500 dark:text-slate-400 dark:hover:text-white"
              >
                <ShieldCheck size={12} aria-hidden="true" /> Acesso reservado
              </button>
            }
          />
          <LoginModal
            isOpen={showLogin}
            onClose={closeLogin}
            mode={loginMode}
            sessionEnded={sessionEnded}
            onLogin={handleLoginSuccess}
          />
        </>
      );
    }
  }

  return (
    <ToastProvider>
      <div className="font-sans text-slate-800 dark:text-slate-100 bg-slate-50 dark:bg-dark-bg min-h-screen flex flex-col selection:bg-brand-500 selection:text-white">
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:top-4 focus:left-4 focus:z-200 focus:px-4 focus:py-2 focus:bg-brand-700 focus:text-white focus:rounded-lg focus:shadow-lg focus:outline-hidden"
        >
          Saltar para o conteúdo
        </a>
        <ScrollToTop />

        <Navbar
          currentPage={currentPage}
          onNavigate={(page: string) => navigate(pageToPath(page))}
          onMemberLogin={() => handleOpenLogin('USER')}
          onOpenAgenda={() => setShowAgenda(true)}
          onAdminLogin={() => handleOpenLogin('ADMIN')}
        />

        <main id="main-content" className="grow">
          <Outlet context={{ onAskAI: openAI, openContact, openMemberLogin: () => handleOpenLogin('USER'), handleLogout }} />
        </main>

        {/* Floating AI Action Button */}
        {!showAI && settings.enableChatbot && !hideChatButton && (
          <button
            data-chatbot-trigger
            onClick={() => openAI()}
            aria-label={`Abrir o assistente ${settings.siteName}`}
            // On a phone it covers the end of lines and buttons, so it steps aside while the page moves down
            className={cn("fixed bottom-6 right-6 z-40 w-14 h-14 sm:w-16 sm:h-16 bg-linear-to-br from-brand-500 via-brand-600 to-brand-800 rounded-2xl flex items-center justify-center shadow-[0_18px_40px_-12px_rgb(var(--brand-600)/0.7)] hover:scale-105 active:scale-95 transition-all group animate-fade-in-up ring-1 ring-white/25 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-brand-500", readingDown && 'max-sm:invisible')}
          >
            <MessageCircle size={28} className="text-white" />
            <div className="absolute right-full mr-4 bg-white dark:bg-dark-surface border border-slate-900/10 dark:border-white/10 px-4 py-2 rounded-xl text-xs text-slate-900 dark:text-white opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap shadow-xl">
              Como posso ajudar?
            </div>
          </button>
        )}

        {/* Global Modals */}
        <AIModal
          isOpen={showAI}
          onClose={() => setShowAI(false)}
          initialQuery={aiInitialQuery}
          onInitialQueryConsumed={() => setAiInitialQuery(undefined)}
        />
        <AgendaModal
          isOpen={showAgenda}
          onClose={() => setShowAgenda(false)}
          events={events}
          onEventClick={(event) => {
            setShowAgenda(false);
            navigate(eventPath(event.slug));
          }}
        />
        <ContactModal
          isOpen={contactModal.isOpen}
          onClose={() => setContactModal({ isOpen: false })}
          initialSubject={contactModal.subject}
        />
        <LoginModal
          isOpen={showLogin}
          onClose={closeLogin}
          mode={loginMode}
          sessionEnded={sessionEnded}
          onLogin={handleLoginSuccess}
        />

        {/* Footer is hidden on certain views */}
        {!hideFooter && (
          <Footer
            onContact={() => openContact('Geral')}
            onNavigate={(page: string) => navigate(pageToPath(page))}
            onAdminLogin={() => handleOpenLogin('ADMIN')}
          />
        )}
      </div>
    </ToastProvider>
  );
};

/**
 * Maps a URL pathname to the legacy page id used by Navbar for active state.
 */
function deriveCurrentPage(pathname: string): string {
  if (pathname === '/') return PAGES.HOME;
  if (pathname === '/about') return PAGES.ABOUT;
  if (pathname === '/history') return 'history';
  if (pathname === '/team') return 'team';
  if (pathname === '/events' || pathname.startsWith('/events/')) return PAGES.EVENTS;
  if (pathname === '/clubes' || pathname.startsWith('/clubes/')) return 'clubs';
  if (pathname === '/blog') return PAGES.BLOG;
  if (pathname.startsWith('/blog/')) return PAGES.BLOG;
  if (pathname === '/gallery') return PAGES.GALLERY;
  if (pathname === '/member') return PAGES.MEMBER;
  if (pathname === '/admin') return PAGES.ADMIN;
  // Pages outside the menu highlight nothing; the navbar goes solid as on any inner page
  return '';
}

/**
 * Maps legacy page ids (used by Navbar/Footer) to URL paths.
 */
function pageToPath(page: string): string {
  switch (page) {
    case PAGES.HOME: return '/';
    case PAGES.ABOUT: return '/about';
    case 'history': return '/history';
    case 'team': return '/team';
    case PAGES.EVENTS: return '/events';
    case 'clubs': return '/clubes';
    case PAGES.BLOG: return '/blog';
    case PAGES.GALLERY: return '/gallery';
    case PAGES.MEMBER: return '/member';
    case PAGES.ADMIN: return '/admin';
    default: return '/';
  }
}
