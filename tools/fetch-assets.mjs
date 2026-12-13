// Downloads Figma MCP asset URLs into public/assets.
// Usage: node tools/fetch-assets.mjs <relPath> <url> [<relPath> <url> ...]
//   relPath is relative to public/assets, e.g. img/1c3bcb9d736f4285.png or hero/k3.svg
import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';

const root = resolve(import.meta.dirname, '..', 'public', 'assets');
const args = process.argv.slice(2);
if (args.length % 2) throw new Error('expected pairs of <relPath> <url>');

const jobs = [];
for (let i = 0; i < args.length; i += 2) {
  const [rel, url] = [args[i], args[i + 1]];
  jobs.push((async () => {
    const res = await fetch(url);
    if (!res.ok) throw new Error(`${rel}: HTTP ${res.status}`);
    const out = resolve(root, rel);
    await mkdir(dirname(out), { recursive: true });
    const buf = Buffer.from(await res.arrayBuffer());
    await writeFile(out, buf);
    return `${rel} ${buf.length}B`;
  })());
}
const results = await Promise.allSettled(jobs);
for (const r of results) console.log(r.status === 'fulfilled' ? 'ok  ' + r.value : 'ERR ' + r.reason.message);
