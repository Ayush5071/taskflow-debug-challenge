/*
 * Provides a throw-away MongoDB for the evaluation run. Works on any laptop by
 * trying, in order:
 *   1. mongodb-memory-server (downloads a MongoDB binary once, then cached)
 *   2. a MongoDB binary already installed on this computer (started temporarily)
 *   3. the MongoDB server you already run for the app (MONGODB_URI in .env or 127.0.0.1:27017)
 *      -> each test file then uses its own temporary database named "tfeval_<random>",
 *         which is deleted afterwards. Your "taskflow" data is never read or changed.
 */
const fs = require('fs');
const path = require('path');
const { MongoMemoryServer } = require('mongodb-memory-server');

const ROOT = process.env.TASKFLOW_ROOT ? path.resolve(process.env.TASKFLOW_ROOT) : path.resolve(__dirname, '../../..');

function findInstalledMongod() {
  if (process.env.MONGOMS_SYSTEM_BINARY && fs.existsSync(process.env.MONGOMS_SYSTEM_BINARY)) return process.env.MONGOMS_SYSTEM_BINARY;
  const candidates = [];
  if (process.platform === 'win32') {
    const base = path.join(process.env.ProgramFiles || 'C:\\Program Files', 'MongoDB', 'Server');
    if (fs.existsSync(base)) {
      for (const v of fs.readdirSync(base).sort().reverse()) candidates.push(path.join(base, v, 'bin', 'mongod.exe'));
    }
  } else {
    candidates.push('/opt/homebrew/bin/mongod', '/usr/local/bin/mongod', '/usr/bin/mongod', '/snap/bin/mongod');
  }
  return candidates.find((p) => fs.existsSync(p)) || null;
}

function localServerBase() {
  let uri = 'mongodb://127.0.0.1:27017/';
  try {
    const env = fs.readFileSync(path.join(ROOT, '.env'), 'utf8');
    const m = env.match(/^MONGODB_URI=(.+)$/m);
    if (m) uri = m[1].trim();
  } catch {
    /* no .env */
  }
  // keep scheme/credentials/host/options, drop the database name
  const match = uri.match(/^(mongodb(?:\+srv)?:\/\/[^/?]+)(?:\/[^?]*)?(\?.*)?$/);
  return match ? `${match[1]}/${match[2] || ''}` : 'mongodb://127.0.0.1:27017/';
}

async function canReach(uri) {
  const mongoose = require(require.resolve('mongoose', { paths: [path.join(ROOT, 'server'), __dirname] }));
  const conn = mongoose.createConnection(uri, { serverSelectionTimeoutMS: 4000 });
  try {
    await conn.asPromise();
    await conn.db.admin().ping();
    return true;
  } catch {
    return false;
  } finally {
    await conn.close().catch(() => {});
  }
}

module.exports = async function globalSetup() {
  const errors = [];
  let uri = null;
  let mode = null;

  try {
    const server = await MongoMemoryServer.create();
    globalThis.__TASKFLOW_MONGO__ = server;
    uri = server.getUri();
    mode = 'memory-server';
  } catch (err) {
    errors.push(`in-memory MongoDB download/start failed: ${err.message}`);
  }

  if (!uri) {
    const binary = findInstalledMongod();
    if (binary) {
      try {
        const server = await MongoMemoryServer.create({ binary: { systemBinary: binary } });
        globalThis.__TASKFLOW_MONGO__ = server;
        uri = server.getUri();
        mode = `installed mongod (${binary})`;
      } catch (err) {
        errors.push(`installed mongod could not start: ${err.message}`);
      }
    }
  }

  if (!uri) {
    const base = localServerBase();
    if (await canReach(base)) {
      uri = base;
      mode = 'your running MongoDB (temporary tfeval_* databases)';
    } else {
      errors.push(`no running MongoDB reachable at ${base.replace(/\/\/[^@]*@/, '//***@')}`);
    }
  }

  if (!uri) {
    throw new Error(
      `Could not get a test database.\n  - ${errors.join('\n  - ')}\n` +
        'Fix: connect to the internet once, OR install MongoDB and start it (see README), then run again.'
    );
  }

  process.env.TASKFLOW_TEST_MONGO_URI = uri;
  process.env.TASKFLOW_TEST_DB_MODE = mode;
};
