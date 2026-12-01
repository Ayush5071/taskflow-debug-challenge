module.exports = async function globalTeardown() {
  const server = globalThis.__TASKFLOW_MONGO__;
  if (server) await server.stop({ doCleanup: true, force: true });
};
