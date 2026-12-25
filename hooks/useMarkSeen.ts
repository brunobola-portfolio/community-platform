import { useEffect } from 'react';
import { useMutation } from 'convex/react';
import { api } from '../convex/_generated/api';

/** Records that the signed-in person opened the backoffice or the member area; the server writes at most hourly. */
export function useMarkSeen(isAuthenticated: boolean) {
    const markSeen = useMutation(api.users.markSeen);
    useEffect(() => {
        // Only feeds "último acesso": a failure must never disturb the page
        if (isAuthenticated) markSeen({}).catch(() => undefined);
    }, [isAuthenticated, markSeen]);
}
