import { execSync, spawn } from 'node:child_process';
import path from 'node:path';

const mode = process.argv[2] === 'start' ? 'start' : 'dev';
const isWin = process.platform === 'win32';
const rootDir = path.resolve(import.meta.dirname, '..');

const services = [
  { name: 'backend', cwd: path.join(rootDir, 'backend') },
  { name: 'frontend', cwd: path.join(rootDir, 'frontend') },
];

const children = services.map((svc) => {
  const cmd = isWin ? 'cmd.exe' : 'npm';
  const args = isWin ? ['/d', '/s', '/c', `npm run ${mode}`] : ['run', mode];

  const child = spawn(cmd, args, {
    cwd: svc.cwd,
    stdio: ['inherit', 'pipe', 'pipe'],
    windowsHide: true,
  });

  const pipeLines = (stream, isErr) => {
    stream.on('data', (chunk) => {
      const lines = String(chunk).split(/\r?\n/);
      for (const line of lines) {
        if (!line) continue;
        const out = isErr ? process.stderr : process.stdout;
        out.write(`[${svc.name}] ${line}\n`);
      }
    });
  };

  pipeLines(child.stdout, false);
  pipeLines(child.stderr, true);

  child.on('exit', (code) => {
    if (code !== 0 && code !== null) {
      console.error(`[${svc.name}] exited with code ${code}`);
    }
  });

  return child;
});

let shuttingDown = false;
const shutdown = (signal) => {
  if (shuttingDown) return;
  shuttingDown = true;

  for (const child of children) {
    if (!child.pid || child.killed) continue;
    try {
      if (isWin) {
        execSync(`taskkill /pid ${child.pid} /T /F`, { stdio: 'ignore' });
      } else {
        child.kill(signal);
      }
    } catch {
      // Process may already have exited cleanly
    }
  }
  process.exit(0);
};

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
