const h = require('../support/harness');

h.useDatabase();

describe('[ISSUE-05] Membership validation for task assignment', () => {
  test('a task cannot be reassigned to someone outside the project', async () => {
    const admin = await h.createAccount();
    const outsider = await h.createAccount();
    const project = await h.createProject(admin);
    const task = await h.createTask(project, { title: 'Assign me', reporter: admin, assignee: admin });

    const res = await h
      .api()
      .patch(`/api/projects/${project._id}/tasks/${task._id}`)
      .set(h.auth(admin))
      .send({ assignee: outsider.id, version: 0 });
    expect(res.status).toBe(400);

    const stored = await h.models.Task.findById(task._id);
    expect(String(stored.assignee)).toBe(admin.id);
  });

  test('creating a task for a non-member is rejected', async () => {
    const admin = await h.createAccount();
    const outsider = await h.createAccount();
    const project = await h.createProject(admin);
    const res = await h.api().post(`/api/projects/${project._id}/tasks`).set(h.auth(admin)).send({ title: 'Nope', assignee: outsider.id });
    expect(res.status).toBe(400);
  });
});
