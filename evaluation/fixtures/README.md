# Evaluation fixtures

Fixtures are created programmatically by `evaluation/checks/support/harness.js`
(`createAccount`, `createProject`, `createTask`, `insertTasks`) at the start of every check:

- Each test file gets its own database on a throw-away **in-memory MongoDB**, started for
  the evaluation run and destroyed afterwards. Your development database is never read or modified.
- Every test starts from an empty database (`beforeEach` clears all collections), so checks
  are deterministic and independent of each other and of execution order.
- Fixture records are written directly through the Mongoose models. Each check therefore
  exercises only the feature it is about, and one unresolved ticket does not cause
  another ticket's checks to fail.

Do not modify files in `evaluation/`. Changes are detected and reported.
