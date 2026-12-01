const path = require('path');

// Load the root-level .env (one level above /server). Missing file is fine.
require('dotenv').config({ path: path.resolve(__dirname, '../../../.env') });

const nodeEnv = process.env.NODE_ENV || 'development';

function required(name, fallbackForDev) {
  const value = process.env[name];
  if (value && value.trim() !== '') return value;
  if (nodeEnv !== 'production' && fallbackForDev !== undefined) return fallbackForDev;
  throw new Error(`Missing required environment variable: ${name}`);
}

const config = {
  nodeEnv,
  isProduction: nodeEnv === 'production',
  port: Number(process.env.PORT) || 5000,
  mongoUri: required('MONGODB_URI', 'mongodb://127.0.0.1:27017/taskflow'),
  jwtSecret: required('JWT_SECRET', 'dev-only-insecure-secret-change-me'),
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '2h',
  // Small allowance for clock drift between machines when validating tokens
  jwtClockTolerance: 30, // seconds
  bcryptRounds: Math.min(Math.max(Number(process.env.BCRYPT_ROUNDS) || 10, 4), 14),
  clientOrigins: (process.env.CLIENT_ORIGIN || 'http://localhost:5173')
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean),
  pagination: {
    defaultLimit: 10,
    maxLimit: 50,
  },
};

module.exports = config;
