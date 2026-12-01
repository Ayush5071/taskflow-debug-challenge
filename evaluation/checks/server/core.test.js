/**
 * [CORE] Regression checks. These describe behaviour that already works and
 * must keep working while you fix the reported issues.
 */
const h = require('../support/harness');

h.useDatabase();

describe('[CORE] Platform regression', () => {
  test('health endpoint responds', async () => {
    const res = await h.api().get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('ok');
  });

  test('registration returns a token and a safe user object', async () => {
    const res = await h.api().post('/api/auth/register').send({ name: 'Rita Reg', email: 'Rita@Example.test', password: 'longpassword1' });
    expect(res.status).toBe(201);
    expect(typeof res.body.token).toBe('string');
    expect(res.body.user.email).toBe('rita@example.test');
    expect(res.body.user.passwordHash).toBeUndefined();
    expect(res.body.user.tokenVersion).toBeUndefined();

    const dup = await h.api().post('/api/auth/register').send({ name: 'Rita Two', email: 'rita@example.test', password: 'longpassword1' });
    expect(dup.status).toBe(409);
  });

  test('registration validates input', async () => {
    const res = await h.api().post('/api/auth/register').send({ name: 'X', email: 'not-an-email', password: 'short' });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  test('login rejects bad credentials with a generic message and accepts good ones', async () => {
    const acc = await h.createUser();
    const bad = await h.api().post('/api/auth/login').send({ email: acc.email, password: 'wrong-password' });
    expect(bad.status).toBe(401);
    const unknown = await h.api().post('/api/auth/login').send({ email: 'nobody@example.test', password: 'whatever123' });
    expect(unknown.status).toBe(401);
    expect(unknown.body.error.message).toBe(bad.body.error.message);

    const good = await h.api().post('/api/auth/login').send({ email: acc.email, password: acc.password });
    expect(good.status).toBe(200);
    const me = await h.api().get('/api/auth/me').set(h.auth(good.body.token));
    expect(me.status).toBe(200);
    expect(me.body.user.id).toBe(acc.id);
  });

  test('protected routes require a valid bearer token', async () => {
    expect((await h.api().get('/api/projects')).status).toBe(401);
    expect((await h.api().get('/api/projects').set('Authorization', 'Bearer not.a.token')).status).toBe(401);
  });

  test('profile can be updated without touching protected fields', async () => {
    const acc = await h.createAccount();
    const res = await h.api().patch('/api/users/me').set(h.auth(acc)).send({ name: 'New Name', title: 'Engineer', email: 'hijack@example.test' });
    expect(res.status).toBe(200);
    expect(res.body.user.name).toBe('New Name');
    expect(res.body.user.title).toBe('Engineer');
    expect(res.body.user.email).toBe(acc.email);
  });

  test('creating a project makes the creator its admin and lists only my projects', async () => {
    const a = await h.createAccount();
    const b = await h.createAccount();
    await h.createProject(b, { name: 'Not Mine' });

    const res = await h.api().post('/api/projects').set(h.auth(a)).send({ name: 'Apollo', key: 'apl', description: 'Moon' });
    expect(res.status).toBe(201);
    expect(res.body.project.key).toBe('APL');
    expect(res.body.project.myRole).toBe('admin');

    const list = await h.api().get('/api/projects').set(h.auth(a));
    expect(list.status).toBe(200);
    expect(list.body.data.map((p) => p.name)).toEqual(['Apollo']);
  });

  test('non-members cannot see a project', async () => {
    const owner = await h.createAccount();
    const stranger = await h.createAccount();
    const project = await h.createProject(owner);
    const res = await h.api().get(`/api/projects/${project._id}`).set(h.auth(stranger));
    expect(res.status).toBe(404);
  });

  test('admins can add members by email', async () => {
    const admin = await h.createAccount();
    const friend = await h.createAccount();
    const project = await h.createProject(admin);
    const res = await h.api().post(`/api/projects/${project._id}/members`).set(h.auth(admin)).send({ email: friend.email });
    expect(res.status).toBe(201);
    const again = await h.api().post(`/api/projects/${project._id}/members`).set(h.auth(admin)).send({ email: friend.email });
    expect(again.status).toBe(409);
    const members = await h.api().get(`/api/projects/${project._id}/members`).set(h.auth(friend));
    expect(members.status).toBe(200);
    expect(members.body.data).toHaveLength(2);
  });

  test('a task can be fetched through its own project only', async () => {
    const owner = await h.createAccount();
    const p1 = await h.createProject(owner);
    const p2 = await h.createProject(owner);
    const task = await h.createTask(p1, { title: 'Lives in P1', reporter: owner });
    const ok = await h.api().get(`/api/projects/${p1._id}/tasks/${task._id}`).set(h.auth(owner));
    expect(ok.status).toBe(200);
    expect(ok.body.task.title).toBe('Lives in P1');
    const wrong = await h.api().get(`/api/projects/${p2._id}/tasks/${task._id}`).set(h.auth(owner));
    expect(wrong.status).toBe(404);
  });

  test('task list returns assigned tasks newest first with pagination metadata', async () => {
    const owner = await h.createAccount();
    const project = await h.createProject(owner);
    const base = Date.now() - 60000;
    await h.insertTasks(
      project,
      [0, 1, 2].map((i) => ({ title: `T${i}`, reporter: owner, assignee: owner, createdAt: new Date(base + i * 1000) }))
    );
    const res = await h.api().get(`/api/projects/${project._id}/tasks`).set(h.auth(owner));
    expect(res.status).toBe(200);
    expect(res.body.data.map((t) => t.title)).toEqual(['T2', 'T1', 'T0']);
    expect(res.body.pagination).toMatchObject({ page: 1, total: 3 });
  });

  test('task input is validated', async () => {
    const owner = await h.createAccount();
    const project = await h.createProject(owner);
    const res = await h.api().post(`/api/projects/${project._id}/tasks`).set(h.auth(owner)).send({ title: 'Bad', status: 'blocked' });
    expect(res.status).toBe(400);
    const badFilter = await h.api().get(`/api/projects/${project._id}/tasks?status=nope`).set(h.auth(owner));
    expect(badFilter.status).toBe(400);
  });

  test('a task update with the current version succeeds and bumps the version', async () => {
    const owner = await h.createAccount();
    const project = await h.createProject(owner);
    const task = await h.createTask(project, { title: 'Original', reporter: owner });
    const res = await h.api().patch(`/api/projects/${project._id}/tasks/${task._id}`).set(h.auth(owner)).send({ title: 'Renamed', version: 0 });
    expect(res.status).toBe(200);
    expect(res.body.task.title).toBe('Renamed');
    expect(res.body.task.version).toBe(1);
  });

  test('activity feed is available to members', async () => {
    const owner = await h.createAccount();
    const created = await h.api().post('/api/projects').set(h.auth(owner)).send({ name: 'Feed', key: 'FD' });
    const res = await h.api().get(`/api/projects/${created.body.project.id}/activity`).set(h.auth(owner));
    expect(res.status).toBe(200);
    expect(res.body.data[0].action).toBe('project.created');
  });

  test('dashboard endpoint returns the documented shape', async () => {
    const owner = await h.createAccount();
    const project = await h.createProject(owner);
    const res = await h.api().get(`/api/projects/${project._id}/dashboard`).set(h.auth(owner));
    expect(res.status).toBe(200);
    const d = res.body.dashboard;
    expect(Object.keys(d.summary).sort()).toEqual(['completed', 'completionRate', 'dueThisWeek', 'open', 'overdue', 'total']);
    expect(d.completedTrend).toHaveLength(7);
    expect(Object.keys(d.byStatus).sort()).toEqual(['done', 'in_progress', 'in_review', 'todo']);
  });

  test('my tasks lists tasks assigned to me', async () => {
    const me = await h.createAccount();
    const project = await h.createProject(me);
    await h.createTask(project, { title: 'Mine', reporter: me, assignee: me });
    await h.createTask(project, { title: 'Nobody', reporter: me });
    const res = await h.api().get('/api/users/me/tasks').set(h.auth(me));
    expect(res.status).toBe(200);
    expect(res.body.data.map((t) => t.title)).toEqual(['Mine']);
  });
});
