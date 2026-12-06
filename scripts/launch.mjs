import { spawn, execFileSync } from 'node:child_process';
import { mkdirSync, openSync, closeSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const url = 'http://127.0.0.1:4179/dashboard/projects';
async function running() {
  try {
    const response = await fetch('http://127.0.0.1:4179/__vidlanze_health', { signal: AbortSignal.timeout(600) });
    if (!response.ok || (await response.json()).app !== 'vidlanze-workspaces') throw new Error('Puerto ocupado por otra aplicación.');
    return true;
  } catch (error) {
    if (error.message === 'Puerto ocupado por otra aplicación.') throw error;
    return false;
  }
}
try {
  if (!await running()) {
    mkdirSync(resolve(root, '.local'), { recursive: true });
    const log = openSync(resolve(root, '.local/server.log'), 'a');
    const child = spawn(process.execPath, [resolve(root, 'scripts/serve.mjs')], { cwd: root, detached: true, windowsHide: true, stdio: ['ignore', log, log], env: { ...process.env, PORT: '4179' } });
    child.unref(); closeSync(log);
    let ready = false;
    for (let attempt = 0; attempt < 20; attempt++) {
      await new Promise(resolve => setTimeout(resolve, 250));
      if (await running()) { ready = true; break; }
    }
    if (!ready) throw new Error('No se pudo iniciar la aplicación. Consulta .local/server.log.');
  }
  console.log(url);
  if (!process.argv.includes('--no-open')) {
    if (process.platform === 'win32') execFileSync('powershell.exe', ['-NoProfile', '-Command', `Start-Process '${url}'`], { windowsHide: true });
    else if (process.platform === 'darwin') execFileSync('open', [url]);
    else execFileSync('xdg-open', [url]);
  }
} catch (error) { console.error(error.message); process.exitCode = 1; }
