import { spawn } from 'node:child_process';

const npmCli = process.env.npm_execpath;
if (npmCli === undefined) {
  console.error(
    '[RideMitra] npm_execpath is unavailable. Start this launcher with npm run dev.',
  );
  process.exit(1);
}

const children = new Set();
let shuttingDown = false;

function runNpm(args, label, { oneShot = false } = {}) {
  const child = spawn(process.execPath, [npmCli, ...args], {
    cwd: process.cwd(),
    env: process.env,
    stdio: 'inherit',
  });
  children.add(child);
  child.once('exit', (code, signal) => {
    children.delete(child);
    if (!shuttingDown && !oneShot) {
      const reason =
        signal === null ? `exit code ${code ?? 1}` : `signal ${signal}`;
      console.error(`[RideMitra] ${label} stopped with ${reason}.`);
      shutdown(code ?? 1);
    }
  });
  return child;
}

function waitForExit(child) {
  return new Promise((resolve) => {
    child.once('exit', (code) => resolve(code ?? 1));
  });
}

function shutdown(exitCode = 0) {
  if (shuttingDown) return;
  shuttingDown = true;
  for (const child of children) {
    child.kill('SIGTERM');
  }
  setTimeout(() => process.exit(exitCode), 750).unref();
}

process.once('SIGINT', () => shutdown(0));
process.once('SIGTERM', () => shutdown(0));

console.log('[RideMitra] Building shared contracts...');
const contracts = runNpm(
  ['run', 'build', '--workspace', '@ridemitra/contracts'],
  'contracts build',
  { oneShot: true },
);
const contractsExitCode = await waitForExit(contracts);
if (contractsExitCode !== 0) {
  process.exit(contractsExitCode);
}

console.log('[RideMitra] Starting API and Expo mobile app...');
runNpm(
  ['run', 'start:dev', '--workspace', '@ridemitra/api'],
  'API',
);
runNpm(
  ['run', 'start', '--workspace', '@ridemitra/mobile'],
  'mobile app',
);
