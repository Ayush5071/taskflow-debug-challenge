/*
 * Seed the development database with demo users, projects, tasks and activity.
 *
 *   npm run seed            (from the project root)
 *
 * Safety: only runs against a database whose name contains "taskflow", refuses
 * to run with NODE_ENV=production, and only clears TaskFlow's own collections.
 */
const path = require('path');
const fs = require('fs');
const mongoose = require('mongoose');
const config = require('../config/env');
const { connectDatabase, disconnectDatabase } = require('../config/db');
const { User, Project, Task, Activity } = require('../models');

const DAY_MS = 24 * 60 * 60 * 1000;

function loadSeedData() {
  const file = path.join(__dirname, 'seed-data.json');
  return JSON.parse(fs.readFileSync(file, 'utf8'));
}

function assertSafeTarget(uri) {
  if (config.isProduction) throw new Error('Refusing to seed with NODE_ENV=production');
  const dbName = new URL(uri.replace(/^mongodb(\+srv)?:/, 'http:')).pathname.replace(/^\//, '');
  if (!/taskflow/i.test(dbName) && !process.argv.includes('--force')) {
    throw new Error(`Refusing to seed database "${dbName || '(default)'}" - name must contain "taskflow" (or pass --force)`);
  }
  return dbName;
}

async function seed() {
  const data = loadSeedData();
  const dbName = assertSafeTarget(config.mongoUri);
  await connectDatabase(config.mongoUri);
  console.log(`[seed] connected - database "${dbName}" (variant ${data.variant})`);

  await Promise.all([User.deleteMany({}), Project.deleteMany({}), Task.deleteMany({}), Activity.deleteMany({})]);

  const now = Date.now();
  const userByKey = new Map();
  for (const u of data.users) {
    const user = new User({ name: u.name, email: u.email, title: u.title, bio: u.bio || '', avatarColor: u.avatarColor });
    await user.setPassword(data.password);
    await user.save();
    userByKey.set(u.key, user);
  }

  const projectByKey = new Map();
  for (const p of data.projects) {
    const project = await Project.create({
      name: p.name,
      key: p.key,
      description: p.description,
      color: p.color,
      owner: userByKey.get(p.owner)._id,
      members: p.members.map((m) => ({
        user: userByKey.get(m.user)._id,
        role: m.role,
        joinedAt: new Date(now - (m.joinedDaysAgo || 30) * DAY_MS),
      })),
    });
    projectByKey.set(p.key, project);
    await Activity.create({ project: project._id, actor: project.owner, action: 'project.created' });
  }

  // Bulk insert, like a CSV import from another tool.
  const docs = data.tasks.map((t) => ({
    project: projectByKey.get(t.project)._id,
    title: t.title,
    description: t.description || '',
    status: t.status,
    priority: t.priority,
    assignee: t.assignee ? userByKey.get(t.assignee)._id : null,
    reporter: userByKey.get(t.reporter)._id,
    dueDate: t.dueInDays === null || t.dueInDays === undefined ? null : new Date(now + t.dueInDays * DAY_MS),
    completedAt: t.status === 'done' ? new Date(now - (t.completedDaysAgo || 0) * DAY_MS) : null,
    labels: t.labels || [],
  }));
  const tasks = await Task.insertMany(docs);

  await Activity.insertMany(
    tasks.map((task) => ({
      project: task.project,
      task: task._id,
      taskTitle: task.title,
      actor: task.reporter,
      action: 'task.created',
    }))
  );

  console.log(`[seed] ${userByKey.size} users, ${projectByKey.size} projects, ${tasks.length} tasks`);
  console.log('[seed] demo accounts (disposable password: %s)', data.password);
  for (const u of data.users.filter((x) => x.demo)) console.log(`        ${u.email.padEnd(28)} ${u.demo}`);
}

seed()
  .then(() => disconnectDatabase())
  .catch(async (err) => {
    console.error('[seed] failed:', err.message);
    if (mongoose.connection.readyState) await disconnectDatabase();
    process.exit(1);
  });
