/**
 * Where a link written by the assistant may lead. A model can invent an address,
 * and text in the site's own data could try to plant one, so only known pages of
 * the site and the association's own external profiles become clickable; anything
 * else stays as plain text.
 */

export type AssistantLink = { kind: 'internal'; path: string } | { kind: 'external'; href: string };

/** First segment of every public page (router.tsx). The backoffice is left out on purpose. */
const PUBLIC_PAGES = new Set(['', 'about', 'ajuda', 'history', 'team', 'events', 'clubes', 'sorteios', 'blog', 'gallery', 'member', 'privacidade']);

export interface LinkContext {
  /** The site's own origin, so an absolute link to it opens in place. */
  origin?: string;
  /** Profile and map addresses from the settings. */
  trustedUrls?: Array<string | undefined>;
  contactEmail?: string;
  contactPhone?: string;
}

/** Digits only, without the Portuguese prefix, so "+351 234 000 000" and "234000000" are the same number. */
const phoneDigits = (phone: string) => phone.replace(/\D/g, '').replace(/^(00)?351(?=\d{9}$)/, '');

const pathOf = (url: URL) => url.pathname.replace(/\/+$/, '');

/** Instagram and Facebook host everybody: only the association's own profile, and what is under it, counts. */
function underTrusted(url: URL, known: string | undefined): boolean {
  if (!known) return false;
  let trusted: URL;
  try {
    trusted = new URL(known);
  } catch {
    return false;
  }
  if (trusted.origin !== url.origin) return false;
  const profile = pathOf(trusted);
  // facebook.com/profile.php?id=… tells profiles apart in the query
  if (trusted.search) return pathOf(url) === profile && url.search === trusted.search;
  return pathOf(url) === profile || (profile !== '' && pathOf(url).startsWith(`${profile}/`));
}

function internal(path: string): AssistantLink | null {
  // Browsers read "//host" and "/\host" as another site; control characters are dropped before that check
  if (!/^\/(?![/\\])[^\s\\]*$/.test(path)) return null;
  const segment = path.slice(1).split(/[/?#]/, 1)[0].toLowerCase();
  if (!PUBLIC_PAGES.has(segment) || path.includes('..')) return null;
  return { kind: 'internal', path };
}

function isMap(url: URL): boolean {
  return url.host === 'maps.google.com' || (/^(www\.)?google\.(com|pt)$/.test(url.host) && /^\/maps(\/|$)/.test(url.pathname));
}

export function resolveAssistantLink(raw: string, context: LinkContext = {}): AssistantLink | null {
  const href = raw.trim();
  if (href.startsWith('/')) return internal(href);
  if (/^tel:/i.test(href)) {
    const number = phoneDigits(href);
    return number && context.contactPhone && number === phoneDigits(context.contactPhone) ? { kind: 'external', href: `tel:${href.slice(4).replace(/[^\d+]/g, '')}` } : null;
  }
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
  const trusted = (context.trustedUrls ?? []).some((known) => underTrusted(url, known));
  return trusted || isMap(url) ? { kind: 'external', href: url.href } : null;
}
