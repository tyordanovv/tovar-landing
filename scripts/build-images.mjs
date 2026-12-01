// Generates favicons, app icons and the static map poster (shown when WebGL
// is unavailable) from SVG with sharp. Run with `npm run assets`.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import sharp from 'sharp';

const root = new URL('..', import.meta.url);
const out = (p) => new URL(`public/${p}`, root).pathname;

const mark = (pad = 0, bg = null) => `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="${-pad} ${-pad} ${32 + pad * 2} ${32 + pad * 2}">
  ${bg ? `<rect x="${-pad}" y="${-pad}" width="${32 + pad * 2}" height="${32 + pad * 2}" fill="${bg}"/>` : ''}
  <rect x="1" y="1" width="30" height="30" rx="7.5" fill="#ff6b1a"/>
  <path d="M11 25.5V16a5 5 0 0 1 5-5h6.5" fill="none" stroke="#0a1830" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"/>
  <path d="m19 6.5 4.6 4.5-4.6 4.5" fill="none" stroke="#0a1830" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"/>
</svg>`;

const png = (svg, size, file) => sharp(Buffer.from(svg), { density: 600 }).resize(size, size).png({ compressionLevel: 9 }).toFile(out(file));

await png(mark(), 32, 'favicon-32.png');
await png(mark(2, '#0b4ea2'), 180, 'apple-touch-icon.png');
await png(mark(), 192, 'icon-192.png');
await png(mark(), 512, 'icon-512.png');
await png(mark(9, '#ff6b1a'), 512, 'icon-maskable-512.png');

// Static poster of the dot map, same data and projection as the 3D scene.
const data = JSON.parse(readFileSync(new URL('src/data/europe.json', root), 'utf8'));
const g = data.grid;
const bytes = Buffer.from(g.cells, 'base64');
const W = 1600, S = W / 2, H = Math.round(2 * g.halfH * S);
const px = (x, y) => [((x + 1) * S).toFixed(1), ((g.halfH - y) * S).toFixed(1)];
let dots = '';
for (let r = 0; r < g.rows; r++) {
  for (let c = 0; c < g.cols; c++) {
    const i = r * g.cols + c;
    const v = (bytes[i >> 2] >> ((i & 3) * 2)) & 3;
    if (!v) continue;
    const [X, Y] = px(-1 + c * g.spacing + (r % 2 ? g.spacing / 2 : 0), -g.halfH + r * g.rowH);
    dots += `<circle cx="${X}" cy="${Y}" r="${v === 2 ? 2.9 : 2.4}" fill-opacity="${v === 2 ? 0.95 : 0.45}"/>`;
  }
}
const lane = (pts, stroke, w, extra = '') => `<polyline points="${pts.map(([x, y]) => px(x, y).join(',')).join(' ')}" fill="none" stroke="${stroke}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" ${extra}/>`;
const poster = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
  <g fill="#fff">${dots}</g>
  ${lane(data.lanes['bg-ham'], 'rgba(255,255,255,.55)', 4)}
  ${lane(data.lanes['pl-fr'], 'rgba(255,255,255,.55)', 4)}
  ${lane(data.lanes['bg-de'], 'rgba(255,255,255,.45)', 4, 'stroke-dasharray="10 10"')}
  ${lane(data.lanes['nl-bg'], '#ff6b1a', 6)}
</svg>`;
mkdirSync(new URL('scripts/og/', root), { recursive: true });
writeFileSync(new URL('scripts/og/map.svg', root), poster); // used by scripts/og/og.html
await sharp(Buffer.from(poster)).webp({ quality: 82, alphaQuality: 90 }).toFile(out('map-poster.webp'));
console.log('icons and poster written');
