// Writes generator output ({slug: {html, css, img, svg, png, warn}}) into src/sections + src/styles/sections.
// usage: node tools/write-gen.mjs <output.json> [--force]
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const [file, flag] = process.argv.slice(2);
let txt = readFileSync(file, 'utf8').trim();
// tool dumps may wrap the JSON; take the outermost object
txt = txt.slice(txt.indexOf('{'), txt.lastIndexOf('}') + 1);
const data = JSON.parse(txt);
const index = resolve(root, 'src/styles/sections/index.css');
let idx = readFileSync(index, 'utf8');

for (const [slug, r] of Object.entries(data)) {
  if (slug.startsWith("_") || typeof r !== "object") continue;
  const h = resolve(root, 'src/sections', slug + '.html');
  const c = resolve(root, 'src/styles/sections', slug + '.css');
  if (existsSync(h) && flag !== '--force') { console.log('skip (exists)', slug); continue; }
  writeFileSync(h, r.html);
  writeFileSync(c, r.css);
  if (!idx.includes(`'./${slug}.css'`)) idx += `@import './${slug}.css';\n`;
  console.log(`\n## ${slug}`);
  console.log('img:', r.img.map((x) => x.slice(0, 16) + x.slice(x.lastIndexOf('.'))).join(' '));
  console.log('svg:', r.svg.map((x) => `${x.file}=${x.id}`).join(' '));
  if (r.png?.length) console.log('png:', r.png.map((x) => `${x.file}=${x.id}`).join(' '));
  if (r.warn?.length) console.log('warn:', JSON.stringify(r.warn));
}
writeFileSync(index, idx);
