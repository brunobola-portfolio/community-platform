#!/usr/bin/env node
// Printable manual generator. Renders a manual from content/manuals with an
// instance's brand into one self-contained HTML file (fonts aside), ready to
// read on screen or print / "Guardar como PDF" in A4.
//
//   npm run manual                       lists the manuals
//   npm run manual -- torneios           fictitious demo brand, no screenshots
//   npm run manual -- torneios --brand ../instance/brand/manual.json --shots <dir> --out <file.html>
//
// Without --brand it uses .brand/manual.json when present (an instance's
// gitignored overlay), otherwise the fictitious association of the seed.
// Screenshots are looked up as <dir>/<name>.{webp,png,jpg} and embedded.

import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { createServer } from 'vite';

const MIME = { '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp' };
const SHOT_EXTENSIONS = ['.webp', '.png', '.jpg'];
const DEMO_BRAND = {
  name: 'ACR Vila Nova',
  fullName: 'Associação Cultural e Recreativa de Vila Nova',
  colors: { primary: '#4f46e5', primaryDeep: '#312e81', accent: '#f59e0b' },
  fonts: { heading: '"Playfair Display", Georgia, serif', body: 'Geist, "Segoe UI", system-ui, sans-serif', googleFontsUrl: 'https://fonts.googleapis.com/css2?family=Geist:wght@400;600;700&family=Playfair+Display:wght@700;800&display=swap' },
};

function fail(message) {
  console.error(`\n  ERRO: ${message}\n`);
  process.exit(1);
}

function args() {
  const [id, ...rest] = process.argv.slice(2);
  const opts = { id: id && !id.startsWith('--') ? id : undefined };
  const all = id && id.startsWith('--') ? [id, ...rest] : rest;
  for (let i = 0; i < all.length; i += 2) opts[all[i].replace(/^--/, '')] = all[i + 1];
  return opts;
}

function dataUri(file) {
  const type = MIME[path.extname(file).toLowerCase()];
  if (!type) fail(`Tipo de imagem não suportado: ${file}`);
  return `data:${type};base64,${readFileSync(file).toString('base64')}`;
}

function loadBrand(file) {
  const source = file ?? (existsSync('.brand/manual.json') ? '.brand/manual.json' : undefined);
  if (!source) return { brand: DEMO_BRAND, from: 'associação fictícia (seed)' };
  if (!existsSync(source)) fail(`Não encontrei a marca em ${source}.`);
  const brand = JSON.parse(readFileSync(source, 'utf8'));
  if (!brand.name || !brand.colors?.primary) fail(`${source} precisa de "name" e "colors.primary".`);
  if (brand.logo) brand.logo = dataUri(path.resolve(path.dirname(source), brand.logo));
  return { brand, from: source };
}

function loadShots(manual, dir) {
  if (!dir) return {};
  const names = manual.chapters.flatMap((c) => c.blocks.filter((b) => b.kind === 'image').map((b) => b.shot));
  const shots = {};
  for (const name of names) {
    const file = SHOT_EXTENSIONS.map((ext) => path.join(dir, name + ext)).find(existsSync);
    if (file) shots[name] = dataUri(file);
    else console.warn(`  aviso: sem captura "${name}" em ${dir} (a figura fica de fora)`);
  }
  return shots;
}

const opts = args();
// Vite loads the TypeScript content as-is, so the manuals and the help center stay one source
const vite = await createServer({ configFile: false, logLevel: 'error', server: { middlewareMode: true, hmr: false }, appType: 'custom', optimizeDeps: { noDiscovery: true, include: [] } });
try {
  const { MANUALS, getManual, renderManual } = await vite.ssrLoadModule('/content/manuals/index.ts');
  const { HELP_TUTORIALS } = await vite.ssrLoadModule('/content/help/index.ts');
  if (!opts.id) {
    console.log('\n  Manuais disponíveis:');
    for (const m of MANUALS) console.log(`    ${m.id.padEnd(14)} ${m.title} (v${m.version})`);
    console.log('\n  Uso: npm run manual -- <id> [--brand marca.json] [--shots pasta] [--out ficheiro.html]\n');
  } else {
    const manual = getManual(opts.id);
    if (!manual) fail(`Não há nenhum manual "${opts.id}". Corra npm run manual para ver a lista.`);
    const { brand, from } = loadBrand(opts.brand);
    const date = new Date().toLocaleDateString('pt-PT', { day: 'numeric', month: 'long', year: 'numeric' });
    const html = renderManual(manual, { brand, tutorials: HELP_TUTORIALS, shots: loadShots(manual, opts.shots), date });
    const out = opts.out ?? path.join('.artifacts', 'docs', `manual-${manual.id}.html`);
    mkdirSync(path.dirname(out), { recursive: true });
    writeFileSync(out, html);
    console.log(`\n  ${manual.title} v${manual.version} · marca: ${from}\n  ${path.resolve(out)} (${Math.round(html.length / 1024)} KB)\n  Para PDF: abrir no Chrome/Edge › Imprimir › Guardar como PDF (A4, margens predefinidas, gráficos de fundo ligados).\n`);
  }
} finally {
  await vite.close();
}
