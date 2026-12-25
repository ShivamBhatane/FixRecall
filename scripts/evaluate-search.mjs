#!/usr/bin/env node
// FixRecall Phase 5: search quality evaluation.
//
// Runs the fixture queries against POST /api/search in keyword-only,
// vector-only, and hybrid modes, then reports Top-1 and Top-3 accuracy.
// Usage: node scripts/evaluate-search.mjs [--seed] [--cleanup]

import { existsSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const scriptDir = dirname(fileURLToPath(import.meta.url));
const repoRoot = resolve(scriptDir, '..');
const fixturesPath = resolve(scriptDir, 'search-eval-fixtures.json');
const envPath = resolve(repoRoot, 'apps', 'web', '.env.local');
const MAX_RATE_LIMIT_RETRIES = 6;

const HELP = `FixRecall search evaluation

Usage:
  node scripts/evaluate-search.mjs [--seed] [--cleanup]

Options:
  --seed     Create any fixture fixes that do not exist in the eval account yet
             (matched by exact title). Each created fix calls Gemini to build an
             embedding, so this can take a minute for ~30 fixes.
  --cleanup  After evaluating, delete the fixture fixes created by this run.
  --help     Show this help.

Environment (read from the shell or apps/web/.env.local):
  NEXT_PUBLIC_SUPABASE_URL             Supabase project URL
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY Public Supabase key for password sign-in
  EVAL_EMAIL                           Email of a dedicated email/password test user
  EVAL_PASSWORD                        Password of that test user
  EVAL_ACCESS_TOKEN                    Alternative to EVAL_EMAIL/EVAL_PASSWORD
  FIXRECALL_API_URL                    Defaults to http://localhost:3000

The dev server (npm run dev) must be running, and the test user should be
created in Supabase Dashboard -> Authentication -> Users -> Add user with
"Auto Confirm User" enabled.
`;

function fail(message) {
  throw new Error(message);
}

function loadEnvFile(path) {
  if (!existsSync(path)) return;

  const text = readFileSync(path, 'utf8');
  for (const rawLine of text.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;

    const match = /^(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)$/.exec(line);
    if (!match) continue;

    const key = match[1];
    const rawValue = match[2];
    if (key === undefined || rawValue === undefined) continue;
    if (process.env[key] !== undefined) continue;

    let value = rawValue.trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    process.env[key] = value;
  }
}

function sleep(ms) {
  return new Promise((resolvePromise) => setTimeout(resolvePromise, ms));
}

function percent(part, total) {
  return total === 0 ? '0.0%' : `${((part / total) * 100).toFixed(1)}%`;
}

function padEnd(value, width) {
  return value + ' '.repeat(Math.max(0, width - value.length));
}

function deriveSourceDomain(url) {
  if (typeof url !== 'string' || url.length === 0) return '';
  try {
    return new URL(url).hostname.replace(/^www\./i, '');
  } catch {
    return '';
  }
}

let apiBase = 'http://localhost:3000';
let accessToken = '';

async function request(path, options = {}) {
  const { method = 'GET', body } = options;

  for (let attempt = 0; attempt <= MAX_RATE_LIMIT_RETRIES; attempt += 1) {
    const headers = { Authorization: `Bearer ${accessToken}` };
    if (body !== undefined) headers['Content-Type'] = 'application/json';

    let response;
    try {
      response = await fetch(`${apiBase}${path}`, {
        method,
        headers,
        body: body !== undefined ? JSON.stringify(body) : undefined,
      });
    } catch {
      fail(`Could not reach ${apiBase}. Is the dev server running (npm run dev)?`);
    }

    if (response.status === 429 && attempt < MAX_RATE_LIMIT_RETRIES) {
      const retryAfter = Number(response.headers.get('retry-after')) || 5;
      console.log(`  Rate limited; waiting ${retryAfter}s before retrying ${method} ${path}...`);
      await sleep((retryAfter + 0.5) * 1000);
      continue;
    }

    if (response.status === 204) return null;

    const text = await response.text();
    let data = null;
    try {
      data = text ? JSON.parse(text) : null;
    } catch {
      // Non-JSON error bodies fall back to the HTTP status below.
    }

    if (!response.ok) {
      const code = data?.error?.code ?? '';
      const message = data?.error?.message ?? data?.message ?? `HTTP ${response.status}`;
      fail(`${method} ${path} failed (${response.status}${code ? ` ${code}` : ''}): ${message}`);
    }

    return data;
  }

  fail(`${method} ${path} was still rate limited after ${MAX_RATE_LIMIT_RETRIES} retries.`);
}

async function getAccessToken() {
  const direct = process.env.EVAL_ACCESS_TOKEN?.trim();
  if (direct) return direct;

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim().replace(/\/+$/, '');
  const publishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim();
  const email = process.env.EVAL_EMAIL?.trim();
  const password = process.env.EVAL_PASSWORD;

  if (!supabaseUrl || !publishableKey) {
    fail(
      'Missing NEXT_PUBLIC_SUPABASE_URL or NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY (checked the environment and apps/web/.env.local).',
    );
  }
  if (!email || !password) {
    fail('Set EVAL_EMAIL and EVAL_PASSWORD (or EVAL_ACCESS_TOKEN) to sign in for evaluation.');
  }

  let response;
  try {
    response = await fetch(`${supabaseUrl}/auth/v1/token?grant_type=password`, {
      method: 'POST',
      headers: { apikey: publishableKey, 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password }),
    });
  } catch {
    fail(`Could not reach Supabase at ${supabaseUrl}. Check your connection.`);
  }

  const data = await response.json().catch(() => null);
  if (!response.ok || typeof data?.access_token !== 'string') {
    const detail = data?.error_description ?? data?.msg ?? data?.error ?? `HTTP ${response.status}`;
    fail(
      `Could not sign in as ${email}: ${detail}. Check the eval user exists and is auto-confirmed in Supabase Authentication -> Users.`,
    );
  }

  return data.access_token;
}

async function deleteFixes(ids) {
  let removed = 0;
  for (const id of ids) {
    try {
      await request(`/api/fixes/${encodeURIComponent(id)}`, { method: 'DELETE' });
      removed += 1;
    } catch (error) {
      console.warn(
        `  Could not clean up fixture fix ${id}: ${error instanceof Error ? error.message : String(error)}`,
      );
    }
  }
  console.log(`Cleaned up ${removed} seeded fixture ${removed === 1 ? 'fix' : 'fixes'}.`);
}

async function main() {
  const args = new Set(process.argv.slice(2));
  if (args.has('--help') || args.has('-h')) {
    console.log(HELP);
    return 0;
  }

  const allowedArgs = new Set(['--seed', '--cleanup', '--help', '-h']);
  const unknownArgs = [...args].filter((arg) => !allowedArgs.has(arg));
  if (unknownArgs.length > 0) {
    fail(`Unknown option(s): ${unknownArgs.join(', ')}. Run with --help for usage.`);
  }

  const seed = args.has('--seed');
  const cleanup = args.has('--cleanup');

  loadEnvFile(envPath);
  apiBase = (process.env.FIXRECALL_API_URL?.trim() || 'http://localhost:3000').replace(/\/+$/, '');

  let fixtures;
  try {
    fixtures = JSON.parse(readFileSync(fixturesPath, 'utf8'));
  } catch (error) {
    fail(
      `Could not read fixtures at ${fixturesPath}: ${error instanceof Error ? error.message : String(error)}`,
    );
  }

  if (!Array.isArray(fixtures?.fixes) || !Array.isArray(fixtures?.queries)) {
    fail('Fixture file must contain "fixes" and "queries" arrays.');
  }

  const labelByKey = new Map(
    fixtures.fixes.map((fixtureFix) => [fixtureFix.key, fixtureFix.draft?.title ?? fixtureFix.key]),
  );
  for (const query of fixtures.queries) {
    if (!labelByKey.has(query.expectedKey)) {
      fail(`Query "${query.query}" references unknown expectedKey "${query.expectedKey}".`);
    }
  }

  accessToken = await getAccessToken();

  console.log(
    `FixRecall search evaluation — ${fixtures.queries.length} queries, ${fixtures.fixes.length} fixture fixes`,
  );
  console.log(`API: ${apiBase}`);

  const list = await request('/api/fixes');
  const existingFixes = Array.isArray(list?.fixes) ? list.fixes : [];
  const byTitle = new Map();
  for (const fix of existingFixes) {
    if (typeof fix?.title === 'string' && !byTitle.has(fix.title)) {
      byTitle.set(fix.title, fix);
    }
  }

  const fixIdByKey = new Map();
  const missing = [];
  for (const fixtureFix of fixtures.fixes) {
    const existing = byTitle.get(fixtureFix.draft.title);
    if (existing) fixIdByKey.set(fixtureFix.key, existing.id);
    else missing.push(fixtureFix);
  }

  const createdIds = [];
  const modes = [
    { mode: 'keyword', label: 'Keyword only' },
    { mode: 'vector', label: 'Vector only' },
    { mode: 'hybrid', label: 'Hybrid' },
  ];
  const totals = new Map();

  try {
    if (missing.length > 0) {
      if (!seed) {
        console.error(`Missing ${missing.length} fixture fix(es) in this account:`);
        for (const fixtureFix of missing) console.error(`  - ${fixtureFix.draft.title}`);
        fail(
          'Run again with --seed to create them (each creation calls Gemini), or save them manually.',
        );
      }

      console.log(
        `Seeding ${missing.length} fixture ${missing.length === 1 ? 'fix' : 'fixes'} via POST /api/fixes (this generates embeddings)...`,
      );
      let index = 0;
      for (const fixtureFix of missing) {
        index += 1;
        process.stdout.write(`  [${index}/${missing.length}] ${fixtureFix.draft.title}... `);
        const body = {
          ...fixtureFix.draft,
          sourceDomain: deriveSourceDomain(fixtureFix.draft.sourceUrl),
        };
        const created = await request('/api/fixes', { method: 'POST', body });
        const id = created?.fix?.id;
        if (typeof id !== 'string') fail('API did not return the created fix id.');
        fixIdByKey.set(fixtureFix.key, id);
        createdIds.push(id);
        console.log('ok');
      }
    } else {
      console.log(`All ${fixtures.fixes.length} fixture fixes already exist; reusing them.`);
    }

    const expectedIds = fixtures.queries.map((query) => {
      const id = fixIdByKey.get(query.expectedKey);
      if (!id) fail(`No fix id found for "${query.expectedKey}".`);
      return id;
    });

    for (const { mode, label } of modes) {
      console.log(`\nRunning ${label.toLowerCase()} search...`);
      let top1 = 0;
      let top3 = 0;
      const misses = [];

      for (let index = 0; index < fixtures.queries.length; index += 1) {
        const query = fixtures.queries[index];
        const response = await request('/api/search', {
          method: 'POST',
          body: { query: query.query, mode, limit: 10 },
        });
        const results = Array.isArray(response?.results) ? response.results : [];
        const position = results.findIndex((result) => result.id === expectedIds[index]);
        const rank = position >= 0 ? position + 1 : null;

        if (rank === 1) top1 += 1;
        if (rank !== null && rank <= 3) top3 += 1;
        if (rank === null || rank > 3) {
          misses.push({
            query: query.query,
            rank,
            expected: labelByKey.get(query.expectedKey),
          });
        }
      }

      const total = fixtures.queries.length;
      totals.set(mode, { label, total, top1, top3, misses });
      console.log(
        `  ${label}: Top-1 ${top1}/${total} (${percent(top1, total)}), Top-3 ${top3}/${total} (${percent(top3, total)})`,
      );
    }
  } finally {
    if (cleanup && createdIds.length > 0) {
      await deleteFixes(createdIds);
    }
  }

  const nameWidth = Math.max('Search mode'.length, ...modes.map(({ label }) => label.length));
  console.log('\nResults');
  console.log('=======');
  console.log(`${padEnd('Search mode', nameWidth)}  ${padEnd('Top-1', 15)}  Top-3`);
  console.log(`${'-'.repeat(nameWidth)}  ${'-'.repeat(15)}  ${'-'.repeat(15)}`);
  for (const { mode } of modes) {
    const row = totals.get(mode);
    const top1 = `${row.top1}/${row.total} (${percent(row.top1, row.total)})`;
    const top3 = `${row.top3}/${row.total} (${percent(row.top3, row.total)})`;
    console.log(`${padEnd(row.label, nameWidth)}  ${padEnd(top1, 15)}  ${top3}`);
  }

  const beats = (candidate, baseline) =>
    candidate.top1 > baseline.top1 || candidate.top3 > baseline.top3;
  const hybrid = totals.get('hybrid');
  const beatsKeyword = beats(hybrid, totals.get('keyword'));
  const beatsVector = beats(hybrid, totals.get('vector'));
  const passed = beatsKeyword || beatsVector;
  const beatenModes = [
    beatsKeyword ? 'keyword-only' : null,
    beatsVector ? 'vector-only' : null,
  ].filter(Boolean);

  console.log('');
  if (passed) {
    console.log(
      `PASS: Hybrid beats at least one baseline (${beatenModes.join(' and ')}) on Top-1 or Top-3 accuracy.`,
    );
  } else {
    console.log(
      'FAIL: Hybrid did not beat keyword-only or vector-only on Top-1 or Top-3 accuracy.',
    );
    console.log(
      'Check that fixture embeddings were generated correctly, or try adding more paraphrased queries.',
    );
  }

  if (hybrid.misses.length > 0) {
    console.log('\nHybrid misses beyond Top-3:');
    for (const miss of hybrid.misses) {
      console.log(
        `  - "${miss.query}" (expected: ${miss.expected}${miss.rank ? `, rank ${miss.rank}` : ', not returned'})`,
      );
    }
  } else {
    console.log('\nHybrid found every expected fix in its Top-3.');
  }

  return passed ? 0 : 1;
}

main()
  .then((exitCode) => {
    process.exitCode = exitCode;
  })
  .catch((error) => {
    console.error(`\nError: ${error instanceof Error ? error.message : String(error)}`);
    process.exitCode = 1;
  });
