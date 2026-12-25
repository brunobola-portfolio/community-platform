/**
 * Where a link written by the assistant may lead. A model can invent an address,
 * and text in the site's own data could try to plant one, so only known pages of
 * the site and the association's own external profiles become clickable; anything
 * else stays as plain text.
 */

export type AssistantLink = { kind: 'internal'; path: string } | { kind: 'external'; href: string };

/** First segment of every public page (router.tsx). The backoffice is left out on purpose. */
const PUBLIC_PAGES = new Set(['', 'about', 'ajuda', 'history', 'team', 'events', 'clubes', 'sorteios', 'blog', 'gallery', 'member', 'privacidade']);

const MAP_HOSTS = new Set(['maps.app.goo.gl', 'maps.google.com', 'www.openstreetmap.org']);

export interface LinkContext {
  /** The site's own origin, so an absolute link to it opens in place. */
  origin?: string;
  /** Addresses from the settings whose hosts the association already links to. */
  trustedUrls?: Array<string | undefined>;
  contactEmail?: string;
}

function hostOf(url: string | undefined): string | null {
  try {
    return url ? new URL(url).host : null;
  } catch {
    return null;
  }
}

function internal(path: string): AssistantLink | null {
  // Browsers read "//host" and "/\host" as another site; control characters are dropped before that check
  if (!/^\/(?![/\\])[^\s\\]*$/.test(path)) return null;
  const segment = path.slice(1).split(/[/?#]/, 1)[0].toLowerCase();
  if (!PUBLIC_PAGES.has(segment) || path.includes('..')) return null;
  return { kind: 'internal', path };
}

function isMap(url: URL): boolean {
  return MAP_HOSTS.has(url.host) || (/^(www\.)?google\.(com|pt)$/.test(url.host) && url.pathname.startsWith('/maps'));
}

export function resolveAssistantLink(raw: string, context: LinkContext = {}): AssistantLink | null {
  const href = raw.trim();
  if (href.startsWith('/')) return internal(href);
  if (/^tel:\+?[\d\s()-]{6,20}$/i.test(href)) return { kind: 'external', href: href.replace(/\s/g, '') };
  if (/^mailto:/i.test(href)) {
    const address = href.slice(7).toLowerCase();
    return context.contactEmail && address === context.contactEmail.toLowerCase() ? { kind: 'external', href } : null;
  }
  let url: URL;
  try {
    url = new URL(href);
  } catch {
    return null;
  }
  if (context.origin && url.origin === context.origin) return internal(`${url.pathname}${url.search}${url.hash}`);
  if (url.protocol !== 'https:' || url.username || url.password) return null;
  const trusted = (context.trustedUrls ?? []).some((known) => hostOf(known) === url.host);
  return trusted || isMap(url) ? { kind: 'external', href: url.href } : null;
}
