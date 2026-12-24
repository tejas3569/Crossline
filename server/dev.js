import { spawn } from 'node:child_process';

function run(cmd, args, label) {
  const child = spawn(cmd, args, {
    stdio: 'inherit',
    env: { ...process.env },
  });
  child.on('exit', (code) => {
    if (code !== 0 && code !== null) {
      console.error(`[${label}] exited with code ${code}`);
    }
  });
  return child;
}

const server = run(process.execPath, ['server/index.js'], 'server');
const vite = run('npx', ['vite', '--port', '5173', '--host'], 'vite');

const shutdown = () => {
  server.kill('SIGTERM');
  vite.kill('SIGTERM');
  process.exit(0);
};

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
