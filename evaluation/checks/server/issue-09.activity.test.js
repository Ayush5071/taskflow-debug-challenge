const h = require('../support/harness');

h.useDatabase();

describe('[ISSUE-09] Activity history attribution', () => {
  test('the person who edits a task is recorded as the actor, with the change', async () => {
    const admin = await h.createAccount({ name: 'Ada Admin' });
    const member = await h.createAccount({ name: 'Max Member' });
    const project = await h.createProject(admin, { members: [{ account: member }] });
    const task = await h.createTask(project, { title: 'Draft spec', reporter: admin });

    const res = await h
      .api()
      .patch(`/api/projects/${project._id}/tasks/${task._id}`)
      .set(h.auth(member))
      .send({ status: 'in_review', version: 0 });
    expect(res.status).toBe(200);

    const feed = await h.api().get(`/api/projects/${project._id}/activity`).set(h.auth(admin));
    const entry = feed.body.data.find((a) => a.action === 'task.updated');
    expect(entry).toBeDefined();
    expect(entry.actor.id).toBe(member.id);
    expect(entry.changes).toEqual([{ field: 'status', from: 'todo', to: 'in_review' }]);
  });
});
