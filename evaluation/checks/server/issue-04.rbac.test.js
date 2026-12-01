const h = require('../support/harness');

h.useDatabase();

describe('[ISSUE-04] Project role-based access control', () => {
  test('a regular member cannot delete a task', async () => {
    const admin = await h.createAccount();
    const member = await h.createAccount();
    const project = await h.createProject(admin, { members: [{ account: member, role: 'member' }] });
    const task = await h.createTask(project, { title: 'Keep me', reporter: admin });

    const res = await h.api().delete(`/api/projects/${project._id}/tasks/${task._id}`).set(h.auth(member));
    expect(res.status).toBe(403);
    expect(await h.models.Task.exists({ _id: task._id })).toBeTruthy();
  });

  test('an admin can delete a task', async () => {
    const admin = await h.createAccount();
    const project = await h.createProject(admin);
    const task = await h.createTask(project, { title: 'Remove me', reporter: admin });
    const res = await h.api().delete(`/api/projects/${project._id}/tasks/${task._id}`).set(h.auth(admin));
    expect(res.status).toBe(204);
  });
});
