/*
 * Test harness shared by the evaluation checks.
 * - Loads the application from the project root (TASKFLOW_ROOT overrides).
 * - Gives every test file its own database on the in-memory MongoDB server.
 * - Provides fixture builders that write directly through the Mongoose models,
 *   so each check only exercises the feature it is about.
 */
const path = require('path');
const crypto = require('crypto');

const ROOT = process.env.TASKFLOW_ROOT ? path.resolve(process.env.TASKFLOW_ROOT) : path.resolve(__dirname, '../../..');
const SERVER_DIR = path.join(ROOT, 'server');

const fromServer = (id) => require(require.resolve(id, { paths: [SERVER_DIR] }));
const mongoose = fromServer('mongoose');
const request = require(require.resolve('supertest', { paths: [SERVER_DIR, __dirname] }));
const jwt = fromServer('jsonwebtoken');

const { createApp } = require(path.join(SERVER_DIR, 'src/app'));
const models = require(path.join(SERVER_DIR, 'src/models'));

const DAY_MS = 24 * 60 * 60 * 1000;
const DEFAULT_PASSWORD = 'Evaluation#Pass1';

let app;
let counter = 0;

function getApp() {
  if (!app) app = createApp();
  return app;
}

function api() {
  return request(getApp());
}

async function connect() {
  const base = process.env.TASKFLOW_TEST_MONGO_URI;
  if (!base) throw new Error('In-memory MongoDB URI missing (globalSetup did not run)');
  const dbName = `tfeval_${crypto.randomBytes(6).toString('hex')}`;
  await mongoose.connect(base.replace(/\/?(\?|$)/, `/${dbName}$1`), { serverSelectionTimeoutMS: 10000 });
  await Promise.all(Object.values(models).map((m) => m.init()));
}

async function reset() {
  const collections = await mongoose.connection.db.collections();
  await Promise.all(collections.map((c) => c.deleteMany({})));
}

async function disconnect() {
  if (mongoose.connection.readyState === 1) await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
}

/** Register jest lifecycle hooks for a test file. */
function useDatabase() {
  beforeAll(connect);
  beforeEach(reset);
  afterAll(disconnect);
}

/* ------------------------------ fixtures ------------------------------ */

async function createUser(overrides = {}) {
  counter += 1;
  const { User } = models;
  const password = overrides.password || DEFAULT_PASSWORD;
  const user = new User({
    name: overrides.name || `Eval User ${counter}`,
    email: overrides.email || `eval.user.${counter}.${crypto.randomBytes(3).toString('hex')}@example.test`,
    title: overrides.title || '',
    avatarColor: overrides.avatarColor || 'indigo',
  });
  await user.setPassword(password);
  await user.save();
  return { user, password, id: String(user._id), email: user.email };
}

async function login(account) {
  const res = await api().post('/api/auth/login').send({ email: account.email, password: account.password });
  if (res.status !== 200 || !res.body.token) {
    throw new Error(`Fixture login failed for ${account.email}: ${res.status} ${JSON.stringify(res.body)}`);
  }
  return res.body.token;
}

/** Create a user and log them in. Returns { user, id, email, password, token }. */
async function createAccount(overrides) {
  const account = await createUser(overrides);
  account.token = await login(account);
  return account;
}

async function createProject(owner, { name, key, members = [] } = {}) {
  counter += 1;
  const { Project } = models;
  return Project.create({
    name: name || `Eval Project ${counter}`,
    key: key || `EV${counter % 1000}`,
    description: 'Evaluation fixture project',
    owner: owner.user._id,
    members: [
      { user: owner.user._id, role: 'admin' },
      ...members.map((m) => ({ user: (m.account || m).user._id, role: m.role || 'member' })),
    ],
  });
}

async function createTask(project, data = {}) {
  const { Task } = models;
  return Task.create({
    project: project._id,
    title: data.title || `Eval task ${(counter += 1)}`,
    description: data.description || '',
    status: data.status || 'todo',
    priority: data.priority || 'medium',
    assignee: data.assignee === undefined ? null : data.assignee && (data.assignee.user?._id || data.assignee._id || data.assignee),
    reporter: (data.reporter.user?._id || data.reporter._id || data.reporter),
    dueDate: data.dueDate === undefined ? null : data.dueDate,
    completedAt: data.completedAt === undefined ? (data.status === 'done' ? new Date() : null) : data.completedAt,
    labels: data.labels || [],
    ...(data.createdAt ? { createdAt: data.createdAt, updatedAt: data.createdAt } : {}),
  });
}

/** Bulk insert many tasks (bypasses per-document timestamps like a data import). */
async function insertTasks(project, rows) {
  const { Task } = models;
  const now = new Date();
  return Task.insertMany(
    rows.map((r) => ({
      project: project._id,
      title: r.title,
      description: r.description || '',
      status: r.status || 'todo',
      priority: r.priority || 'medium',
      assignee: r.assignee ? r.assignee.user?._id || r.assignee : null,
      reporter: r.reporter.user?._id || r.reporter,
      dueDate: r.dueDate === undefined ? null : r.dueDate,
      completedAt: r.completedAt === undefined ? null : r.completedAt,
      labels: r.labels || [],
      createdAt: r.createdAt || now,
      updatedAt: r.createdAt || now,
    })),
    { timestamps: false }
  );
}

const auth = (account) => ({ Authorization: `Bearer ${account.token || account}` });

/** Re-sign a real token with a different expiry (keeps whatever payload the app uses). */
function withExpiry(token, expUnixSeconds) {
  const payload = jwt.decode(token);
  const copy = { ...payload, exp: expUnixSeconds };
  return jwt.sign(copy, process.env.JWT_SECRET, { algorithm: 'HS256' });
}

const nowSec = () => Math.floor(Date.now() / 1000);
const daysFromNow = (d) => new Date(Date.now() + d * DAY_MS);
const utcDayKey = (date) => date.toISOString().slice(0, 10);
const startOfUtcDay = (date) => new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));

module.exports = {
  ROOT,
  DAY_MS,
  models,
  mongoose,
  api,
  useDatabase,
  createUser,
  createAccount,
  login,
  createProject,
  createTask,
  insertTasks,
  auth,
  withExpiry,
  nowSec,
  daysFromNow,
  utcDayKey,
  startOfUtcDay,
};
