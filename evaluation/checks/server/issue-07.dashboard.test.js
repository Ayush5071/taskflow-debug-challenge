const h = require('../support/harness');

h.useDatabase();

describe('[ISSUE-07] Dashboard analytics', () => {
  test('summary counts reflect the project tasks', async () => {
    const owner = await h.createAccount();
    const project = await h.createProject(owner);
    await h.createTask(project, { reporter: owner, status: 'todo' });
    await h.createTask(project, { reporter: owner, status: 'in_progress' });
    await h.createTask(project, { reporter: owner, status: 'done', completedAt: new Date() });

    const res = await h.api().get(`/api/projects/${project._id}/dashboard`).set(h.auth(owner));
    expect(res.status).toBe(200);
    const { summary, byStatus } = res.body.dashboard;
    expect(summary.total).toBe(3);
    expect(summary.completed).toBe(1);
    expect(summary.open).toBe(2);
    expect(summary.completionRate).toBe(33);
    expect(byStatus).toEqual({ todo: 1, in_progress: 1, in_review: 0, done: 1 });
  });

  test('the 7-day completion trend counts recently completed tasks', async () => {
    const owner = await h.createAccount();
    const project = await h.createProject(owner);
    const yesterday = new Date(Date.now() - h.DAY_MS);
    await h.createTask(project, { reporter: owner, status: 'done', completedAt: yesterday });

    const res = await h.api().get(`/api/projects/${project._id}/dashboard`).set(h.auth(owner));
    const trend = res.body.dashboard.completedTrend;
    const entry = trend.find((d) => d.date === h.utcDayKey(yesterday));
    expect(entry).toBeDefined();
    expect(entry.count).toBe(1);
  });
});
