const h = require('../support/harness');

h.useDatabase();

describe('[ISSUE-06] Pagination consistency', () => {
  test('walking every page returns each task exactly once', async () => {
    const owner = await h.createAccount();
    const project = await h.createProject(owner);
    const sameInstant = new Date(Date.now() - 3600 * 1000);
    const rows = Array.from({ length: 23 }, (_, i) => ({
      title: `Imported ${String(i).padStart(2, '0')}`,
      reporter: owner,
      assignee: i % 4 === 0 ? null : owner,
      createdAt: sameInstant,
    }));
    const inserted = await h.insertTasks(project, rows);

    const first = await h.api().get(`/api/projects/${project._id}/tasks?limit=5&page=1`).set(h.auth(owner));
    expect(first.status).toBe(200);
    expect(first.body.pagination.total).toBe(23);
    expect(first.body.pagination.totalPages).toBe(5);

    const seen = [];
    for (let page = 1; page <= first.body.pagination.totalPages; page += 1) {
      const res = await h.api().get(`/api/projects/${project._id}/tasks?limit=5&page=${page}`).set(h.auth(owner));
      seen.push(...res.body.data.map((t) => t.id));
    }
    expect(seen).toHaveLength(23);
    expect(new Set(seen).size).toBe(23);
    expect([...seen].sort()).toEqual(inserted.map((t) => String(t._id)).sort());
  });
});
