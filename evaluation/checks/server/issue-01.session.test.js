const h = require('../support/harness');

h.useDatabase();

describe('[ISSUE-01] Authentication and session handling', () => {
  test('a token stops working after the user signs out', async () => {
    const acc = await h.createAccount();
    const before = await h.api().get('/api/auth/me').set(h.auth(acc));
    expect(before.status).toBe(200);

    const out = await h.api().post('/api/auth/logout').set(h.auth(acc));
    expect(out.status).toBe(204);

    const after = await h.api().get('/api/auth/me').set(h.auth(acc));
    expect(after.status).toBe(401);
  });

  test('an expired token is rejected', async () => {
    const acc = await h.createAccount();
    const expired = h.withExpiry(acc.token, h.nowSec() - 2 * 60 * 60);
    const res = await h.api().get('/api/auth/me').set(h.auth(expired));
    expect(res.status).toBe(401);
  });
});
