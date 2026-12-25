import React from 'react';
import { Link } from 'react-router-dom';
import { Shield } from 'lucide-react';
import { useClubs } from '../../hooks/useClubs';
import { clubPath } from '../../utils/share';

interface ClubChipProps {
    clubId?: string;
}

/** The club that runs an event, linked to its page. Nothing for an event of the association or a hidden club. */
export const ClubChip: React.FC<ClubChipProps> = ({ clubId }) => {
    const club = useClubs().find(c => c._id === clubId);
    if (!club) return null;
    return (
        <Link
            to={clubPath(club.slug)}
            onClick={e => e.stopPropagation()}
            className="relative inline-flex items-center gap-1.5 rounded-full bg-brand-500/10 px-2.5 py-0.5 text-xs font-semibold text-brand-700 ring-1 ring-brand-500/25 hover:bg-brand-500/20 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-brand-500 after:absolute after:-inset-x-1 after:-inset-y-3 dark:text-brand-300"
        >
            <Shield size={13} aria-hidden="true" /> {club.name}
        </Link>
    );
};
