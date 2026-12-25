import type { ManualBrand } from './types';

const HEX = /^#[0-9a-f]{6}$/i;
const FONT = /^[\w\s"',-]+$/;

/** A brand value or the fallback, never raw text that could break out of the stylesheet. */
const color = (value: string | undefined, fallback: string) => (value && HEX.test(value) ? value : fallback);
const font = (value: string | undefined, fallback: string) => (value && FONT.test(value) ? value : fallback);

/**
 * The manual's stylesheet: A4 pages with running footer and page numbers when
 * printed, sheets on a grey desk when read on screen. Every colour comes from
 * the brand; tints are mixed from it so a new brand needs only its main colour.
 */
export function manualCss(brand: ManualBrand, footer: string): string {
    const c = brand.colors;
    const primary = color(c.primary, '#1d4ed8');
    return `
:root{--brand:${primary};--brand-deep:${color(c.primaryDeep, primary)};--accent:${color(c.accent, '#f59e0b')};--ink:${color(c.ink, '#1a1414')};--paper:${color(c.paper, '#fbf8f6')};--muted:${color(c.muted, '#6b5f5c')};--line:${color(c.line, '#e8dedb')};
--tint:color-mix(in srgb,var(--brand) 9%,white);--tint2:color-mix(in srgb,var(--brand) 16%,white);
--heading:${font(brand.fonts?.heading, 'Georgia, serif')};--body:${font(brand.fonts?.body, 'system-ui, "Segoe UI", sans-serif')};--mono:${font(brand.fonts?.mono, 'ui-monospace, Consolas, monospace')}}
@page{size:A4;margin:16mm 15mm 18mm;@bottom-left{content:"${footer.replace(/"/g, '')}";font:9pt var(--body);color:#8a7f7c}@bottom-right{content:counter(page);font:600 9pt var(--body);color:var(--brand)}}
@page cover{margin:0;@bottom-left{content:none}@bottom-right{content:none}}
*{box-sizing:border-box}html{-webkit-print-color-adjust:exact;print-color-adjust:exact}
body{margin:0;font:10.5pt/1.55 var(--body);color:var(--ink);background:#d9d2cf}
.sheet{background:white;width:210mm;min-height:297mm;margin:12mm auto;padding:16mm 15mm;box-shadow:0 10px 40px rgba(0,0,0,.18)}
h1,h2,h3{font-family:var(--heading);line-height:1.15;margin:0}
b{font-weight:650}
.cover{page:cover;position:relative;padding:0;overflow:hidden;background:var(--brand-deep);color:white;display:flex;flex-direction:column}
.cover .band{flex:1;padding:22mm 18mm;background:radial-gradient(120% 80% at 85% 10%,color-mix(in srgb,var(--brand) 85%,white 15%) 0%,var(--brand) 45%,var(--brand-deep) 100%)}
.cover .logo{height:26mm;width:auto;filter:brightness(0) invert(1)}
.cover .org{margin-top:10mm;font:600 10pt var(--body);letter-spacing:.22em;text-transform:uppercase;opacity:.85}
.cover h1{margin-top:38mm;font-size:46pt;font-weight:800;letter-spacing:-.01em}
.cover .sub{margin-top:5mm;font-size:16pt;opacity:.92;font-family:var(--heading);font-style:italic}
.cover .rule{width:28mm;height:2mm;background:var(--accent);margin-top:10mm;border-radius:2mm}
.cover .meta{padding:9mm 18mm;background:rgba(0,0,0,.28);display:flex;justify-content:space-between;font-size:9.5pt;letter-spacing:.04em}
.toc h2,.chapter-head h2{font-size:26pt;color:var(--ink)}
.eyebrow{font:700 8.5pt var(--body);letter-spacing:.2em;text-transform:uppercase;color:var(--brand)}
.toc ol{list-style:none;padding:0;margin:10mm 0 0;counter-reset:t}
.toc li{display:flex;gap:6mm;align-items:baseline;padding:4mm 0;break-inside:avoid;border-bottom:1px solid var(--line)}
.toc .n{font:800 18pt var(--heading);color:var(--brand);min-width:12mm}
.toc .t{font-weight:650;font-size:12pt}.toc .l{display:block;color:var(--muted);font-size:9.5pt;font-weight:400}
.chapter{break-before:page}
.chapter-head{display:flex;gap:7mm;align-items:flex-start;padding-bottom:6mm;margin-bottom:7mm;border-bottom:2px solid var(--brand)}
.chapter-head .num{font:800 48pt/0.9 var(--heading);color:var(--tint2);-webkit-text-stroke:1.2px var(--brand)}
.chapter-head .lead{margin-top:3mm;color:var(--muted);font-size:11.5pt}
p{margin:0 0 4mm}
.guide{border:1px solid var(--line);border-radius:4mm;padding:6mm 6mm 3mm;margin:0 0 6mm;break-inside:auto;background:white}
.guide h3{font-size:15pt;color:var(--ink)}
.guide .summary{color:var(--muted);margin:1.5mm 0 3mm}
.recap{display:flex;gap:3mm;background:var(--tint);border-radius:3mm;padding:3mm 4mm;margin-bottom:4mm;font-size:10pt}
.recap span{font:700 8pt var(--body);letter-spacing:.14em;text-transform:uppercase;color:var(--brand);white-space:nowrap;padding-top:.6mm}
ol.steps{list-style:none;margin:0;padding:0;counter-reset:s}
ol.steps>li{counter-increment:s;position:relative;padding:.6mm 0 2.9mm 11mm;break-inside:avoid}
ol.steps>li::before{content:counter(s);position:absolute;left:0;top:.3mm;width:7mm;height:7mm;border-radius:50%;background:var(--brand);color:white;font:700 9.5pt/7mm var(--body);text-align:center}
.note{margin-top:1.8mm;padding:2mm 3mm;border-radius:2mm;font-size:9.5pt;border-left:3px solid}
.note.tip{background:#f0f9f4;border-color:#2f9e63}.note.why{background:var(--tint);border-color:var(--brand)}.note.warning{background:#fff6e5;border-color:#d98a00}
.note b.k{font-size:8pt;letter-spacing:.12em;text-transform:uppercase;margin-right:1.5mm}
.callout{border-radius:3.5mm;padding:4.5mm 5mm;margin:0 0 6mm;break-inside:avoid}
.callout.info{background:var(--tint)}.callout.tip{background:#eef8f2}.callout.warning{background:#fff5e0}
.callout h4{margin:0 0 1.5mm;font:700 10.5pt var(--body);color:var(--ink)}
figure{margin:0 0 7mm;break-inside:avoid;text-align:center}
figure img{display:block;margin:0 auto;max-width:100%;border-radius:2.5mm;border:1px solid var(--line);box-shadow:0 4px 18px rgba(0,0,0,.12)}
figure.phone img{max-height:150mm;width:auto;border:6px solid #1b1716;border-radius:9mm}
figure.screen img{border:8px solid #1b1716;border-bottom-width:14px;border-radius:3mm}
.gallery{display:grid;gap:5mm;margin:0 0 7mm;align-items:start;break-inside:avoid}.gallery.n2{grid-template-columns:1fr 1fr}.gallery.n3{grid-template-columns:repeat(3,1fr)}.gallery.n4{grid-template-columns:repeat(4,1fr)}
.gallery figure{margin:0}.gallery figure.phone img{max-height:112mm;border-width:4px;border-radius:6mm}.gallery figure.screen img{border-width:5px;border-bottom-width:9px}.gallery figcaption{font-size:8.5pt}
figure:not(.phone):not(.screen)>img{max-height:97mm;width:auto}
@media print{figure img{box-shadow:none}}
figcaption{margin-top:2.5mm;font-size:9pt;color:var(--muted)}
table{width:100%;border-collapse:collapse;margin:0 0 7mm;font-size:9.5pt;break-inside:auto}
table:not(:has(tbody tr:nth-child(12))),tr{break-inside:avoid}
caption{text-align:left;font:700 10.5pt var(--body);padding-bottom:2mm}
th{background:var(--brand);color:white;text-align:left;padding:2.4mm 3mm;font-size:8.5pt;letter-spacing:.06em;text-transform:uppercase}
td{padding:2.4mm 3mm;border-bottom:1px solid var(--line);vertical-align:top}tr:nth-child(even) td{background:#faf7f6}
.checklist{border:1px solid var(--line);border-radius:3.5mm;padding:4mm 6mm;margin:0 0 4mm;break-inside:avoid}
.checklist h4{margin:0 0 2.5mm;font:700 11pt var(--heading);color:var(--brand)}
.checklist ul{list-style:none;margin:0;padding:0}.checklist li{padding:1mm 0 1mm 8mm;position:relative;border-bottom:1px dashed var(--line)}
.checklist li::before{content:"";position:absolute;left:0;top:1.6mm;width:4.2mm;height:4.2mm;border:1.5px solid var(--brand);border-radius:1mm}
.flow{display:grid;grid-template-columns:repeat(3,1fr);gap:4mm;margin:0 0 7mm;counter-reset:f}
.flow div{counter-increment:f;border-radius:3.5mm;padding:4mm;background:var(--tint);position:relative;min-height:27mm}
.flow div::before{content:counter(f);font:800 20pt var(--heading);color:var(--brand);display:block;line-height:1}
.flow b{display:block;margin-top:1mm;font-size:11pt}.flow span{font-size:9pt;color:var(--muted)}
.card{break-before:page;border:2px dashed var(--brand);border-radius:5mm;padding:8mm}
.card h2{font-size:20pt;color:var(--brand);margin-bottom:5mm}
.card dl{display:grid;grid-template-columns:34mm 1fr;gap:3mm 5mm;margin:0;font-size:11pt}.card dt{font-weight:700}.card dd{margin:0}
.handout .chapter:has(.checklist){font-size:12pt}.handout .chapter:has(.checklist) table{font-size:11pt}.handout .chapter:has(.checklist) th{font-size:9pt}
.handout .checklist li{padding:1.4mm 0 1.4mm 10mm}.handout .checklist li::before{top:1.9mm;width:5.4mm;height:5.4mm}.handout .checklist h4,.handout caption{font-size:13pt}.handout .flow div{min-height:0;padding:3mm 4mm}.handout th:first-child{white-space:nowrap}.handout .chapter:not(:has(.checklist)) :is(table,.flow){margin-bottom:5mm}.handout .chapter:not(:has(.checklist)) td{padding:1.9mm 3mm}.handout .flow{gap:3mm}
.handout .chapter:not(:has(.checklist)) table{table-layout:fixed}.handout .chapter:not(:has(.checklist)) th:first-child{width:24%}.handout .chapter:not(:has(.checklist)) th:last-child{width:32%}
.colophon{margin-top:8mm;font-size:8.5pt;color:var(--muted);text-align:center}
@media print{body{background:white}.sheet{margin:0;box-shadow:none;width:auto;min-height:0;padding:0}.cover{height:297mm}}
`;
}
