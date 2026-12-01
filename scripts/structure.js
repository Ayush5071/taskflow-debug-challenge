#!/usr/bin/env node
// `npm run structure` - prints the project folder tree with a short explanation of each item.
// Full guide: docs/STRUCTURE.md
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const SKIP = new Set(['node_modules', '.git', 'dist', 'logs', '.vite', '.github', '.cursor', '.agent']);
const SKIP_FILES = /^(package-lock\.json|\.cursorrules|\.windsurfrules|\.gitignore|\.env)$/;

const NOTES = {
  'AGENTS.md': 'rules for AI assistants (guide mode only)',
  'CLAUDE.md': 'pointer to AGENTS.md for Claude',
  'GEMINI.md': 'pointer to AGENTS.md for Gemini / Antigravity',
  'README.md': 'start here: setup, commands, rules',
  'package.json': 'top-level npm scripts (setup, dev, seed, evaluate…)',
  '.env.example': 'template for your .env settings (npm run setup copies it)',
  'taskflow.variant.json': 'your team package id - do not edit',
  docs: 'documentation',
  'docs/ISSUES.md': 'THE 10 TICKETS TO FIX (symptoms + expected behaviour)',
  'docs/API.md': 'every API endpoint, request and response',
  'docs/DATABASE.md': 'MongoDB collections and fields',
  'docs/FEATURES.md': 'how the product should behave (permissions etc.)',
  'docs/STRUCTURE.md': 'detailed guide to every file',
  scripts: 'helper scripts behind the npm commands',
  'scripts/dev.js': 'runs backend + frontend together (npm run dev)',
  'scripts/setup.js': 'creates .env (npm run setup)',
  'scripts/check-db.js': 'tests the MongoDB connection (npm run check:db)',
  'scripts/structure.js': 'prints this tree (npm run structure)',
  server: 'BACKEND - Node.js + Express + Mongoose (port 5000)',
  'server/src/index.js': 'starts the server: connects MongoDB, then listens',
  'server/src/app.js': 'creates the Express app, mounts routes and middleware',
  'server/src/config': 'settings',
  'server/src/config/env.js': 'reads .env values (port, Mongo URI, JWT settings…)',
  'server/src/config/db.js': 'MongoDB connect / disconnect',
  'server/src/routes': 'URL → handler maps (which middleware runs for which URL)',
  'server/src/routes/authRoutes.js': '/api/auth/* (register, login, me, logout)',
  'server/src/routes/userRoutes.js': '/api/users/me/* (profile, password, my tasks)',
  'server/src/routes/projectRoutes.js': '/api/projects/* (projects, members, tasks, dashboard, activity)',
  'server/src/middleware': 'code that runs before handlers',
  'server/src/middleware/auth.js': 'checks the login token (Bearer JWT)',
  'server/src/middleware/project.js': 'loads the project, checks membership and roles',
  'server/src/middleware/validate.js': 'validates request bodies',
  'server/src/middleware/errorHandler.js': 'turns errors into JSON responses',
  'server/src/controllers': 'request handlers (read req, call services, send res)',
  'server/src/controllers/authController.js': 'register, login, me, logout',
  'server/src/controllers/userController.js': 'profile, password change, my tasks',
  'server/src/controllers/projectController.js': 'projects and members',
  'server/src/controllers/taskController.js': 'task create / get / update / delete',
  'server/src/controllers/dashboardController.js': 'project dashboard',
  'server/src/controllers/activityController.js': 'activity history feed',
  'server/src/services': 'business logic used by controllers',
  'server/src/services/tokenService.js': 'creates and verifies JWT tokens',
  'server/src/services/taskService.js': 'task list (filters, sort, pages), lookups, updates',
  'server/src/services/dashboardService.js': 'dashboard statistics (MongoDB aggregation)',
  'server/src/services/activityService.js': 'records activity entries, computes changes',
  'server/src/models': 'Mongoose schemas = shape of MongoDB documents',
  'server/src/utils/http.js': 'error helpers, id checks, small utilities',
  'server/src/seed': 'demo data loader (npm run seed)',
  client: 'FRONTEND - React + Vite + Tailwind CSS (port 5173)',
  'client/src/main.jsx': 'React entry point',
  'client/src/App.jsx': 'page routes (which URL shows which page)',
  'client/src/pages': 'full pages (login, projects, project tabs, my tasks, profile)',
  'client/src/components': 'reusable UI pieces (table, filters, modal, dashboard…)',
  'client/src/hooks': 'React hooks: login state, data loading, task list state',
  'client/src/services': 'talks to the backend API (fetch) + helpers',
  'client/src/services/api.js': 'fetch wrapper: adds token, handles errors',
  'client/src/services/taskQuery.js': 'builds the task list query string from filters',
  evaluation: 'npm run evaluate - public checks and scorer (DO NOT EDIT)',
};

function show(dir, prefix, rel, depth) {
  const entries = fs
    .readdirSync(dir, { withFileTypes: true })
    .filter((e) => !(e.isDirectory() ? SKIP.has(e.name) : SKIP_FILES.test(e.name)))
    .sort((a, b) => Number(b.isDirectory()) - Number(a.isDirectory()) || a.name.localeCompare(b.name));
  entries.forEach((e, i) => {
    const last = i === entries.length - 1;
    const r = rel ? `${rel}/${e.name}` : e.name;
    const note = NOTES[r] ? `   # ${NOTES[r]}` : '';
    console.log(`${prefix}${last ? '└── ' : '├── '}${e.name}${e.isDirectory() ? '/' : ''}${note}`);
    // do not expand the evaluator internals; keep server/client fully expanded
    if (e.isDirectory() && r !== 'evaluation' && r !== 'client/public' && depth < 4) {
      show(path.join(dir, e.name), prefix + (last ? '    ' : '│   '), r, depth + 1);
    }
  });
}

console.log('TaskFlow/');
show(ROOT, '', '', 0);
console.log('\nRequest flow:  browser → client/src/services → /api/... → routes → middleware → controllers → services → models → MongoDB');
console.log('More detail:   docs/STRUCTURE.md');
