const config = require('./config/env');
const { connectDatabase } = require('./config/db');
const { createApp } = require('./app');

async function main() {
  try {
    await connectDatabase(config.mongoUri);
    console.log('[db] connected to MongoDB');
  } catch (err) {
    console.error('[db] could not connect to MongoDB at', config.mongoUri.replace(/\/\/[^@]*@/, '//***@'));
    console.error('     Is MongoDB running? See README > MongoDB setup.');
    console.error('    ', err.message);
    process.exit(1);
  }

  const app = createApp();
  const server = app.listen(config.port, () => {
    console.log(`[api] TaskFlow API listening on http://localhost:${config.port}`);
  });

  const shutdown = () => server.close(() => process.exit(0));
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

main();
