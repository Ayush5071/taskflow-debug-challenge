#!/usr/bin/env node
// Start the API and the Vite dev server together with prefixed output.
const { spawn } = require('child_process');

const npm = process.platform === 'win32' ? 'npm.cmd' : 'npm';
const procs = [
  { name: 'api', color: '\x1b[36m', args: ['run', 'dev', '--workspace', 'server'] },
  { name: 'web', color: '\x1b[35m', args: ['run', 'dev', '--workspace', 'client'] },
];

const children = procs.map(({ name, color, args }) => {
  const child = spawn(npm, args, { cwd: __dirname + '/..', shell: process.platform === 'win32', env: process.env });
  const prefix = `${color}[${name}]\x1b[0m `;
  const pipe = (stream, out) =>
    stream.on('data', (chunk) =>
      chunk
        .toString()
        .split(/\r?\n/)
        .filter(Boolean)
        .forEach((line) => out.write(prefix + line + '\n'))
    );
  pipe(child.stdout, process.stdout);
  pipe(child.stderr, process.stderr);
  child.on('exit', (code) => {
    console.log(`${prefix}exited with code ${code}`);
    shutdown(code || 0);
  });
  return child;
});

let stopping = false;
function shutdown(code) {
  if (stopping) return;
  stopping = true;
  children.forEach((c) => !c.killed && c.kill());
  setTimeout(() => process.exit(code), 300);
}
process.on('SIGINT', () => shutdown(0));
process.on('SIGTERM', () => shutdown(0));
