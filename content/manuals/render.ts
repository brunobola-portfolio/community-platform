import { manualCss } from './styles';
import type { HelpStep, HelpTutorial } from '../help/types';
import type { Manual, ManualBlock, ManualBrand } from './types';

/**
 * Turns a manual into one self-contained HTML document: cover, contents,
 * chapters and the pocket card. Pure: the generator script gathers the brand,
 * the guides and the screenshots and hands them in. Every piece of text is
 * escaped; only **bold** becomes markup.
 */

export interface RenderContext {
    brand: ManualBrand;
    tutorials: HelpTutorial[];
    /** Screenshot name → data URI. Missing names are skipped, not broken images. */
    shots: Record<string, string>;
    /** "28 de novembro de 2026", already formatted by the caller. */
    date: string;
}

const escape = (value: string) =>
    value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** Escapes, fills {siteName} and turns **bold** into <b>. */
export function inline(text: string, brand: ManualBrand): string {
    return escape(text.replace(/\{siteName\}/g, brand.name)).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>');
}

function stepHtml(step: HelpStep, brand: ManualBrand): string {
    const notes = [
        step.why && `<div class="note why"><b class="k">Porquê</b>${inline(step.why, brand)}</div>`,
        step.tip && `<div class="note tip"><b class="k">Dica</b>${inline(step.tip, brand)}</div>`,
        step.warning && `<div class="note warning"><b class="k">Atenção</b>${inline(step.warning, brand)}</div>`,
    ].filter(Boolean).join('');
    return `<li>${inline(step.text, brand)}${notes}</li>`;
}

function guideHtml(id: string, heading: string | undefined, ctx: RenderContext): string {
    const guide = ctx.tutorials.find((t) => t.id === id);
    if (!guide) throw new Error(`Manual: o guia "${id}" não existe em content/help.`);
    const b = ctx.brand;
    return `<section class="guide"><h3>${inline(heading ?? guide.title, b)}</h3><p class="summary">${inline(guide.summary, b)} · ${guide.minutes} min</p>`
        + `<div class="recap"><span>Em resumo</span><div>${inline(guide.recap, b)}</div></div>`
        + `<ol class="steps">${guide.steps.map((s) => stepHtml(s, b)).join('')}</ol></section>`;
}

function blockHtml(block: ManualBlock, ctx: RenderContext): string {
    const b = ctx.brand;
    switch (block.kind) {
        case 'text':
            return `<p>${inline(block.text, b)}</p>`;
        case 'guide':
            return guideHtml(block.id, block.heading, ctx);
        case 'callout':
            return `<aside class="callout ${block.tone}">${block.title ? `<h4>${inline(block.title, b)}</h4>` : ''}<div>${inline(block.text, b)}</div></aside>`;
        case 'checklist':
            return `<section class="checklist"><h4>${inline(block.title, b)}</h4><ul>${block.items.map((i) => `<li>${inline(i, b)}</li>`).join('')}</ul></section>`;
        case 'table': {
            const head = block.head.map((h) => `<th>${inline(h, b)}</th>`).join('');
            const rows = block.rows.map((r) => `<tr>${r.map((c) => `<td>${inline(c, b)}</td>`).join('')}</tr>`).join('');
            return `<table>${block.title ? `<caption>${inline(block.title, b)}</caption>` : ''}<thead><tr>${head}</tr></thead><tbody>${rows}</tbody></table>`;
        }
        case 'image': {
            const src = ctx.shots[block.shot];
            if (!src) return '';
            return `<figure class="${block.device ?? 'desktop'}"><img src="${escape(src)}" alt="${inline(block.caption, b)}"><figcaption>${inline(block.caption, b)}</figcaption></figure>`;
        }
        case 'gallery': {
            const figures = block.items.filter((i) => ctx.shots[i.shot])
                .map((i) => `<figure class="${block.device ?? 'desktop'}"><img src="${escape(ctx.shots[i.shot])}" alt="${inline(i.caption, b)}"><figcaption>${inline(i.caption, b)}</figcaption></figure>`);
            return figures.length ? `<div class="gallery n${Math.min(figures.length, 4)}">${figures.join('')}</div>` : '';
        }
        case 'flow':
            return `<div class="flow">${block.steps.map((s) => `<div><b>${inline(s.title, b)}</b><span>${inline(s.text, b)}</span></div>`).join('')}</div>`;
    }
}

function coverHtml(manual: Manual, ctx: RenderContext): string {
    const b = ctx.brand;
    const logo = b.logo ? `<img class="logo" src="${escape(b.logo)}" alt="">` : '';
    return `<section class="sheet cover"><div class="band">${logo}<div class="org">${escape(b.fullName ?? b.name)}</div>`
        + `<h1>${escape(manual.title)}</h1><div class="sub">${escape(manual.subtitle)}</div><div class="rule"></div></div>`
        + `<div class="meta"><span>${escape(manual.audience)}</span><span>Versão ${escape(manual.version)} · ${escape(ctx.date)}</span></div></section>`;
}

function tocHtml(manual: Manual, ctx: RenderContext): string {
    const items = manual.chapters.map((c, i) => `<li><span class="n">${String(i + 1).padStart(2, '0')}</span><span class="t">${inline(c.title, ctx.brand)}<span class="l">${inline(c.lead, ctx.brand)}</span></span></li>`).join('');
    const card = manual.quickCard ? `<li><span class="n">★</span><span class="t">${inline(manual.quickCard.title, ctx.brand)}<span class="l">Uma página para recortar e ter à mão.</span></span></li>` : '';
    return `<section class="sheet toc chapter"><div class="eyebrow">Neste manual</div><h2>Índice</h2><ol>${items}${card}</ol></section>`;
}

function cardHtml(manual: Manual, ctx: RenderContext): string {
    if (!manual.quickCard) return '';
    const b = ctx.brand;
    const items = manual.quickCard.items.map((i) => `<dt>${inline(i.label, b)}</dt><dd>${inline(i.text, b)}</dd>`).join('');
    const contact = [b.website, b.contact?.email, b.contact?.phone].filter(Boolean).map((v) => escape(v as string)).join(' · ');
    return `<section class="sheet chapter"><div class="card"><div class="eyebrow">${escape(b.name)}</div><h2>${inline(manual.quickCard.title, b)}</h2><dl>${items}</dl></div>`
        + `<p class="colophon">${escape(manual.title)} · versão ${escape(manual.version)} · ${escape(ctx.date)}${contact ? `<br>${contact}` : ''}</p></section>`;
}

/** Every screenshot a manual asks for, in order and once each: the generator loads these. */
export function manualShotNames(manual: Manual): string[] {
    const names = manual.chapters.flatMap((c) => c.blocks.flatMap((block) => {
        if (block.kind === 'image') return [block.shot];
        if (block.kind === 'gallery') return block.items.map((i) => i.shot);
        return [];
    }));
    return [...new Set(names)];
}

export function renderManual(manual: Manual, ctx: RenderContext): string {
    const b = ctx.brand;
    const fonts = b.fonts?.googleFontsUrl && /^https:\/\/fonts\.googleapis\.com\//.test(b.fonts.googleFontsUrl)
        ? `<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin><link rel="stylesheet" href="${escape(b.fonts.googleFontsUrl)}">` : '';
    const chapters = manual.chapters.map((c, i) => `<section class="sheet chapter" id="${escape(c.id)}"><header class="chapter-head"><span class="num">${String(i + 1).padStart(2, '0')}</span><div><div class="eyebrow">${manual.handout ? 'Ficha' : 'Capítulo'} ${i + 1}</div><h2>${inline(c.title, b)}</h2><p class="lead">${inline(c.lead, b)}</p></div></header>${c.blocks.map((block) => blockHtml(block, ctx)).join('')}</section>`).join('');
    return `<!doctype html><html lang="pt-PT"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${escape(`${manual.title} — ${b.name}`)}</title>${fonts}<style>${manualCss(b, `${b.name} · ${manual.title}`)}</style></head>`
        + `<body${manual.handout ? ' class="handout"' : ''}>${coverHtml(manual, ctx)}${tocHtml(manual, ctx)}${chapters}${cardHtml(manual, ctx)}</body></html>`;
}
