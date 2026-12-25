#!/usr/bin/env node
// Compares models on the assistant's real work: same prompt, tools, client and
// tool loop as the site, over a fictitious association. Measures the time to the
// first word, the total time, the cost, and whether the answer has the facts.
//
//   OPENROUTER_API_KEY=... node scripts/ai-bench.mjs
//   OPENROUTER_API_KEY=... node scripts/ai-bench.mjs --models openai/gpt-6-luna,qwen/qwen4-35b-a3b@none --repeat 3
//   GEMINI_API_KEY=...     node scripts/ai-bench.mjs --models gemini:gemini-3.5-flash-lite@minimal
//   node scripts/ai-bench.mjs --base-url http://localhost:11434/v1 --models llama3.1
//   node scripts/ai-bench.mjs --dry          prints the prompt and calls nobody
//
// --models    comma-separated; "@none|minimal|low|medium" sets the thinking effort.
//             Default: the three options of the backoffice (convex/lib/aiDefaults.ts).
// --repeat    rounds per question (default 1); --only id,id picks questions
// --verbose   prints every answer
//
// Keys are read from the environment and never written or printed. In PowerShell:
//   $env:OPENROUTER_API_KEY = Read-Host -MaskInput; node scripts/ai-bench.mjs
// Models are asked one at a time and nothing falls back, so a slow or broken
// model shows as such. A full default run is about 36 questions: a few cents.

import { parseArgs } from 'node:util';
import { createServer } from 'vite';
import { createSite, FORBIDDEN_TOPICS, QUESTIONS } from './ai-bench-data.mjs';

const OPENROUTER = 'https://openrouter.ai/api/v1';
const GEMINI = 'https://generativelanguage.googleapis.com/v1beta/openai';

const { values: options } = parseArgs({
  options: {
    models: { type: 'string' }, only: { type: 'string' }, 'base-url': { type: 'string' },
    repeat: { type: 'string', default: '1' }, dry: { type: 'boolean' }, verbose: { type: 'boolean' },
  },
});

function fail(message) {
  console.error(`\n  ERRO: ${message}\n`);
  process.exit(1);
}

async function loadProduct() {
  const vite = await createServer({ configFile: false, appType: 'custom', logLevel: 'error', server: { middlewareMode: true, hmr: false, ws: false }, optimizeDeps: { noDiscovery: true } });
  const load = (name) => vite.ssrLoadModule(`/convex/lib/${name}.ts`);
  try {
    const [defaults, cost, shape, search, tournament, help, prompt, tools, loop, request] = await Promise.all(
      ['aiDefaults', 'aiCost', 'aiChat/shape', 'aiChat/search', 'aiChat/tournament', 'aiChat/help', 'aiChat/prompt', 'aiChat/tools', 'aiChat/loop', 'aiChat/request'].map(load),
    );
    return { defaults, cost, shape, search, tournament, help, prompt, tools, loop, request };
  } finally {
    await vite.close();
  }
}

/** "gemini:model@effort" → the candidate the site would build. */
function toCandidate(spec, defaults) {
  const [, prefix, model, effort] = /^(gemini:)?(.+?)(?:@(none|minimal|low|medium))?$/.exec(spec.trim());
  if (options['base-url']) return { kind: 'custom', baseUrl: options['base-url'].replace(/\/$/, ''), apiKey: process.env.CUSTOM_AI_API_KEY, model, effort };
  if (prefix) return { kind: 'gemini', baseUrl: GEMINI, apiKey: process.env.GEMINI_API_KEY, model, effort: effort ?? defaults.geminiEffort(model) };
  return { kind: 'openrouter', baseUrl: OPENROUTER, apiKey: process.env.OPENROUTER_API_KEY, model, effort: effort ?? defaults.openRouterEffort(model) };
}

function costOf({ kind, model }, usage, cost) {
  if (kind === 'openrouter') return cost.openRouterCost(model, usage);
  if (kind !== 'gemini' || !usage) return undefined;
  const output = Math.max(usage.completion_tokens ?? 0, (usage.total_tokens ?? 0) - (usage.prompt_tokens ?? 0));
  return cost.geminiCost(model, { promptTokenCount: usage.prompt_tokens, candidatesTokenCount: output });
}

function conversation(product, site, question, now) {
  const { prompt, tools } = product;
  return {
    messages: [
      { role: 'system', content: prompt.buildSystemPrompt(site.essentials, { guardrails: true, signedIn: false, now, forbiddenTopics: FORBIDDEN_TOPICS }) },
      prompt.questionMessage(question.ask, question.history, true),
    ],
    tools: tools.toolsFor({ clubs: true, raffles: true, news: true, signedIn: false }),
  };
}

async function askOne(product, site, candidate, question) {
  const started = Date.now();
  let firstMs;
  let usd;
  try {
    const result = await product.loop.runConversation({
      ...conversation(product, site, question, started),
      candidates: [candidate],
      complete: product.request.streamCompletion,
      execute: async (call) => product.tools.toolResult(site.run(call.name, product.tools.parseArguments(call.arguments))),
      emit: (event) => {
        // A false start is wiped from the screen, so it does not count as an answer
        if (event.type === 'reset') firstMs = undefined;
        if (event.type === 'text') firstMs ??= Date.now() - started;
      },
      onUsage: (c, completion) => {
        const cost = costOf(c, completion.usage, product.cost);
        if (cost !== undefined) usd = (usd ?? 0) + cost;
      },
    });
    if (result.timedOut) throw new Error('timeout');
    const missing = question.expect.filter((p) => !p.test(result.text)).map(String);
    const unwanted = (question.reject ?? []).filter((p) => p.test(result.text)).map((p) => `não devia ter ${p}`);
    return { firstMs, totalMs: Date.now() - started, usd, tools: result.toolsUsed, text: result.text, problems: [...missing.map((m) => `falta ${m}`), ...unwanted, ...(result.truncated ? ['cortada'] : [])] };
  } catch (error) {
    return { totalMs: Date.now() - started, usd, tools: [], text: '', problems: [`ERRO ${String(error.message).slice(0, 160)}`], failed: true };
  }
}

/** Nearest-rank percentile; undefined without values. */
function percentile(values, p) {
  const sorted = values.filter((v) => v !== undefined).sort((a, b) => a - b);
  return sorted.length ? sorted[Math.min(sorted.length - 1, Math.ceil((p / 100) * sorted.length) - 1)] : undefined;
}

const seconds = (ms) => (ms === undefined ? '—' : `${(ms / 1000).toFixed(1)} s`);

function summary(name, answers) {
  const priced = answers.filter((a) => a.usd !== undefined);
  const answered = answers.filter((a) => !a.failed);
  return {
    modelo: name,
    'certas': `${answers.filter((a) => !a.problems.length).length}/${answers.length}`,
    '1.ª palavra (mediana)': seconds(percentile(answered.map((a) => a.firstMs), 50)),
    '1.ª palavra (p90)': seconds(percentile(answered.map((a) => a.firstMs), 90)),
    'total (mediana)': seconds(percentile(answered.map((a) => a.totalMs), 50)),
    'total (p90)': seconds(percentile(answered.map((a) => a.totalMs), 90)),
    'USD por mil': priced.length ? ((priced.reduce((sum, a) => sum + a.usd, 0) / priced.length) * 1000).toFixed(2) : '—',
    erros: answers.length - answered.length,
  };
}

async function benchModel(product, site, spec, questions, repeat) {
  const candidate = toCandidate(spec, product.defaults);
  const name = `${candidate.model}${candidate.effort ? `@${candidate.effort}` : ''}`;
  console.log(`\n${name}`);
  const answers = [];
  for (let round = 0; round < repeat; round++) {
    for (const question of questions) {
      const answer = await askOne(product, site, candidate, question);
      if (question.lookup && !answer.failed && !answer.tools.length) answer.problems.push('não consultou os dados');
      answers.push(answer);
      console.log(`  ${answer.problems.length ? '✗' : '✓'} ${question.id.padEnd(13)} ${seconds(answer.firstMs).padStart(7)} ${seconds(answer.totalMs).padStart(7)}  ${answer.tools.join(', ')}${answer.problems.length ? `  → ${answer.problems.join('; ')}` : ''}`);
      if (options.verbose && answer.text) console.log(answer.text.replace(/^/gm, '      | '));
    }
  }
  return summary(name, answers);
}

async function main() {
  const repeat = Number(options.repeat);
  if (!Number.isInteger(repeat) || repeat < 1) fail('--repeat tem de ser um número inteiro positivo.');
  const only = options.only?.split(',');
  const questions = QUESTIONS.filter((q) => !only || only.includes(q.id));
  if (!questions.length) fail(`Nenhuma pergunta com esse nome. Existem: ${QUESTIONS.map((q) => q.id).join(', ')}`);
  const product = await loadProduct();
  const site = createSite(Date.now(), product);

  if (options.dry) {
    const { messages, tools } = conversation(product, site, questions[0], Date.now());
    console.log(messages.map((m) => `── ${m.role}\n${m.content}`).join('\n\n'));
    const size = JSON.stringify([messages, tools]).length;
    console.log(`\n── ${tools.length} ferramentas, ${size} caracteres (≈ ${Math.round(size / 3.6)} tokens)`);
    return;
  }

  const specs = options.models?.split(',').filter(Boolean) ?? Object.values(product.defaults.OPENROUTER_CHAT_TIERS).map((t) => `${t.model}@${t.effort}`);
  const missingKey = specs.map((s) => toCandidate(s, product.defaults)).find((c) => c.kind !== 'custom' && !c.apiKey);
  if (missingKey) fail(`Falta a variável de ambiente ${missingKey.kind === 'gemini' ? 'GEMINI_API_KEY' : 'OPENROUTER_API_KEY'}.`);

  const rows = [];
  for (const spec of specs) rows.push(await benchModel(product, site, spec, questions, repeat));
  console.log('');
  console.table(rows);
}

await main();
