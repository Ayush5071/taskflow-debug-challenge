const h = require('../support/harness');

h.useDatabase();

describe('[ISSUE-02] Task creation and persistence', () => {
  test('a created task can be read back with the values that were submitted', async () => {
    const owner = await h.createAccount();
    const project = await h.createProject(owner);
    const due = h.daysFromNow(5).toISOString();

    const created = await h
      .api()
      .post(`/api/projects/${project._id}/tasks`)
      .set(h.auth(owner))
      .send({ title: 'Write release notes', priority: 'high', status: 'in_progress', dueDate: due, assignee: owner.id });
    expect(created.status).toBe(201);
    const id = created.body.task.id;

    const fetched = await h.api().get(`/api/projects/${project._id}/tasks/${id}`).set(h.auth(owner));
    expect(fetched.status).toBe(200);
    expect(fetched.body.task).toMatchObject({ title: 'Write release notes', priority: 'high', status: 'in_progress' });
    expect(new Date(fetched.body.task.dueDate).toISOString()).toBe(due);
  });
});
