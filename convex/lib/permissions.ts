/**
 * Who may do what in the backoffice. Pure and shared: the server enforces it
 * (convex/lib/auth.ts), the sidebar hides what a person cannot use, and the
 * tests pin the table. Areas are coarse on purpose — a profile is picked by
 * name when giving access, never assembled permission by permission.
 */

export const AREAS = [
    'homepage', 'events', 'raffles', 'news', 'gallery', 'people', 'sponsors', 'members', 'messages',
    'documents', 'notifications', 'categories', 'logs', 'access', 'email', 'ai', 'settings',
] as const;
export type Area = (typeof AREAS)[number];

/** Profiles for people who help run the site without being administrators. */
export const STAFF_PROFILES = ['direcao', 'eventos', 'comunicacao', 'tesouraria'] as const;
export type StaffProfile = (typeof STAFF_PROFILES)[number];

export interface ProfileInfo {
    label: string;
    /** One line shown next to the choice when giving access. */
    summary: string;
    areas: readonly Area[];
    /** May be limited to the events and tournaments of some clubs. */
    canLimitToClubs: boolean;
}

/** Technical areas stay with administrators: keys, sign-in and the site's identity. */
const ADMIN_ONLY: readonly Area[] = ['access', 'email', 'ai', 'settings'];

export const PROFILES: Record<StaffProfile, ProfileInfo> = {
    direcao: {
        label: 'Direção',
        summary: 'Todo o conteúdo e a gestão do dia a dia. Não mexe em acessos, email, assistente nem definições.',
        areas: AREAS.filter((a) => !ADMIN_ONLY.includes(a)),
        canLimitToClubs: false,
    },
    eventos: {
        label: 'Eventos e torneios',
        summary: 'Eventos, inscrições, clubes, torneios, resultados e sorteios.',
        areas: ['events', 'raffles'],
        canLimitToClubs: true,
    },
    comunicacao: {
        label: 'Comunicação',
        summary: 'Notícias, galeria, página inicial, equipa, história, categorias e avisos aos sócios.',
        areas: ['news', 'gallery', 'homepage', 'people', 'notifications', 'categories'],
        canLimitToClubs: false,
    },
    tesouraria: {
        label: 'Tesouraria',
        summary: 'Sócios, quotas, parceiros, níveis de parceria e sorteios.',
        areas: ['members', 'sponsors', 'raffles'],
        canLimitToClubs: false,
    },
};

/** The part of an account that decides its permissions. */
export interface AccessSubject {
    role?: string;
    profile?: string;
    mustChangePassword?: boolean;
}

export function isStaffProfile(value: string | undefined): value is StaffProfile {
    return STAFF_PROFILES.includes(value as StaffProfile);
}

/**
 * Areas an account may use. Unknown roles and profiles get nothing: a value
 * nobody recognises must never open a door.
 */
export function areasFor(subject: AccessSubject | null | undefined): readonly Area[] {
    if (!subject) return [];
    if (subject.role === 'admin') return AREAS;
    if (subject.role === 'staff' && isStaffProfile(subject.profile)) return PROFILES[subject.profile].areas;
    return [];
}

export function canUse(subject: AccessSubject | null | undefined, area: Area): boolean {
    return areasFor(subject).includes(area);
}

/**
 * Why this account may not proceed, or null when it may. The one rule behind
 * requireAdmin, requireArea and every query an action asks before acting, so
 * no path can forget that a temporary password opens nothing but the screen
 * that replaces it (access.changeOwnPassword).
 */
export function accessProblem(subject: AccessSubject | null | undefined, need: Area | "any" | "admin"): string | null {
    if (!subject) return "Autenticação necessária. Inicie sessão para continuar.";
    if (need === "admin") {
        if (subject.role !== "admin") return "Acesso negado. Permissões de administrador necessárias.";
    } else if (need === "any" ? areasFor(subject).length === 0 : !canUse(subject, need)) {
        return "Acesso negado. O seu perfil não inclui esta área.";
    }
    return subject.mustChangePassword ? "Defina primeiro a sua palavra-passe para começar a usar o backoffice." : null;
}

export function isBackofficeUser(subject: AccessSubject | null | undefined): boolean {
    return areasFor(subject).length > 0;
}

/**
 * True when someone limited to some clubs may touch a record of `clubId`.
 * No limit (undefined) reaches everything; a limited person never reaches
 * records without a club.
 */
export function inClubScope(limit: readonly string[] | undefined, clubId: string | undefined): boolean {
    if (limit === undefined) return true;
    return clubId !== undefined && limit.includes(clubId);
}

/** Label of an account's kind, for lists and the activity log. */
export function accessLabel(subject: AccessSubject): string {
    if (subject.role === 'admin') return 'Administrador';
    if (subject.role === 'staff' && isStaffProfile(subject.profile)) return PROFILES[subject.profile].label;
    return 'Sócio';
}
