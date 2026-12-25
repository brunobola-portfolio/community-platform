import { describe, expect, it } from 'vitest';
import { WHITE, alphaBlend, contrastRatio } from '../utils/color';
import { MIN_TEXT, VEIL, promoColors, readableOn } from '../utils/promo/colors';
import { fitText, wrap } from '../utils/promo/fit';
import { crc32, zip } from '../utils/promo/zip';
import { headingWeight } from '../components/promo/assets';
import { HEADING_FONTS } from '../utils/brandFonts';

// Every glyph 0.6 em wide: the rules do not depend on a real typeface
const measure = (text: string, size: number) => text.length * size * 0.6;
const box = { maxWidth: 928, maxHeight: 420, size: 132, lineHeight: 1.06, measure };

describe('title fitting', () => {
    const titles = [
        'Fado',
        'Torneio de Sueca de Natal',
        'XXXII Encontro Intergeracional de Ranchos Folclóricos, Concertinas e Cantares ao Desafio da União das Freguesias de Vila Nova e São João da Ribeira',
        'Otorrinolaringologistas-e-anticonstitucionalissimamente-em-convívio',
    ];

    it('keeps every word and stays inside the box', () => {
        for (const text of titles) {
            const { lines, size, height } = fitText({ ...box, text });
            expect(lines.join(' ')).toBe(text);
            expect(height).toBeLessThanOrEqual(box.maxHeight);
            for (const line of lines) expect(measure(line, size)).toBeLessThanOrEqual(box.maxWidth);
        }
    });

    it('uses the full size when it can and shrinks only as needed', () => {
        expect(fitText({ ...box, text: 'Fado' }).size).toBe(132);
        expect(fitText({ ...box, text: titles[2] }).size).toBeLessThan(80);
        expect(fitText({ ...box, text: '  ' })).toEqual({ size: 132, lines: [], height: 0 });
    });

    it('does not leave "de" or "e" hanging at the end of a line', () => {
        for (const text of titles.slice(0, 3)) {
            for (const line of fitText({ ...box, text }).lines.slice(0, -1)) expect(line).not.toMatch(/ (de|da|do|das|e|ao)$/);
        }
    });

    it('evens out the lines instead of leaving one word alone', () => {
        const { lines } = fitText({ ...box, size: 60, text: 'Festa de encerramento das atividades desportivas anuais' });
        const widths = lines.map((l) => l.length);
        expect(Math.min(...widths)).toBeGreaterThan(Math.max(...widths) * 0.5);
    });

    it('reports a word that does not fit instead of breaking it', () => {
        expect(wrap('anticonstitucionalissimamente', 100, 40, measure)).toBeNull();
    });
});

describe('contrast with any brand colour', () => {
    const channel = [0, 64, 128, 192, 255];
    const brands = [
        '#1d4ed8', '#fde68a', '#000000', '#ffffff', '#808080', '#767676', '#ff0000', '#00ff00',
        ...channel.flatMap((r) => channel.flatMap((g) => channel.map((b) => `#${[r, g, b].map((c) => c.toString(16).padStart(2, '0')).join('')}`))),
    ];

    it('keeps all text at AA on every surface it is drawn over', () => {
        for (const brand of brands) {
            for (const style of ['brand', 'light'] as const) {
                const c = promoColors(style, brand);
                const surfaces = style === 'brand' ? [c.background, c.shape, c.shapeSoft] : [c.background];
                for (const s of surfaces) {
                    expect(contrastRatio(c.ink, s), `${style} ink ${brand}`).toBeGreaterThanOrEqual(4.5);
                    expect(contrastRatio(c.muted, s), `${style} muted ${brand}`).toBeGreaterThanOrEqual(4.5);
                    expect(contrastRatio(c.figure, s), `${style} figure ${brand}`).toBeGreaterThanOrEqual(3);
                }
                expect(contrastRatio(c.tagInk, c.tag), `${style} tag ${brand}`).toBeGreaterThanOrEqual(4.5);
            }
        }
    });

    it('reads over a completely white photograph', () => {
        for (const brand of brands) {
            const c = promoColors('photo', brand);
            const lightest = alphaBlend(WHITE, c.background, VEIL.top);
            expect(contrastRatio(c.ink, lightest), brand).toBeGreaterThanOrEqual(4.5);
            expect(contrastRatio(c.muted, lightest), brand).toBeGreaterThanOrEqual(4.5);
            expect(contrastRatio(c.tagInk, c.tag), brand).toBeGreaterThanOrEqual(4.5);
        }
    });

    it('keeps the brand colour itself as the background', () => {
        expect(promoColors('brand', '#fde68a').background).toEqual([253, 230, 138]);
        expect(readableOn([253, 230, 138])).toEqual([0, 0, 0]);
        expect(MIN_TEXT).toBeGreaterThan(4.5);
    });
});

describe('heading weight', () => {
    it('asks only for weights the family is loaded with', () => {
        const byName = Object.fromEntries(HEADING_FONTS.map((f) => [f.family, headingWeight(f)]));
        expect(byName['DM Serif Display']).toBe(400);
        expect(Object.entries(byName).filter(([name]) => name !== 'DM Serif Display').every(([, w]) => w === 700)).toBe(true);
    });
});

describe('zip', () => {
    it('writes a readable archive', () => {
        const data = new TextEncoder().encode('123456789');
        expect(crc32(data)).toBe(0xcbf43926);
        const out = zip([{ name: 'publicação.txt', data }, { name: 'b.txt', data: new Uint8Array() }], new Date(2026, 6, 18, 21, 0, 0));
        const view = new DataView(out.buffer);
        expect(view.getUint32(0, true)).toBe(0x04034b50);
        const end = out.length - 22;
        expect(view.getUint32(end, true)).toBe(0x06054b50);
        expect(view.getUint16(end + 10, true)).toBe(2);
        expect(view.getUint32(view.getUint32(end + 16, true), true)).toBe(0x02014b50);
        expect(view.getUint32(end + 16, true) + view.getUint32(end + 12, true)).toBe(end);
    });
});
