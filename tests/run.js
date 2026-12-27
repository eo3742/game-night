// runs every test: `node tests/run.js`. The Firebase rules test needs `npm install` first and is skipped without it.
const { spawnSync } = require('child_process'), fs = require('fs'), path = require('path');
let bad = 0;
for (const f of fs.readdirSync(__dirname).filter(f => f.endsWith('.test.js')).sort()) {
  if (f === 'security.test.js') try { require.resolve('targaryen'); } catch { console.log('skipped', f, '(run npm install to include it)'); continue; }
  const r = spawnSync(process.execPath, [path.join(__dirname, f)], { encoding: 'utf8' });
  if (r.status) { bad++; console.log('FAILED', f, '\n' + r.stderr); } else console.log('passed', f, '-', r.stdout.trim().split('\n').pop().slice(0, 100));
}
process.exit(bad ? 1 : 0);
