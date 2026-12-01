#!/usr/bin/env node
/*
 * `npm run setup` - one-time project setup.
 *   - creates .env from .env.example with a random JWT secret (never overwrites your settings)
 *   - saves your TEAM_ID (asked interactively, or: npm run setup -- --team team03)
 */
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const readline = require('readline');

const root = path.resolve(__dirname, '..');
const envFile = path.join(root, '.env');
const example = path.join(root, '.env.example');

function argTeam() {
  const i = process.argv.indexOf('--team');
  if (i >= 0) return process.argv[i + 1];
  const eq = process.argv.find((a) => a.startsWith('--team='));
  return eq ? eq.slice(7) : null;
}

const clean = (t) => String(t || '').trim().replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 40);

function ask(question) {
  return new Promise((resolve) => {
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
    rl.question(question, (answer) => {
      rl.close();
      resolve(answer);
    });
  });
}

async function main() {
  let content;
  if (fs.existsSync(envFile)) {
    content = fs.readFileSync(envFile, 'utf8');
    console.log('✔ .env already exists - keeping your settings.');
  } else {
    content = fs.readFileSync(example, 'utf8').replace(/^JWT_SECRET=.*$/m, `JWT_SECRET=${crypto.randomBytes(48).toString('hex')}`);
    console.log('✔ Created .env with a random JWT_SECRET.');
  }

  const current = clean((content.match(/^TEAM_ID=(.*)$/m) || [])[1]);
  let team = clean(argTeam());
  if (!team && !current && process.stdin.isTTY) {
    team = clean(await ask('Enter your team id (given by the organizers, e.g. team03): '));
  }
  if (team) {
    content = /^TEAM_ID=.*$/m.test(content) ? content.replace(/^TEAM_ID=.*$/m, `TEAM_ID=${team}`) : `${content.trimEnd()}\n\nTEAM_ID=${team}\n`;
    console.log(`✔ Team id saved: ${team}`);
  } else if (current) {
    console.log(`✔ Team id: ${current}`);
  } else {
    console.log('! No team id saved yet. Run: npm run setup -- --team <your team id>');
  }

  fs.writeFileSync(envFile, content);
  console.log('  MongoDB address: mongodb://127.0.0.1:27017/taskflow (change MONGODB_URI in .env if needed)');
  console.log('  Next: npm run check:db');
}

main();
