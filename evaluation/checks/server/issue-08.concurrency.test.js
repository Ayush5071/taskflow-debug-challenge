const h = require('../support/harness');

h.useDatabase();

describe('[ISSUE-08] Concurrent task updates', () => {
  test('of several simultaneous edits based on the same version, only one wins', async () => {
    const owner = await h.createAccount();
    const project = await h.createProject(owner);
    const task = await h.createTask(project, { title: 'Contended', reporter: owner });

    const attempts = Array.from({ length: 6 }, (_, i) =>
      h
        .api()
        .patch(`/api/projects/${project._id}/tasks/${task._id}`)
        .set(h.auth(owner))
        .send({ title: `Edit ${i}`, version: 0 })
    );
    const results = await Promise.all(attempts);
    const statuses = results.map((r) => r.status);

    expect(statuses.filter((s) => s === 200)).toHaveLength(1);
    expect(statuses.filter((s) => s === 409)).toHaveLength(5);

    const stored = await h.models.Task.findById(task._id);
    expect(stored.version).toBe(1);
  });
});
