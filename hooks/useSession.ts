import { useCallback, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuthActions } from '@convex-dev/auth/react';

/**
 * Whether the person asked to leave. Outside React because the page that asks
 * is gone by the time the session closes, and the next one has to know.
 */
let leaving = false;
export const leftOnPurpose = (): boolean => leaving;

/** Signs out because the person asked: back to the home page, with no sign-in window. */
export function useLeave() {
    const { signOut } = useAuthActions();
    const navigate = useNavigate();
    return useCallback(async () => {
        leaving = true;
        await signOut();
        navigate('/', { replace: true });
    }, [signOut, navigate]);
}

/**
 * The browser keeps its token for up to an hour after the server closed the
 * session (account removed, password changed or reset elsewhere). `me` is null
 * then: dropping the token makes the page treat the person as signed out.
 */
export function useClosedSession(isAuthenticated: boolean, me: object | null | undefined) {
    const { signOut } = useAuthActions();
    const inside = Boolean(me);
    useEffect(() => { if (inside) leaving = false; }, [inside]);
    const closed = isAuthenticated && me === null;
    useEffect(() => { if (closed && !leaving) void signOut(); }, [closed, signOut]);
}
