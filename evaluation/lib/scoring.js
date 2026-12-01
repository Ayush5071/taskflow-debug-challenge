/*
 * Scoring rules (identical for the local evaluator and the organizer):
 *  - Every test belongs to exactly one group: an issue id ("ISSUE-03") or "CORE".
 *  - An issue awards its points only when ALL of its expected tests ran and passed.
 *    A partial fix therefore earns 0 for that issue (no double counting, no partial credit).
 *  - Expected test counts come from a manifest, so missing/deleted tests count as failures.
 *  - Each failing (or missing) CORE regression test deducts a fixed penalty, capped.
 *  - Final score is clamped to [0, maxScore].
 */
const GROUP_PATTERN = /\[(ISSUE-\d{2}|CORE)\]/;

function groupOf(test) {
  const haystack = [...(test.ancestorTitles || []), test.title || '', test.fullName || ''].join(' ');
  const m = haystack.match(GROUP_PATTERN);
  return m ? m[1] : null;
}

/** Flatten jest --json output into simple test records. */
function collectTests(jestJson, suiteLabel, rootDir) {
  const out = [];
  const suiteErrors = [];
  for (const file of jestJson?.testResults || []) {
    const rel = rootDir ? require('path').relative(rootDir, file.name).replace(/\\/g, '/') : file.name;
    if ((!file.assertionResults || file.assertionResults.length === 0) && file.status === 'failed') {
      suiteErrors.push({ file: rel, message: stripAnsi(file.message || '').split('\n').slice(0, 6).join('\n') });
    }
    for (const a of file.assertionResults || []) {
      out.push({
        suite: suiteLabel,
        file: rel,
        group: groupOf(a),
        title: a.title,
        name: a.fullName || [...a.ancestorTitles, a.title].join(' › '),
        status: a.status === 'passed' ? 'passed' : a.status === 'pending' || a.status === 'skipped' || a.status === 'todo' ? 'skipped' : 'failed',
        durationMs: typeof a.duration === 'number' ? a.duration : null,
        failure: a.status === 'failed' ? stripAnsi((a.failureMessages || []).join('\n')).split('\n').slice(0, 60).join('\n') : undefined,
      });
    }
  }
  return { tests: out, suiteErrors };
}

function stripAnsi(s) {
  // eslint-disable-next-line no-control-regex
  return String(s).replace(/\u001b\[[0-9;]*m/g, '');
}

/**
 * @param tests      flattened test records
 * @param config     issues.json content
 * @param expected   { [group]: expectedTestCount }
 */
function score(tests, config, expected) {
  const byGroup = new Map();
  for (const t of tests) {
    if (!t.group) continue;
    if (!byGroup.has(t.group)) byGroup.set(t.group, []);
    byGroup.get(t.group).push(t);
  }

  const issues = config.issues.map((issue) => {
    const list = byGroup.get(issue.id) || [];
    const passed = list.filter((t) => t.status === 'passed').length;
    const failed = list.filter((t) => t.status !== 'passed').length;
    const expectedCount = expected?.[issue.id] ?? list.length;
    const missing = Math.max(0, expectedCount - list.length);
    const complete = expectedCount > 0 && failed === 0 && missing === 0 && passed === expectedCount;
    return {
      id: issue.id,
      title: issue.title,
      difficulty: issue.difficulty,
      points: issue.points,
      awarded: complete ? issue.points : 0,
      passed,
      total: expectedCount,
      missing,
      status: complete ? 'PASS' : passed > 0 ? 'PARTIAL' : 'FAIL',
    };
  });

  const reg = config.regression;
  const regList = byGroup.get(reg.group) || [];
  const regExpected = expected?.[reg.group] ?? regList.length;
  const regPassed = regList.filter((t) => t.status === 'passed').length;
  const regFailures = Math.max(0, regExpected - regPassed);
  const penalty = Math.min(reg.maxPenalty, regFailures * reg.penaltyPerFailure);

  const raw = issues.reduce((s, i) => s + i.awarded, 0);
  const total = Math.max(0, Math.min(config.maxScore, raw - penalty));

  return {
    total,
    max: config.maxScore,
    issuePoints: raw,
    issues,
    regression: { passed: regPassed, total: regExpected, failures: regFailures, penalty },
    ungrouped: tests.filter((t) => !t.group).length,
  };
}

module.exports = { collectTests, score, groupOf, stripAnsi };
