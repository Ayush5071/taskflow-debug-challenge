const h = require('../support/harness');

h.useDatabase();

describe('[ISSUE-10] Cross-project and cross-user data isolation', () => {
  test('a task from another project cannot be modified through my project URL', async () => {
    const me = await h.createAccount();
    const other = await h.createAccount();
    const mine = await h.createProject(me);
    const theirs = await h.createProject(other);
    const secret = await h.createTask(theirs, { title: 'Their roadmap', reporter: other });

    const res = await h
      .api()
      .patch(`/api/projects/${mine._id}/tasks/${secret._id}`)
      .set(h.auth(me))
      .send({ title: 'pwned', version: 0 });
    expect(res.status).toBe(404);

    const stored = await h.models.Task.findById(secret._id);
    expect(stored.title).toBe('Their roadmap');
  });
});
