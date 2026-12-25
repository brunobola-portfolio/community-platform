import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { absoluteUrl, clubPath, eventPath, eventShareText, facebookShareUrl, postPath, whatsappShareUrl } from '../utils/share';
import { escapeHtml, renderSharePage, resolveImageUrl, scriptString, shortDescription, SHARE_DESCRIPTION_LENGTH } from '../convex/lib/shareHtml';
import { raffleSummary, sharedPath, shareTarget } from '../convex/lib/shareTarget';
import { convexSiteOrigin, sharePreviewRule } from '../vite.config';

describe('share links', () => {
  it('builds addresses a slug cannot break out of', () => {
    expect(eventPath('festa de verão')).toBe('/events/festa%20de%20ver%C3%A3o');
    expect(postPath('a/b')).toBe('/blog/a%2Fb');
    expect(clubPath('petanca')).toBe('/clubes/petanca');
    expect(absoluteUrl('/events/x', 'https://example.org')).toBe('https://example.org/events/x');
  });

  it('puts the link on its own last line for WhatsApp, where the preview is built from it', () => {
    const url = whatsappShareUrl('*Arraial*\nSábado', 'https://example.org/events/arraial');
    const text = decodeURIComponent(url.split('text=')[1]);
    expect(text.split('\n').at(-1)).toBe('https://example.org/events/arraial');
    expect(url.startsWith('https://wa.me/?text=')).toBe(true);
  });

  it('sends only the URL to Facebook, which ignores any text', () => {
    expect(facebookShareUrl('https://example.org/blog/x?a=1'))
      .toBe('https://www.facebook.com/sharer/sharer.php?u=https%3A%2F%2Fexample.org%2Fblog%2Fx%3Fa%3D1');
  });

  it('writes what, when and where for an event', () => {
    const text = eventShareText({ title: 'Arraial', date: '2026-06-13T21:30:00', location: 'Sede' });
    const [title, line] = text.split('\n');
    expect(title).toBe('*Arraial*');
    expect(line).toMatch(/^S[áa]bado, 13 de junho às 21:30 · Sede$/);
  });

  it('leaves the time out of an all-day event', () => {
    expect(eventShareText({ title: 'Feira', date: '2026-06-13T00:00:00' })).not.toContain(' às ');
  });
});

describe('preview page', () => {
  const card = {
    siteName: 'ACR Vila Nova',
    title: 'Arraial "de" <Verão>',
    description: 'Música e sardinhas.',
    image: 'https://x.convex.cloud/api/storage/abc',
    canonicalUrl: 'https://example.org/events/arraial',
    type: 'event' as const,
  };

  it('carries the content, not the generic site card', () => {
    const html = renderSharePage(card);
    expect(html).toContain('<meta property="og:image" content="https://x.convex.cloud/api/storage/abc">');
    expect(html).toContain('<meta property="og:url" content="https://example.org/events/arraial">');
    expect(html).toContain('<meta property="og:description" content="Música e sardinhas.">');
  });

  it('escapes a title that tries to leave its attribute', () => {
    const html = renderSharePage(card);
    expect(html).toContain('content="Arraial &quot;de&quot; &lt;Verão&gt;"');
    expect(html).not.toContain('<Verão>');
  });

  it('falls back to the site card, with its known size, when there is no poster', () => {
    const html = renderSharePage({ ...card, image: undefined });
    expect(html).toContain('content="https://example.org/og-image.png"');
    expect(html).toContain('og:image:width');
  });

  it('never states a size for a poster, which can be any shape', () => {
    expect(renderSharePage(card)).not.toContain('og:image:width');
  });

  it('redirects people by script, which crawlers never follow', () => {
    const html = renderSharePage(card);
    expect(html).not.toContain('http-equiv="refresh"');
    expect(html).toContain('location.replace("https://example.org/events/arraial")');
  });

  it('keeps a hostile URL from closing the script element', () => {
    expect(scriptString('</script><script>alert(1)</script>')).not.toContain('</script>');
  });

  it('trims long descriptions itself rather than leaving it to each app', () => {
    const long = shortDescription('palavra '.repeat(100));
    expect(long.length).toBeLessThanOrEqual(SHARE_DESCRIPTION_LENGTH + 1);
    expect(long.endsWith('\u2026')).toBe(true);
    expect(escapeHtml(`'`)).toBe('&#39;');
  });
});

describe('crawler proxy rule', () => {
  it('derives the HTTP-actions origin from the functions URL', () => {
    expect(convexSiteOrigin({ VITE_CONVEX_URL: 'https://happy-animal-123.convex.cloud' }))
      .toBe('https://happy-animal-123.convex.site');
    expect(convexSiteOrigin({ VITE_CONVEX_URL: 'https://self-hosted.example.org' })).toBeNull();
    expect(convexSiteOrigin({ VITE_CONVEX_SITE_URL: 'https://api.example.org/' })).toBe('https://api.example.org');
  });

  it('follows the deployment the site uses, never a stale site URL from dev', () => {
    // .env.local from `npx convex dev` carries the dev deployment's site URL into production builds
    expect(convexSiteOrigin({
      VITE_CONVEX_URL: 'https://happy-animal-123.convex.cloud',
      VITE_CONVEX_SITE_URL: 'https://dev-deployment-456.convex.site',
    })).toBe('https://happy-animal-123.convex.site');
    expect(convexSiteOrigin({ VITE_CONVEX_URL: 'https://self-hosted.example.org', VITE_CONVEX_SITE_URL: 'https://api.example.org' }))
      .toBe('https://api.example.org');
  });

  it('routes preview crawlers only, never a search engine', () => {
    const rule = sharePreviewRule('https://x.convex.site');
    expect(rule).toContain('WhatsApp');
    expect(rule).toContain('facebookexternalhit');
    expect(rule).not.toMatch(/Googlebot|bingbot/i);
    expect(rule).toContain('url="https://x.convex.site/share/{R:1}/{R:2}"');
  });

  const pattern = new RegExp(sharePreviewRule('https://x.convex.site').match(/match url="([^"]+)"/)?.[1] ?? 'missing');
  /** What the preview route receives once the rule has filled {R:1} and {R:2}. */
  const forwarded = (path: string) => path.replace(pattern, '/share/$1/$2');

  it.each([
    ['events/arraial', '/events/arraial'], ['blog/noticia', '/blog/noticia'], ['clubes/petanca/', '/clubes/petanca'],
    ['events/sueca-natal/torneio', '/events/sueca-natal/torneio'], ['events/sueca-natal/torneio/', '/events/sueca-natal/torneio'],
    ['sorteios/cabaz-dos-reis', '/sorteios/cabaz-dos-reis'],
  ])('forwards %s to a preview of %s', (path, page) => {
    expect(pattern.test(path)).toBe(true);
    const target = shareTarget(forwarded(path));
    expect(target && sharedPath(target)).toBe(page);
  });

  it.each(['clubes', 'sorteios', 'events/arraial/outra', 'admin/x', 'assets/index.js'])('leaves %s to the site', (path) => {
    expect(pattern.test(path)).toBe(false);
  });

  it('is the same rule in the nginx guide', () => {
    const guide = readFileSync('docs/SHARING.md', 'utf8');
    expect(guide).toContain(`location ~ ^/${pattern.source.slice(1).replaceAll('\\/', '/')} {`);
    expect(guide).toContain(`rewrite ^/${pattern.source.slice(1).replaceAll('\\/', '/')} /share/$1/$2 break;`);
  });

  it('proxies with ARR and redirects without it', () => {
    expect(sharePreviewRule('https://x.convex.site')).toContain('<action type="Rewrite"');
    const redirect = sharePreviewRule('https://x.convex.site', 'redirect');
    expect(redirect).toContain('<action type="Redirect"');
    expect(redirect).toContain('redirectType="Found"');
  });
});

describe('what a preview address stands for', () => {
  it('knows a tournament only under an event, and nothing deeper', () => {
    expect(shareTarget('/share/events/a%20b/torneio')).toEqual({ kind: 'events', slug: 'a b', tournament: true });
    for (const path of ['/share/blog/x/torneio', '/share/events/x/y', '/share/events/x/torneio/z', '/share/users/x', '/share/events/', '/share/events/%E0']) {
      expect(shareTarget(path), path).toBeNull();
    }
  });

  it('describes a prize draw without naming anyone', () => {
    const raffle = { ticketPrice: 1.5, drawDate: '2027-01-03T17:00', status: 'open', prizes: [{ name: 'Cabaz', winner: 'Nome Secreto' }] };
    expect(raffleSummary(raffle)).toMatch(/^1,50\s€ cada número · sorteio: domingo, 3 de janeiro · 1\.º prémio: Cabaz$/);
    expect(raffleSummary({ ...raffle, status: 'drawn' })).toBe('Sorteio realizado: veja os números premiados.');
    expect(raffleSummary({ ticketPrice: 0, status: 'open', prizes: [] })).toBe('Participação grátis');
  });
});

describe('resolveImageUrl', () => {
  it('turns a site-relative image into an absolute one', () => {
    expect(resolveImageUrl('/images/a.jpg', 'https://example.org')).toBe('https://example.org/images/a.jpg');
  });

  it('leaves absolute URLs alone and handles protocol-relative ones', () => {
    expect(resolveImageUrl('https://cdn.example/a.jpg', 'https://example.org')).toBe('https://cdn.example/a.jpg');
    expect(resolveImageUrl('//cdn.example/a.jpg', 'https://example.org')).toBe('https://cdn.example/a.jpg');
    expect(resolveImageUrl(undefined, 'https://example.org')).toBeUndefined();
  });
});
