/*
 * Tamper-evident run history for the local evaluator.
 *
 * Every run is written to:
 *   1. <project>/logs/                 - JSON + text log, never overwritten (exclusive create)
 *   2. a secondary history store outside the project folder (per-user app data dir)
 *   3. optionally, the organizer's collector service (if configured by the organizer)
 *
 * Both local stores keep a hash-chained ledger: each entry contains the hash of the
 * previous one, so removing or editing an earlier entry breaks the chain, and the two
 * copies can be cross-checked. Files are marked read-only after writing.
 *
 * Honest limitation: anything on a contestant's own machine can ultimately be deleted
 * by that contestant. These measures make deletion/editing *detectable*; the
 * authoritative result always comes from the organizer's independent evaluation.
 */
const fs = require('fs');
const os = require('os');
const path = require('path');
const crypto = require('crypto');

const sha256 = (data) => crypto.createHash('sha256').update(data).digest('hex');
// Hash a text file ignoring CRLF/LF differences (git on Windows may convert line endings)
const hashTextFile = (file) => sha256(fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n'));

function historyRoot() {
  if (process.env.TASKFLOW_EVAL_HISTORY_DIR) return path.resolve(process.env.TASKFLOW_EVAL_HISTORY_DIR);
  if (process.platform === 'win32') {
    return path.join(process.env.LOCALAPPDATA || path.join(os.homedir(), 'AppData', 'Local'), 'TaskFlow', 'eval-history');
  }
  if (process.platform === 'darwin') return path.join(os.homedir(), 'Library', 'Application Support', 'TaskFlow', 'eval-history');
  return path.join(process.env.XDG_DATA_HOME || path.join(os.homedir(), '.local', 'share'), 'TaskFlow', 'eval-history');
}

function historyDirFor(teamKey) {
  return path.join(historyRoot(), teamKey.replace(/[^a-zA-Z0-9_-]/g, '_'));
}

function readLedger(file) {
  if (!fs.existsSync(file)) return { entries: [], parseErrors: 0 };
  const entries = [];
  let parseErrors = 0;
  for (const line of fs.readFileSync(file, 'utf8').split(/\r?\n/)) {
    if (!line.trim()) continue;
    try {
      entries.push(JSON.parse(line));
    } catch {
      parseErrors += 1;
    }
  }
  return { entries, parseErrors };
}

function entryHash(entry) {
  const { hash, ...rest } = entry;
  return sha256(JSON.stringify(rest));
}

function verifyChain(entries) {
  const problems = [];
  let prev = 'GENESIS';
  entries.forEach((e, i) => {
    if (e.prevHash !== prev) problems.push(`entry ${i + 1} (${e.runId}) does not link to the previous entry`);
    if (entryHash(e) !== e.hash) problems.push(`entry ${i + 1} (${e.runId}) content was modified`);
    prev = e.hash;
  });
  return problems;
}

function makeWritable(file) {
  try {
    if (fs.existsSync(file)) fs.chmodSync(file, 0o644);
  } catch {
    /* ignore */
  }
}

function makeReadOnly(file) {
  try {
    fs.chmodSync(file, 0o444);
  } catch {
    /* ignore */
  }
}

function appendLedger(file, entry) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  makeWritable(file);
  fs.appendFileSync(file, `${JSON.stringify(entry)}\n`);
  makeReadOnly(file);
}

/** Write a file that must not already exist, then mark it read-only. */
function writeOnce(file, content) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, content, { flag: 'wx' });
  makeReadOnly(file);
}

/**
 * Inspect both ledgers before a new run and report anything suspicious.
 */
function inspect({ localLedger, historyLedger, logsDir }) {
  const local = readLedger(localLedger);
  const history = readLedger(historyLedger);
  const findings = [];

  for (const p of verifyChain(local.entries)) findings.push(`project ledger: ${p}`);
  for (const p of verifyChain(history.entries)) findings.push(`history ledger: ${p}`);
  if (local.parseErrors) findings.push(`project ledger: ${local.parseErrors} unreadable line(s)`);
  if (history.parseErrors) findings.push(`history ledger: ${history.parseErrors} unreadable line(s)`);

  const localIds = new Set(local.entries.map((e) => e.runId));
  const missingLocally = history.entries.filter((e) => !localIds.has(e.runId));
  if (missingLocally.length) findings.push(`${missingLocally.length} earlier run(s) missing from the project ledger`);

  const missingLogs = history.entries.filter((e) => e.logFile && !fs.existsSync(path.join(logsDir, e.logFile)));
  if (missingLogs.length) findings.push(`${missingLogs.length} earlier log file(s) missing from logs/`);

  const tampered = history.entries.filter((e) => {
    const f = path.join(logsDir, e.logFile || '');
    return e.logFile && fs.existsSync(f) && sha256(fs.readFileSync(f)) !== e.logSha256;
  });
  if (tampered.length) findings.push(`${tampered.length} earlier log file(s) were modified after being written`);

  const last = history.entries.length >= local.entries.length ? history.entries.at(-1) : local.entries.at(-1);
  return {
    findings,
    previousRuns: Math.max(local.entries.length, history.entries.length),
    prevHash: { local: local.entries.at(-1)?.hash || 'GENESIS', history: history.entries.at(-1)?.hash || 'GENESIS' },
    lastRunId: last?.runId || null,
  };
}

function buildEntry({ runId, timestamp, team, score, logFile, logSha256, prevHash, seq }) {
  const entry = { seq, runId, timestamp, team, score, logFile, logSha256, prevHash };
  return { ...entry, hash: entryHash(entry) };
}

module.exports = {
  sha256,
  hashTextFile,
  historyRoot,
  historyDirFor,
  readLedger,
  verifyChain,
  inspect,
  buildEntry,
  appendLedger,
  writeOnce,
  makeReadOnly,
};
