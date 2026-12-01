#!/usr/bin/env node
/*
 * TaskFlow public evaluator
 *
 *   npm run evaluate                    run every check, show the provisional score
 *   npm run evaluate -- --issue 3       run only the checks of ISSUE-03 (fast, while debugging)
 *   npm run evaluate -- --issue 3,7     several issues
 *   npm run evaluate -- --verbose       print the full Jest failure output as well
 *   npm run evaluate -- --help
 *
 * Runs the PUBLIC checks in an isolated in-memory MongoDB (your own database is
 * never touched), explains every failing check, prints a provisional score and
 * records the run. You can run it as many times as you like.
 *
 * The score shown here is PROVISIONAL. The official score is produced by the
 * organizers, who re-run a separate hidden test suite on your submitted source in a
 * clean environment. Local logs and scores are never trusted for ranking.
 */
const fs = require('fs');
const os = require('os');
const path = require('path');
const crypto = require('crypto');
const { spawnSync } = require('child_process');
const { collectTests, score } = require('./lib/scoring');
const audit = require('./lib/audit');

const ROOT = path.resolve(__dirname, '..');
const EVAL_DIR = __dirname;
const LOGS_DIR = path.join(ROOT, 'logs');
const TOOL_VERSION = '1.1.0';

const color = process.stdout.isTTY && !process.env.NO_COLOR;
const c = (code) => (s) => (color ? `\x1b[${code}m${s}\x1b[0m` : String(s));
const bold = c('1');
const dim = c('2');
const green = c('32');
const red = c('31');
const yellow = c('33');
const cyan = c('36');

/* ---------------------------- arguments ---------------------------- */

const argv = process.argv.slice(2);
const VERBOSE = argv.includes('--verbose') || argv.includes('-v');

function parseIssues() {
  const values = [];
  argv.forEach((a, i) => {
    if (a === '--issue' || a === '-i') values.push(argv[i + 1] || '');
    else if (a.startsWith('--issue=')) values.push(a.slice(8));
    else if (/^(issue-?)?\d{1,2}(,\s*(issue-?)?\d{1,2})*$/i.test(a) && argv[i - 1] !== '--issue' && argv[i - 1] !== '-i') values.push(a);
  });
  const ids = values
    .join(',')
    .split(',')
    .map((v) => v.trim().replace(/^issue-?/i, ''))
    .filter(Boolean)
    .map((n) => Number(n));
  if (ids.some((n) => !Number.isInteger(n) || n < 1 || n > 10)) {
    console.error(red('Issue numbers must be between 1 and 10, e.g. npm run evaluate -- --issue 3'));
    process.exit(2);
  }
  return [...new Set(ids)].sort((a, b) => a - b).map((n) => `ISSUE-${String(n).padStart(2, '0')}`);
}

if (argv.includes('--help') || argv.includes('-h')) {
  console.log(`TaskFlow evaluator

  npm run evaluate                  run all checks and show your provisional score
  npm run evaluate -- --issue 3     run only ISSUE-03's checks (fast while debugging)
  npm run evaluate -- --issue 3,7   run several issues
  npm run evaluate -- --verbose     also print the full Jest output for failures

Every run is saved in logs/. You can run it as often as you like.`);
  process.exit(0);
}

const FOCUS = parseIssues();

/* ----------------------------- helpers ----------------------------- */

function readJson(file, fallback = null) {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch {
    return fallback;
  }
}

const pad2 = (n) => String(n).padStart(2, '0');
const stamp = (d) =>
  `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}_${pad2(d.getHours())}-${pad2(d.getMinutes())}-${pad2(d.getSeconds())}`;

function listFiles(dir) {
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = path.join(dir, e.name);
    return e.isDirectory() ? listFiles(p) : [p];
  });
}

/** Compare evaluation files with the hashes shipped in integrity.json. */
function checkIntegrity() {
  const manifest = readJson(path.join(EVAL_DIR, 'integrity.json'));
  if (!manifest || !manifest.files) return { available: false, ok: null, modified: [], added: [], removed: [] };
  const modified = [];
  const removed = [];
  for (const [rel, hash] of Object.entries(manifest.files)) {
    const file = path.join(ROOT, rel);
    if (!fs.existsSync(file)) removed.push(rel);
    else if (audit.hashTextFile(file) !== hash) modified.push(rel);
  }
  const known = new Set(Object.keys(manifest.files));
  const added = listFiles(path.join(EVAL_DIR, 'checks'))
    .map((f) => path.relative(ROOT, f).replace(/\\/g, '/'))
    .filter((rel) => !known.has(rel));
  return { available: true, ok: !modified.length && !removed.length && !added.length, modified, added, removed };
}

function jestBin() {
  try {
    const pkg = require.resolve('jest/package.json', { paths: [ROOT, path.join(ROOT, 'server'), path.join(ROOT, 'client')] });
    const bin = path.join(path.dirname(pkg), 'bin', 'jest.js');
    return fs.existsSync(bin) ? bin : null;
  } catch {
    return null;
  }
}

function runJest(label, configFile, pathPattern) {
  const out = path.join(os.tmpdir(), `taskflow-eval-${label}-${process.pid}-${Date.now()}.json`);
  const args = [jestBin(), '--config', configFile, '--runInBand', '--json', `--outputFile=${out}`, '--silent', '--colors=false'];
  if (pathPattern) args.push('--testPathPattern', pathPattern, '--passWithNoTests');
  const res = spawnSync(process.execPath, args, {
    cwd: ROOT,
    encoding: 'utf8',
    env: { ...process.env, FORCE_COLOR: '0' },
    maxBuffer: 64 * 1024 * 1024,
  });
  const json = readJson(out);
  try {
    fs.unlinkSync(out);
  } catch {
    /* ignore */
  }
  return { json, exitCode: res.status, stderr: (res.stderr || '').slice(-4000) };
}

/** Team id: TEAM_ID in .env (set by `npm run setup`), else the package file. */
function loadTeam() {
  const v = readJson(path.join(ROOT, 'taskflow.variant.json'), {});
  let teamId = null;
  try {
    const m = fs.readFileSync(path.join(ROOT, '.env'), 'utf8').match(/^TEAM_ID=(.*)$/m);
    if (m && m[1].trim()) teamId = m[1].trim().replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 40);
  } catch {
    /* no .env yet */
  }
  const fromPackage = v.teamId && v.teamId !== 'shared' ? v.teamId : null;
  return {
    teamId: teamId || fromPackage || 'unknown-team',
    teamIdSource: teamId ? '.env' : fromPackage ? 'package' : 'missing',
    variantId: v.variantId || 'baseline',
    packageId: v.packageId || null,
  };
}

function collectorUrl() {
  if (process.env.TASKFLOW_COLLECTOR_URL) return process.env.TASKFLOW_COLLECTOR_URL;
  return readJson(path.join(EVAL_DIR, 'collector.json'), {})?.url || '';
}

async function sendToCollector(url, payload) {
  if (!url) return { attempted: false };
  if (typeof fetch !== 'function') return { attempted: true, ok: false, error: 'fetch unavailable' };
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), 5000);
  try {
    const res = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload), signal: ctrl.signal });
    return { attempted: true, ok: res.ok, status: res.status };
  } catch (err) {
    return { attempted: true, ok: false, error: err.name === 'AbortError' ? 'timeout' : err.message };
  } finally {
    clearTimeout(t);
  }
}

/* ------------------------ failure explanation ----------------------- */

/**
 * Turn a Jest failure message into a short, student-friendly explanation:
 * the assertion that failed, expected vs received, and where the check lives.
 */
function explainFailure(test) {
  const text = test.failure || '';
  const lines = text.split('\n');
  const out = {};
  // Find the line inside the check file from the stack trace, then show that source line.
  const base = path.basename(test.file).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const at = text.match(new RegExp(`${base}:(\\d+):\\d+`));
  out.location = at ? `${test.file}:${at[1]}` : test.file;
  if (at) {
    try {
      const src = fs.readFileSync(path.join(ROOT, test.file), 'utf8').split(/\r?\n/);
      out.check = (src[Number(at[1]) - 1] || '').trim().slice(0, 160);
    } catch {
      /* file not readable */
    }
  }
  // Everything Jest printed before the stack trace: matcher line + expected/received (or a diff)
  const body = [];
  for (const l of lines) {
    if (/^\s+at /.test(l)) break;
    if (l.trim()) body.push(l.replace(/\s+$/, ''));
  }
  const matcher = body.shift() || 'Unknown error';
  const details = body.slice(0, 10);
  if (body.length > 10) details.push(`… (${body.length - 10} more lines, use --verbose)`);
  if (/^Error: expect\(/.test(matcher) || details.length) {
    out.details = details;
    if (!/^Error: expect\(/.test(matcher)) out.error = matcher.slice(0, 220);
  } else {
    out.error = matcher.slice(0, 220); // an exception thrown by the app or a crash
  }
  return out;
}

/* ----------------------------- output ------------------------------ */

function statusWord(s) {
  if (s === 'PASS') return green('PASS   ');
  if (s === 'PARTIAL') return yellow('PARTIAL');
  return red('FAIL   ');
}

function printGroup(id, title, meta, tests) {
  const head = meta
    ? `${bold(id)}  ${title.padEnd(44)} ${statusWord(meta.status)}  ${String(meta.passed).padStart(2)}/${String(meta.total).padEnd(2)} ${meta.points !== undefined ? `${bold(String(meta.awarded).padStart(2))}/${meta.points} pts` : ''}`
    : `${bold(id)}  ${title}`;
  console.log(head);
  for (const t of tests) {
    if (t.status === 'passed') {
      console.log(`   ${green('✓')} ${t.title} ${dim(`(${t.durationMs ?? '?'} ms)`)}`);
      continue;
    }
    console.log(`   ${red('✗')} ${t.title} ${dim(`(${t.durationMs ?? '?'} ms)`)}`);
    const e = t.explanation;
    if (e.check) console.log(`       ${dim('Check:   ')} ${e.check}`);
    if (e.error) console.log(`       ${dim('Error:   ')} ${red(e.error)}`);
    for (const l of e.details || []) {
      const s = l.trim();
      const painted = /^(Expected|-)/.test(s) ? green(s) : /^(Received|\+)/.test(s) ? red(s) : dim(s);
      console.log(`       ${painted}`);
    }
    console.log(`       ${dim('Test:    ')} ${e.location}`);
    if (VERBOSE && t.failure) console.log(dim(t.failure.replace(/^/gm, '         ')));
  }
  if (id.startsWith('ISSUE') && tests.some((t) => t.status !== 'passed')) {
    console.log(`   ${cyan('→')} ${dim(`Read the ticket: docs/ISSUES.md (${id}). Re-run just this issue: npm run evaluate -- --issue ${Number(id.slice(6))}`)}`);
  }
  console.log('');
}

function formatDuration(ms) {
  const mins = Math.max(0, Math.round(ms / 60000));
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return h ? `${h} h ${m} min` : `${m} min`;
}

/** The box contestants show to the coordinator when they report a score. */
function scoreCardLines(log) {
  const s = log.score;
  const fixed = s.issues.filter((i) => i.status === 'PASS').map((i) => i.id.slice(6));
  const when = new Date(log.finishedAt);
  return [
    'SCORE CARD  -  show this screen to the coordinator',
    '',
    `Team           : ${log.team.teamId}`,
    `Score          : ${s.total} / ${s.max}`,
    `Issues fixed   : ${fixed.length} / 10${fixed.length ? `  (${fixed.join(', ')})` : ''}`,
    `Core checks    : ${s.regression.passed} / ${s.regression.total}${s.regression.penalty ? `  (-${s.regression.penalty} pts)` : ''}`,
    `Date and time  : ${when.toLocaleDateString()} ${when.toLocaleTimeString()}`,
    `Time since your first run : ${formatDuration(when - new Date(log.scoreCard.firstRunAt))}`,
    `Run ID         : ${log.runId}`,
  ];
}

function boxed(lines) {
  const width = Math.max(...lines.map((l) => l.length)) + 2;
  return [`+${'-'.repeat(width + 2)}+`, ...lines.map((l) => `|  ${l.padEnd(width)}|`), `+${'-'.repeat(width + 2)}+`];
}

function renderText(log) {
  const L = [];
  const s = log.score;
  L.push(`TaskFlow Evaluation - PROVISIONAL LOCAL RESULT${log.mode === 'focused' ? ` (focused run: ${log.focus.join(', ')})` : ''}`);
  L.push('='.repeat(72));
  L.push(`Run ID        : ${log.runId}`);
  L.push(`Team          : ${log.team.teamId} (variant ${log.team.variantId})`);
  L.push(`Started       : ${log.startedAt}`);
  L.push(`Finished      : ${log.finishedAt} (${(log.durationMs / 1000).toFixed(1)}s)`);
  L.push(`Integrity     : ${log.integrity.available ? (log.integrity.ok ? 'evaluation files unmodified' : 'EVALUATION FILES MODIFIED') : 'manifest not present (development copy)'}`);
  if (log.audit.findings.length) L.push(`Audit notes   : ${log.audit.findings.join('; ')}`);
  L.push('');
  for (const i of s.issues.filter((x) => log.mode === 'full' || log.focus.includes(x.id))) {
    L.push(`${i.id}  ${i.title.padEnd(44)} ${i.status.padEnd(8)} ${i.passed}/${i.total}  ${i.awarded}/${i.points}`);
    for (const t of log.tests.filter((x) => x.group === i.id)) {
      L.push(`   [${t.status === 'passed' ? 'PASS' : 'FAIL'}] ${t.title} (${t.durationMs ?? '?'} ms)`);
      if (t.status !== 'passed') {
        const e = t.explanation;
        if (e.check) L.push(`          Check: ${e.check}`);
        if (e.error) L.push(`          Error: ${e.error}`);
        for (const l of e.details || []) L.push(`          ${l.trim()}`);
        L.push(`          Test:  ${e.location}`);
      }
    }
  }
  if (log.mode === 'full') {
    L.push(`CORE      Core regression ${s.regression.passed}/${s.regression.total}  penalty -${s.regression.penalty}`);
    for (const t of log.tests.filter((x) => x.group === 'CORE' && x.status !== 'passed')) L.push(`   [FAIL] ${t.title}  (${t.explanation.location})`);
    L.push('-'.repeat(72));
    L.push(`PROVISIONAL SCORE: ${s.total} / ${s.max}`);
    L.push('');
    L.push(...boxed(scoreCardLines(log)));
  } else {
    L.push('-'.repeat(72));
    L.push('Focused run - no total score. Run `npm run evaluate` for the full provisional score.');
  }
  for (const e of log.suiteErrors) L.push(`[ERROR] ${e.file}: ${e.message.split('\n')[0]}`);
  L.push('');
  L.push("This score is provisional. Official results come only from the organizers' hidden evaluation.");
  return L.join(os.EOL);
}

/* ------------------------------ main ------------------------------- */

async function main() {
  const startedAt = new Date();
  const runId = `${stamp(startedAt).replace(/[-_]/g, '').slice(0, 14)}-${crypto.randomBytes(4).toString('hex')}`;
  const team = loadTeam();
  const config = readJson(path.join(EVAL_DIR, 'issues.json'));
  const manifest = readJson(path.join(EVAL_DIR, 'checks', 'manifest.json'), {});
  const mode = FOCUS.length ? 'focused' : 'full';

  console.log(`${bold(cyan('\nTaskFlow evaluation'))}${dim(`  run ${runId}  ·  team ${team.teamId}`)}`);
  if (mode === 'focused') console.log(cyan(`Focused run: ${FOCUS.join(', ')} only`));
  console.log(yellow("PROVISIONAL: the official score comes from the organizers' hidden test suite.\n"));
  if (team.teamIdSource === 'missing') console.log(yellow('Tip: run `npm run setup` once to save your team id in .env.\n'));

  if (!jestBin()) {
    console.error(red('Dependencies are missing. Run `npm install` in the project root first.'));
    process.exit(2);
  }

  const integrity = checkIntegrity();
  if (integrity.available && !integrity.ok) {
    console.log(yellow('Warning: evaluation files differ from the distributed version. This is recorded in the log.\n'));
  }

  // Detect deleted / edited earlier logs. History is kept per team, outside the project.
  const historyDir = audit.historyDirFor(team.teamId);
  const localLedger = path.join(LOGS_DIR, '.ledger.jsonl');
  const historyLedger = path.join(historyDir, 'ledger.jsonl');
  let auditState;
  try {
    auditState = audit.inspect({ localLedger, historyLedger, logsDir: LOGS_DIR });
  } catch (err) {
    auditState = { findings: [`audit inspection failed: ${err.message}`], previousRuns: 0, prevHash: { local: 'GENESIS', history: 'GENESIS' } };
  }

  const pattern = FOCUS.length ? `(${FOCUS.map((id) => id.toLowerCase()).join('|')})\\.` : null;
  console.log(dim('Running server checks (temporary in-memory MongoDB, your data is not touched)…'));
  const server = runJest('server', path.join(EVAL_DIR, 'jest.server.config.js'), pattern);
  console.log(dim('Running client checks…\n'));
  const client = runJest('client', path.join(EVAL_DIR, 'jest.client.config.js'), pattern);

  const collected = [server, client].map((r, idx) => {
    if (!r.json) return { tests: [], suiteErrors: [{ file: idx ? 'client' : 'server', message: `Test runner failed to start.\n${r.stderr}` }] };
    return collectTests(r.json, idx ? 'client' : 'server', ROOT);
  });
  const tests = collected.flatMap((x) => x.tests).map((t) => (t.status === 'passed' ? t : { ...t, explanation: explainFailure(t) }));
  const suiteErrors = collected.flatMap((x) => x.suiteErrors);

  // Focused runs score only the selected issues (others are not run).
  const groups = manifest.groups || null;
  const result = score(tests, config, groups);
  const finishedAt = new Date();
  const fileBase = `eval_${stamp(startedAt)}_${runId.split('-')[1]}`;

  const log = {
    runId,
    tool: 'taskflow-public-evaluator',
    toolVersion: TOOL_VERSION,
    provisional: true,
    mode,
    focus: FOCUS,
    team,
    startedAt: startedAt.toISOString(),
    finishedAt: finishedAt.toISOString(),
    durationMs: finishedAt - startedAt,
    environment: { platform: process.platform, node: process.version, hostHash: audit.sha256(os.hostname()).slice(0, 12) },
    integrity,
    audit: { findings: auditState.findings, previousRuns: auditState.previousRuns },
    score: result,
    tests: tests.map((t, i) => ({ id: i + 1, ...t })),
    suiteErrors,
  };

  // "Time since your first run": earliest run recorded in either ledger (or this run)
  const earliest = [audit.readLedger(localLedger).entries[0], audit.readLedger(historyLedger).entries[0]]
    .filter(Boolean)
    .map((e) => e.timestamp)
    .sort()[0];
  log.scoreCard = { firstRunAt: earliest || log.startedAt };

  const payload = {
    runId,
    team,
    mode,
    focus: FOCUS,
    startedAt: log.startedAt,
    score: {
      total: mode === 'full' ? result.total : null,
      issues: result.issues.map((i) => ({ id: i.id, awarded: i.awarded, passed: i.passed, total: i.total })),
      regression: result.regression,
    },
    integrityOk: integrity.ok,
    auditFindings: auditState.findings,
  };
  log.collector = await sendToCollector(collectorUrl(), payload);

  const jsonText = JSON.stringify(log, null, 2);
  const text = renderText(log);
  const logSha256 = audit.sha256(jsonText);
  const written = [];
  const failures = [];
  try {
    audit.writeOnce(path.join(LOGS_DIR, `${fileBase}.json`), jsonText);
    audit.writeOnce(path.join(LOGS_DIR, `${fileBase}.txt`), text);
    written.push(`logs/${fileBase}.txt`);
  } catch (err) {
    failures.push(`project logs: ${err.message}`);
  }
  try {
    audit.writeOnce(path.join(historyDir, `${fileBase}.json`), jsonText);
    written.push('history copy');
  } catch (err) {
    failures.push(`history store: ${err.message}`);
  }
  const seq = auditState.previousRuns + 1;
  const common = { runId, timestamp: log.startedAt, team: team.teamId, score: mode === 'full' ? result.total : null, logFile: `${fileBase}.json`, logSha256, seq };
  try {
    audit.appendLedger(localLedger, audit.buildEntry({ ...common, prevHash: auditState.prevHash.local }));
    audit.appendLedger(historyLedger, audit.buildEntry({ ...common, prevHash: auditState.prevHash.history }));
  } catch (err) {
    failures.push(`ledger: ${err.message}`);
  }

  /* ----------------------------- console ----------------------------- */
  for (const issue of result.issues) {
    if (mode === 'focused' && !FOCUS.includes(issue.id)) continue;
    printGroup(issue.id, issue.title, issue, tests.filter((t) => t.group === issue.id));
  }
  if (mode === 'full') {
    const reg = result.regression;
    const coreTests = tests.filter((t) => t.group === 'CORE');
    const coreFailed = coreTests.filter((t) => t.status !== 'passed');
    console.log(`${bold('CORE')}      ${'Core regression (things that already work)'.padEnd(44)} ${reg.failures ? red('FAIL   ') : green('PASS   ')}  ${String(reg.passed).padStart(2)}/${String(reg.total).padEnd(2)} ${reg.penalty ? red(`-${reg.penalty} pts`) : dim('no penalty')}`);
    if (coreFailed.length) {
      printGroup('CORE', 'You broke something that used to work:', null, coreFailed);
    } else {
      console.log('');
    }
  }
  for (const e of suiteErrors) console.log(red(`! ${e.file} could not run: ${e.message.split('\n').slice(0, 3).join(' ')}`));

  if (mode === 'full') {
    const passed = result.issues.filter((i) => i.status === 'PASS').length;
    console.log(bold(`PROVISIONAL SCORE: ${result.total} / ${result.max}`) + dim(`   (${passed}/10 issues fully fixed)`));
    console.log('');
    for (const line of boxed(scoreCardLines(log))) console.log(bold(cyan(line)));
    console.log(dim('Happy with this score? Call the coordinator and show this score card. They note your score and time for the ranking.'));
  } else {
    console.log(dim('Focused run: no total score. Run `npm run evaluate` (without --issue) for the full provisional score.'));
  }
  if (auditState.findings.length) console.log(yellow(`Audit notes: ${auditState.findings.join('; ')}`));
  console.log(dim(`Saved: ${written.join(', ') || 'nothing'}  ·  run ${runId}`));
  if (log.collector.attempted) console.log(dim(`Organizer collector: ${log.collector.ok ? 'delivered' : `not delivered (${log.collector.error || log.collector.status})`}`));
  if (failures.length) console.log(red(`Logging problems: ${failures.join('; ')}`));
  if (!VERBOSE && tests.some((t) => t.status !== 'passed')) console.log(dim('More detail on failures: npm run evaluate -- --verbose'));
  console.log('');
}

main().catch((err) => {
  console.error(red(`Evaluation failed: ${err.stack || err.message}`));
  process.exit(1);
});
