import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const electronBin = require('electron');

// Strip ELECTRON_RUN_AS_NODE if inherited from an IDE/editor shell so Electron always launches its GUI window
const env = { ...process.env };
delete env.ELECTRON_RUN_AS_NODE;

console.log('[launch-electron] Pornire Brănești: Zile Supraviețuite...');
const child = spawn(electronBin, ['.'], {
  cwd: process.cwd(),
  env,
  stdio: 'inherit',
  windowsHide: false,
});

child.on('exit', (code) => {
  process.exit(code ?? 0);
});
