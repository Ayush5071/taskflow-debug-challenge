const h = require('../support/harness');

h.useDatabase();

describe('[ISSUE-03] Combined task filtering', () => {
  test('status + priority filters return only tasks matching both', async () => {
    const owner = await h.createAccount();
    const project = await h.createProject(owner);
    const t0 = Date.now() - 100000;
    await h.insertTasks(project, [
      { title: 'todo-high', status: 'todo', priority: 'high', reporter: owner, assignee: owner, createdAt: new Date(t0 + 1000) },
      { title: 'todo-low', status: 'todo', priority: 'low', reporter: owner, assignee: owner, createdAt: new Date(t0 + 2000) },
      { title: 'done-high', status: 'done', priority: 'high', reporter: owner, assignee: owner, createdAt: new Date(t0 + 3000) },
      { title: 'done-low', status: 'done', priority: 'low', reporter: owner, assignee: owner, createdAt: new Date(t0 + 4000) },
    ]);

    const res = await h
      .api()
      .get(`/api/projects/${project._id}/tasks?status=todo&priority=high&limit=50`)
      .set(h.auth(owner));
    expect(res.status).toBe(200);
    expect(res.body.data.map((t) => t.title)).toEqual(['todo-high']);
    expect(res.body.pagination.total).toBe(1);
  });
});
