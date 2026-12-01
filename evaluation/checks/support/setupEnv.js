// Deterministic, isolated environment for every evaluation worker.
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'evaluation-only-secret-not-used-anywhere-else';
process.env.JWT_EXPIRES_IN = '2h';
process.env.BCRYPT_ROUNDS = '4';
process.env.CLIENT_ORIGIN = 'http://localhost:5173';
// The app config requires a URI; tests connect explicitly to the in-memory server.
process.env.MONGODB_URI = process.env.TASKFLOW_TEST_MONGO_URI || 'mongodb://127.0.0.1:1/taskflow-eval-unused';
