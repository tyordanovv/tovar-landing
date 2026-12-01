// Copies a built site and rewrites root-absolute URLs ("/assets/…", "/favicon.svg")
// into relative ones, so the copy works from any sub-path (a preview host, a
// file share, a CDN folder). Production deploys should use `npm run build`.
//
//   node scripts/make-relative.mjs dist dist-preview
import { cpSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, sep } from 'node:path';

const [src = 'dist', out = 'dist-preview'] = process.argv.slice(2);
rmSync(out, { recursive: true, force: true });
cpSync(src, out, { recursive: true });

const files = [];
const walk = (dir) => readdirSync(dir).forEach((f) => { const p = join(dir, f); statSync(p).isDirectory() ? walk(p) : files.push(p); });
walk(out);

for (const file of files) {
  const rel = relative(out, dirname(file)).split(sep).filter(Boolean);
  const up = rel.length ? '../'.repeat(rel.length) : './';
  let text;
  if (file.endsWith('.html')) {
    text = readFileSync(file, 'utf8')
      // links to the home page, with or without a fragment
      .replace(/(href|src)="\/(#[^"]*)?"/g, (_, a, frag = '') => `${a}="${up}index.html${frag}"`)
      // other root-absolute attributes (but not protocol-relative //)
      .replace(/(href|src|srcset)="\/(?!\/)([^"]*)"/g, (_, a, p) => `${a}="${up}${p}"`)
      // url() in inline styles
      .replace(/url\((["']?)\/(?!\/)/g, (_, q) => `url(${q}${up}`);
  } else if (file.endsWith('.css')) {
    text = readFileSync(file, 'utf8').replace(/url\((["']?)\/(?!\/)/g, (_, q) => `url(${q}${up}`);
  } else if (file.endsWith('.js')) {
    // Vite's preload helper prefixes chunk paths with "/": resolve them against the page instead.
    text = readFileSync(file, 'utf8').replace(/return\s*(["'`])\/\1\s*\+\s*(\w+)/g, 'return new URL($2, document.baseURI).href');
  } else continue;
  writeFileSync(file, text);
}
console.log(`relative copy written to ${out}/ (${files.length} files)`);
