const path = require('path');

module.exports = {
  rootDir: path.resolve(__dirname, '..'),
  roots: ['<rootDir>/evaluation/checks/server'],
  testMatch: ['**/*.test.js'],
  testEnvironment: 'node',
  globalSetup: '<rootDir>/evaluation/checks/support/globalSetup.js',
  globalTeardown: '<rootDir>/evaluation/checks/support/globalTeardown.js',
  setupFiles: ['<rootDir>/evaluation/checks/support/setupEnv.js'],
  transform: {},
  testTimeout: 30000,
  modulePathIgnorePatterns: ['<rootDir>/client', '<rootDir>/logs'],
};
