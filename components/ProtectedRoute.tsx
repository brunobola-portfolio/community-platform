import React, { useEffect, useRef } from 'react';
import { Navigate } from 'react-router-dom';
import { useConvexAuth, useQuery } from 'convex/react';
import { Loader2 } from 'lucide-react';
import { api } from '../convex/_generated/api';
import { FirstPasswordScreen } from './account/FirstPasswordScreen';
import { useMarkSeen } from '../hooks/useMarkSeen';
import { leftOnPurpose, useClosedSession } from '../hooks/useSession';

/** Router state that asks the public layout to open the sign-in dialog. */
export interface LoginRequest {
  login?: 'USER' | 'ADMIN';
  /** The person was inside and the session closed by itself, so the dialog says why it is there. */
  sessionEnded?: boolean;
}

interface ProtectedRouteProps {
  children: React.ReactNode;
  /** "admin": anyone with a backoffice profile; each tab and mutation then checks its own area. */
  role?: 'admin';
}

export const ProtectedRoute: React.FC<ProtectedRouteProps> = ({ children, role }) => {
  const { isAuthenticated, isLoading } = useConvexAuth();
  const me = useQuery(api.users.me, isAuthenticated ? {} : 'skip');
  useClosedSession(isAuthenticated, me);
  useMarkSeen(isAuthenticated);
  const wasInside = useRef(false);
  useEffect(() => { if (isAuthenticated) wasInside.current = true; }, [isAuthenticated]);

  // Without an account there is nothing to show: it is still loading, or the session has just closed
  if (isLoading || (isAuthenticated && !me)) {
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-dark-bg flex items-center justify-center">
        <div className="flex flex-col items-center gap-4">
          <Loader2 className="w-8 h-8 animate-spin text-brand-500" />
          <p className="text-slate-600 dark:text-slate-400 text-sm">A verificar autenticação...</p>
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    // Signing out also lands here, and must not be answered with a sign-in dialog
    const request: LoginRequest = wasInside.current && leftOnPurpose()
      ? {}
      : { login: role === 'admin' ? 'ADMIN' : 'USER', sessionEnded: wasInside.current };
    return <Navigate to="/" replace state={request} />;
  }

  // Defense-in-depth: the server already checks every area; this keeps members
  // out of the admin shell, in the one place their account does open
  if (role === 'admin' && !me?.areas.length) {
    return <Navigate to="/member" replace />;
  }

  if (role === 'admin' && me?.mustChangePassword) {
    return <FirstPasswordScreen name={me.name} email={me.email} />;
  }

  return <>{children}</>;
};
