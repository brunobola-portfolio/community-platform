import { describe, expect, it } from 'vitest';
import { MANUALS, manualShotNames, renderManual } from '../content/manuals';
import { inline } from '../content/manuals/render';
import { manualCss } from '../content/manuals/styles';
import { DURATION_TABLE, WAYS_TABLE, formatDuration } from '../content/manuals/petancaFormats';
import { variantsOf } from '../convex/lib/tournament/rules';
import { HELP_TUTORIALS } from '../content/help';
import type { Manual, ManualBrand } from '../content/manuals';

const brand: ManualBrand = { name: 'ACR Vila Nova', colors: { primary: '#4f46e5' } };
const ctx = { brand, tutorials: HELP_TUTORIALS, shots: {}, date: '1 de janeiro de 2027' };

describe('manuals', () => {
    it('only point at guides that exist', () => {
        const missing = MANUALS.flatMap(m => m.chapters.flatMap(c => c.blocks
            .filter((b): b is { kind: 'guide'; id: string } => b.kind === 'guide')
            .filter(b => !HELP_TUTORIALS.some(t => t.id === b.id))
            .map(b => `${m.id}/${c.id}: ${b.id}`)));
        expect(missing).toEqual([]);
    });

    it('have unique ids and render every chapter', () => {
        expect(new Set(MANUALS.map(m => m.id)).size).toBe(MANUALS.length);
        for (const manual of MANUALS) {
            const html = renderManual(manual, ctx);
            expect(html.match(/class="sheet chapter" id=/g)).toHaveLength(manual.chapters.length);
            expect(html).toContain(manual.title);
        }
    });

    it('never names a real association', () => {
        expect(JSON.stringify(MANUALS).toLowerCase()).not.toContain('arcva');
    });
});

describe('petanca formats', () => {
    it('lists the five ways of playing in both tables', () => {
        for (const table of [WAYS_TABLE, DURATION_TABLE]) {
            if (table.kind !== 'table') throw new Error('not a table');
            expect(table.rows).toHaveLength(5);
            expect(table.rows.every(r => r.length === table.head.length)).toBe(true);
        }
    });

    it('takes the durations from the estimate of the draw', () => {
        const times = variantsOf('petanca').map(p => formatDuration(p, 16, 8));
        expect(times).toEqual(['5 h 45', '4 h 30', '5 h 45', '3 h 45', '3 h 45']);
    });
});

describe('manual rendering', () => {
    it('escapes text, fills the name and keeps only bold', () => {
        expect(inline('<script>x</script> **{siteName}**', brand)).toBe('&lt;script&gt;x&lt;/script&gt; <b>ACR Vila Nova</b>');
    });

    it('leaves out screenshots the instance does not have, and embeds the ones it has', () => {
        const manual: Manual = { id: 't', title: 'T', subtitle: 's', audience: 'a', version: '1', chapters: [{ id: 'c', title: 'C', lead: 'l', blocks: [{ kind: 'image', shot: 'nope', caption: 'Figura ausente' }, { kind: 'image', shot: 'yes', caption: 'Sim' }] }] };
        const html = renderManual(manual, { ...ctx, shots: { yes: 'data:image/png;base64,AA' } });
        expect(html).not.toContain('Figura ausente');
        expect(html).toContain('data:image/png;base64,AA');
    });

    it('lays a gallery out with the screenshots it has, and drops it when it has none', () => {
        const gallery = (shots: Record<string, string>) => renderManual({ id: 't', title: 'T', subtitle: 's', audience: 'a', version: '1', chapters: [{ id: 'c', title: 'C', lead: 'l', blocks: [{ kind: 'gallery', device: 'phone', items: [{ shot: 'a', caption: 'A' }, { shot: 'b', caption: 'B' }, { shot: 'c', caption: 'C' }] }] }] }, { ...ctx, shots });
        expect(gallery({ a: 'data:image/png;base64,AA', b: 'data:image/png;base64,BB' })).toContain('class="gallery n2"');
        expect(gallery({})).not.toContain('class="gallery');
    });

    it('asks the generator for the screenshots of images and galleries, once each', () => {
        const manual: Manual = { id: 't', title: 'T', subtitle: 's', audience: 'a', version: '1', chapters: [{ id: 'c', title: 'C', lead: 'l', blocks: [{ kind: 'image', shot: 'a', caption: 'A' }, { kind: 'gallery', items: [{ shot: 'b', caption: 'B' }, { shot: 'a', caption: 'A' }] }] }] };
        expect(manualShotNames(manual)).toEqual(['a', 'b']);
    });

    it('refuses a guide id that does not exist', () => {
        const manual: Manual = { id: 't', title: 'T', subtitle: 's', audience: 'a', version: '1', chapters: [{ id: 'c', title: 'C', lead: 'l', blocks: [{ kind: 'guide', id: 'nao-existe' }] }] };
        expect(() => renderManual(manual, ctx)).toThrow(/nao-existe/);
    });

    it('keeps brand values that are not colours or font names out of the stylesheet', () => {
        const css = manualCss({ name: 'X', colors: { primary: 'red;}</style><script>' }, fonts: { heading: 'x;}body{display:none' } }, 'X');
        expect(css).not.toContain('<script>');
        expect(css).not.toContain('display:none');
        expect(css).toContain('--brand:#1d4ed8');
    });
});
