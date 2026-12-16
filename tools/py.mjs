// Runs a Python tool with whichever Python this computer has: `python3` (macOS, Linux), `python` or `py` (Windows).
// Usage: node tools/py.mjs tools/build_search_index.py
import { spawnSync } from 'node:child_process';

const args = process.argv.slice(2);
for (const cmd of ['python3', 'python', 'py']) {
  const r = spawnSync(cmd, args, { stdio: 'inherit', shell: process.platform === 'win32' });
  if (r.error?.code === 'ENOENT' || (process.platform === 'win32' && r.status === 9009)) continue;
  process.exit(r.status ?? 1);
}
console.error('Python 3 was not found. Install it from https://www.python.org/downloads/ and try again.');
process.exit(1);
