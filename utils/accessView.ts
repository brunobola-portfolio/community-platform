/**
 * How an account's sign-in state reads in the Acessos tab. The server writes
 * `lastSeenAt` at most once an hour, so the text speaks in days.
 */

const DAY = 24 * 60 * 60 * 1000;

function startOfDay(at: number): number {
    const d = new Date(at);
    d.setHours(0, 0, 0, 0);
    return d.getTime();
}

/** "Hoje", "Ontem", "Há 3 dias"… */
export function lastSeenText(at: number, now: number = Date.now()): string {
    // Rounded: the day the clocks change has 23 or 25 hours
    const days = Math.max(0, Math.round((startOfDay(now) - startOfDay(at)) / DAY));
    if (days === 0) return 'Hoje';
    if (days === 1) return 'Ontem';
    if (days < 14) return `Há ${days} dias`;
    if (days < 60) return `Há ${Math.floor(days / 7)} semanas`;
    if (days < 365) return `Há ${Math.floor(days / 30)} meses`;
    return 'Há mais de um ano';
}

export interface EntryState {
    text: string;
    /** Something the administrator may want to follow up. */
    pending: boolean;
}

/**
 * Accounts older than the "último acesso" record have neither date nor a
 * temporary password: they may well sign in every day, so nothing is claimed.
 */
export function entryState(account: { lastSeenAt: number | null; mustChangePassword: boolean }, now: number = Date.now()): EntryState {
    if (account.mustChangePassword) {
        return account.lastSeenAt === null
            ? { text: 'Ainda não entrou', pending: true }
            : { text: 'Palavra-passe temporária', pending: true };
    }
    return { text: account.lastSeenAt === null ? 'Sem registo' : lastSeenText(account.lastSeenAt, now), pending: false };
}

export interface WelcomeData {
    name?: string;
    email: string;
    siteName: string;
    /** Page that opens the sign-in: the backoffice or the member area. */
    link: string;
    /** A new password for an account that already existed. */
    reset?: boolean;
}

function opening({ name, siteName, reset }: Pick<WelcomeData, 'name' | 'siteName' | 'reset'>): string {
    const first = name?.trim().split(' ')[0];
    return `${first ? `Olá ${first}!` : 'Olá!'} ${reset ? `Tem uma nova palavra-passe para o portal ${siteName}.` : `Já tem acesso ao portal ${siteName}.`}`;
}

/** The invitation without the password, for the message that carries the link. */
export function welcomeText(data: Omit<WelcomeData, 'link'>): string {
    return [
        opening(data),
        '',
        `Entre com o email ${data.email}.`,
        'A palavra-passe temporária segue na próxima mensagem. Depois de entrar, escolhe uma só sua.',
    ].join('\n');
}

/** Everything in one text, for whoever prefers a single private message. */
export function welcomeMessage(data: WelcomeData & { password: string }): string {
    return [
        opening(data),
        '',
        `Entre em ${data.link} com:`,
        `Email: ${data.email}`,
        `Palavra-passe temporária: ${data.password}`,
        '',
        'Depois de entrar, escolhe uma palavra-passe só sua.',
    ].join('\n');
}
