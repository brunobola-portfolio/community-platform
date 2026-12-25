import { CalendarDays, Landmark, Megaphone, ShieldCheck, Users, Wallet, type LucideIcon } from 'lucide-react';
import { PROFILES, areasFor, isStaffProfile, type StaffProfile } from '../../../convex/lib/permissions';
import type { FunctionReturnType } from 'convex/server';
import type { api } from '../../../convex/_generated/api';
import type { Id } from '../../../convex/_generated/dataModel';
import { visibleTabNames } from '../constants';

export type AccessRow = FunctionReturnType<typeof api.access.list>[number];
export type ClubOption = FunctionReturnType<typeof api.access.clubOptions>[number];

/** One choice for the administrator, two fields (role and profile) on the server. */
export type AccessKind = 'admin' | 'user' | StaffProfile;

export interface AccessSelection {
    kind: AccessKind;
    /** null = every club. */
    clubIds: Id<'clubs'>[] | null;
}

interface AccessOption {
    kind: AccessKind;
    title: string;
    text: string;
    icon: LucideIcon;
}

const profileOption = (kind: StaffProfile, icon: LucideIcon): AccessOption => ({ kind, icon, title: PROFILES[kind].label, text: PROFILES[kind].summary });

export const ACCESS_OPTIONS: AccessOption[] = [
    profileOption('direcao', Landmark),
    profileOption('eventos', CalendarDays),
    profileOption('comunicacao', Megaphone),
    profileOption('tesouraria', Wallet),
    { kind: 'admin', title: 'Administrador', text: 'Tudo, incluindo acessos, email, assistente e definições. Dê a uma ou duas pessoas.', icon: ShieldCheck },
    { kind: 'user', title: 'Sócio', text: 'Só a área de sócio: cartão, quotas, inscrições e documentos.', icon: Users },
];

export const optionFor = (kind: AccessKind): AccessOption => ACCESS_OPTIONS.find(o => o.kind === kind) ?? ACCESS_OPTIONS[ACCESS_OPTIONS.length - 1];

export const canLimitToClubs = (kind: AccessKind): boolean => isStaffProfile(kind) && PROFILES[kind].canLimitToClubs;

/** Unknown profiles open nothing on the server, so they read as a member here too. */
export function kindOf(account: { role: string; profile: string | null }): AccessKind {
    if (account.role === 'admin') return 'admin';
    const profile = account.profile ?? undefined;
    return account.role === 'staff' && isStaffProfile(profile) ? profile : 'user';
}

/** Arguments for api.access.grant and api.access.setRole. */
export function accessArgsFor({ kind, clubIds }: AccessSelection) {
    if (kind === 'admin' || kind === 'user') return { role: kind };
    return { role: 'staff' as const, profile: kind, ...(clubIds && canLimitToClubs(kind) ? { clubIds } : {}) };
}

/** What the person will find when they enter, in the words of the menu. */
export function whatTheySee(kind: AccessKind): string {
    if (kind === 'user') return 'Vai ver a área de sócio. Não entra no backoffice.';
    if (kind === 'admin') return 'Vai ver o backoffice completo.';
    const names = visibleTabNames(areasFor({ role: 'staff', profile: kind }));
    return `Vai ver: ${names.join(', ')}.`;
}

/** The page that opens the right sign-in for this kind of access. */
export const entryPath = (kind: AccessKind): string => (kind === 'user' ? '/member' : '/admin');
