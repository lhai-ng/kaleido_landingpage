// Writes an asset dump ({files: {relPath: {svg?: string, b64?: string}}}) into public/assets.
// usage: node tools/write-assets.mjs <dump.json>
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..', 'public', 'assets');
let txt = readFileSync(process.argv[2], 'utf8').trim();
txt = txt.slice(txt.indexOf('{'), txt.lastIndexOf('}') + 1);
const { files, missing = [] } = JSON.parse(txt);
for (const [rel, v] of Object.entries(files)) {
  const out = resolve(root, rel);
  mkdirSync(dirname(out), { recursive: true });
  const buf = v.svg != null ? Buffer.from(v.svg, 'utf8') : Buffer.from(v.b64, 'base64');
  writeFileSync(out, buf);
  console.log('ok ', rel, buf.length + 'B');
}
for (const m of missing) console.log('MISSING', m);
