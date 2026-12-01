#!/usr/bin/env node
// `npm run check:db` - checks that MongoDB is running and reachable using MONGODB_URI from .env.
const path = require('path');

const serverDir = path.resolve(__dirname, '..', 'server');
const mongoose = require(require.resolve('mongoose', { paths: [serverDir] }));
const config = require(path.join(serverDir, 'src', 'config', 'env'));

const shown = config.mongoUri.replace(/\/\/[^@]*@/, '//***@');
console.log(`Checking MongoDB at ${shown} …`);

mongoose
  .connect(config.mongoUri, { serverSelectionTimeoutMS: 5000 })
  .then(async (conn) => {
    const info = await conn.connection.db.admin().serverInfo();
    console.log(`✔ MongoDB is running (version ${info.version}). Database: "${conn.connection.name}"`);
    console.log('  Next: npm run seed');
    await mongoose.disconnect();
  })
  .catch((err) => {
    console.error('✘ Could not connect to MongoDB.');
    console.error(`  Reason: ${err.message}`);
    console.error('  Fixes:');
    console.error('   - Windows: open "Services", find "MongoDB Server (MongoDB)" and click Start');
    console.error('              (or in an Administrator terminal: net start MongoDB)');
    console.error('   - macOS:   brew services start mongodb-community');
    console.error('   - Linux:   sudo systemctl start mongod');
    console.error('   - Check MONGODB_URI in your .env file (default mongodb://127.0.0.1:27017/taskflow)');
    console.error('  See README section "Install and start MongoDB".');
    process.exit(1);
  });
