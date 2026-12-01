const path = require('path');

module.exports = {
  rootDir: path.resolve(__dirname, '..'),
  roots: ['<rootDir>/evaluation/checks/client'],
  testMatch: ['**/*.test.jsx', '**/*.test.js'],
  testEnvironment: 'jsdom',
  setupFilesAfterEnv: ['<rootDir>/evaluation/checks/support/jestDom.js'],
  transform: {
    '\\.[jt]sx?$': [
      'babel-jest',
      {
        babelrc: false,
        configFile: false,
        presets: [
          [require.resolve('@babel/preset-env'), { targets: { node: 'current' } }],
          [require.resolve('@babel/preset-react'), { runtime: 'automatic' }],
        ],
      },
    ],
  },
  moduleNameMapper: {
    '\\.(css|less|svg|png)$': '<rootDir>/evaluation/checks/support/styleStub.js',
  },
  testTimeout: 15000,
};
