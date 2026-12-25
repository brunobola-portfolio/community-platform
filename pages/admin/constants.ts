
/**
 * Admin panel constants and shared utilities.
 */

import { Users, Lightbulb, Target, Heart, Sparkles, Handshake, Activity, Shield, Trophy, LucideIcon } from 'lucide-react';
import type { Area } from '../../convex/lib/permissions';
import type { Tab } from './types';

export const ICON_MAP: Record<string, LucideIcon> = {
    Users, Lightbulb, Target, Heart, Sparkles, Handshake, Activity, Shield, Trophy
};

// Standardized input styling across the admin panel
// min-w-0 prevents grid children from overflowing their track (grid items
// default to min-width: auto, which lets long placeholder/content widths
// push past the column and clip neighbouring fields)
export const STD_INPUT_CLASS =
    "w-full min-w-0 bg-slate-950/50 border border-slate-800 rounded-lg p-3 text-white placeholder:text-slate-600 focus:border-brand-500 focus:ring-1 focus:ring-brand-500/50 outline-hidden transition-all";

export const LABEL_CLASS =
    "text-xs font-mono text-brand-400 uppercase tracking-wider font-bold mb-1.5 block";

// Contextual label for the primary action of each list tab
export const NEW_LABELS: Partial<Record<Tab, string>> = {
    events: 'Novo evento', news: 'Nova notícia', members: 'Novo membro', sponsors: 'Novo parceiro',
    gallery: 'Novo álbum', documents: 'Novo documento', notifications: 'Nova notificação',
    categories: 'Nova categoria', tiers: 'Novo nível', homepage: 'Nova área', historia: 'Novo marco',
};

/** One line per tab explaining what it controls on the public site. */
export const TAB_DESCRIPTIONS: Partial<Record<Tab, string>> = {
    homepage: 'Áreas de atuação e números em destaque da página inicial.',
    events: 'Agenda pública, inscrições e torneios. Rascunhos ficam invisíveis no portal.',
    registrations: 'Quem se inscreveu em cada evento: confirmar, cancelar, exportar a lista.',
    clubs: 'Clubes e secções da associação: página própria, torneios e ranking da época.',
    raffles: 'Sorteios de prémios com números, do primeiro bilhete ao vencedor no ecrã.',
    tournaments: 'Equipas, sorteio, resultados e classificação ao vivo dos torneios.',
    news: 'Notícias do blog. Só as publicadas aparecem no portal.',
    members: 'Corpos sociais mostrados na página Equipa, pela ordem definida.',
    sponsors: 'Apoios e parceiros mostrados na faixa da página inicial.',
    gallery: 'Álbuns e fotografias da galeria pública.',
    historia: 'Linha do tempo da página História.',
    leads: 'Mensagens de contacto e pedidos de parceria recebidos no portal.',
    'member-quotas': 'Registo de sócios e estado das quotas mostrado na área reservada.',
    email: 'O serviço que envia os emails do site: confirmações de inscrição e avisos à Direção.',
    access: 'Quem entra no portal e quem gere o site: dar acesso, mudar o tipo e repor palavras-passe.',
    documents: 'Estatutos, atas e regulamentos disponíveis aos sócios.',
    notifications: 'Avisos mostrados aos sócios com sessão iniciada.',
    categories: 'Categorias e cores usadas por eventos e notícias.',
    tiers: 'Níveis de parceria propostos no formulário de apoios.',
    ai: 'Fornecedor, modelos e limites do assistente do portal.',
    settings: 'Identidade, contactos, quotas e textos que alimentam todo o portal.',
    help: 'Guias passo a passo para tudo o que se faz no backoffice.',
};

/** What each tab needs (convex/lib/permissions.ts); tabs not listed are open to every backoffice profile. */
export const TAB_AREAS: Partial<Record<Tab, Area>> = {
    homepage: 'homepage', events: 'events', registrations: 'events', clubs: 'events', tournaments: 'events', raffles: 'raffles',
    news: 'news', gallery: 'gallery', members: 'people', historia: 'people', sponsors: 'sponsors', tiers: 'sponsors',
    leads: 'messages', 'member-quotas': 'members', documents: 'documents', notifications: 'notifications',
    categories: 'categories', access: 'access', email: 'email', ai: 'ai', settings: 'settings',
};

export const canOpenTab = (tab: Tab, areas: readonly string[]): boolean => {
    const area = TAB_AREAS[tab];
    return area === undefined || areas.includes(area);
};

/** Names of the tabs these areas open, in menu order; Início and Ajuda are open to everyone. */
export const visibleTabNames = (areas: readonly string[]): string[] =>
    (Object.keys(TAB_AREAS) as Tab[]).filter(tab => canOpenTab(tab, areas)).map(tab => TAB_NAMES[tab]);

export const TAB_NAMES: Record<Tab, string> = {
    dashboard: "Início",
    events: "Eventos",
    registrations: "Inscrições",
    clubs: "Clubes",
    tournaments: "Torneios",
    raffles: "Sorteios de prémios",
    news: "Notícias",
    members: "Membros",
    sponsors: "Parceiros",
    categories: "Categorias",
    tiers: "Níveis de Parceria",
    settings: "Definições",
    documents: "Documentos",
    notifications: "Avisos aos sócios",
    gallery: "Galeria",
    historia: "História",
    leads: "Mensagens recebidas",
    "member-quotas": "Sócios & Quotas",
    email: "Email",
    access: "Acessos",
    homepage: "Página inicial",
    ai: "Assistente virtual",
    help: "Ajuda"
};

/** Helper to format ISO dates for HTML datetime-local inputs */
export const formatDateForInput = (dateString?: string): string => {
    if (!dateString) return '';
    const date = new Date(dateString);
    const offsetMs = date.getTimezoneOffset() * 60 * 1000;
    const localDate = new Date(date.getTime() - offsetMs);
    return localDate.toISOString().slice(0, 16);
};

export const getGreeting = (): string => {
    const hour = new Date().getHours();
    if (hour < 12) return 'Bom dia';
    if (hour < 18) return 'Boa tarde';
    return 'Boa noite';
};
