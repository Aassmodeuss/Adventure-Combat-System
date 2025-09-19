import fs from 'node:fs';
import path from 'node:path';
import url from 'node:url';

const __dirname = path.dirname(url.fileURLToPath(import.meta.url));
const testsDir = __dirname;

const files = fs
  .readdirSync(testsDir)
  .filter((f) => f.endsWith('.test.mjs'))
  .map((f) => path.resolve(testsDir, f));

let failed = 0;

for (const file of files) {
  try {
    console.log(`\nRunning: ${path.basename(file)}`);
    await import(url.pathToFileURL(file));
    console.log('PASS');
  } catch (e) {
    failed += 1;
    console.error('FAIL', e?.stack || e);
  }
}

if (failed > 0) {
  process.exitCode = 1;
}
