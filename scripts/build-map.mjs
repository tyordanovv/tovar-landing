// Generates src/data/europe.json: a dot-matrix of Europe's land in an
// equal-area projection, freight hubs, the motorway corridor network,
// sample truck lanes and a deterministic field of sample freight offers.
//
// Run with `npm run assets` (only needed when you change this file).
// Land data: Natural Earth 1:50m via the `world-atlas` package (public domain).

import { readFileSync, writeFileSync } from 'node:fs';
import { feature } from 'topojson-client';
import { geoAzimuthalEqualArea, geoContains } from 'd3-geo';

const root = new URL('..', import.meta.url);
const topo = JSON.parse(readFileSync(new URL('node_modules/world-atlas/land-50m.json', root), 'utf8'));
const land = feature(topo, topo.objects.land);

// Lambert azimuthal equal-area, centred on Europe (the projection behind EPSG:3035).
const proj = geoAzimuthalEqualArea().rotate([-11, -51]).scale(1).translate([0, 0]);

// Frame: Atlantic coast of Portugal to the Black Sea, Sicily to southern Scandinavia.
const frame = { west: -11.5, east: 33.5, south: 35.2, north: 61.5 };
let xmin = Infinity, xmax = -Infinity, ymin = Infinity, ymax = -Infinity;
for (let i = 0; i <= 40; i++) {
  const t = i / 40;
  for (const [lon, lat] of [
    [frame.west + t * (frame.east - frame.west), frame.south],
    [frame.west + t * (frame.east - frame.west), frame.north],
    [frame.west, frame.south + t * (frame.north - frame.south)],
    [frame.east, frame.south + t * (frame.north - frame.south)],
  ]) {
    const [x, y] = proj([lon, lat]);
    xmin = Math.min(xmin, x); xmax = Math.max(xmax, x);
    ymin = Math.min(ymin, y); ymax = Math.max(ymax, y);
  }
}
// Trim the curved overshoot a little so the frame hugs the land.
const padX = (xmax - xmin) * 0.035, padY = (ymax - ymin) * 0.03;
xmin += padX; xmax -= padX; ymin += padY; ymax -= padY;

const k = 2 / (xmax - xmin);                 // map is 2 units wide
const halfH = ((ymax - ymin) * k) / 2;
const cx = (xmin + xmax) / 2, cy = (ymin + ymax) / 2;

/** lon/lat -> map units (x east, y north), centred on 0,0 */
const toMap = (lon, lat) => {
  const [x, y] = proj([lon, lat]);
  return [+((x - cx) * k).toFixed(4), +(-(y - cy) * k).toFixed(4)];
};
const fromMap = (mx, my) => proj.invert([mx / k + cx, -my / k + cy]);

// ---------------------------------------------------------------- land grid
const spacing = 0.0118;
const rowH = spacing * Math.sqrt(3) / 2;
const cols = Math.floor(2 / spacing) + 1;
const rows = Math.floor((2 * halfH) / rowH) + 1;
const cellXY = (c, r) => [-1 + c * spacing + (r % 2 ? spacing / 2 : 0), -halfH + r * rowH];

const isLand = new Uint8Array(cols * rows);
for (let r = 0; r < rows; r++) {
  for (let c = 0; c < cols; c++) {
    const [x, y] = cellXY(c, r);
    const ll = fromMap(x, y);
    if (ll && geoContains(land, ll)) isLand[r * cols + c] = 1;
  }
}
const landAt = (c, r) => c >= 0 && r >= 0 && c < cols && r < rows && isLand[r * cols + c] === 1;
const neighbours = (c, r) => {
  const o = r % 2 ? 0 : -1; // hex offset rows
  return [[c - 1, r], [c + 1, r], [c + o, r - 1], [c + o + 1, r - 1], [c + o, r + 1], [c + o + 1, r + 1]];
};

// 2 bits per cell: 0 sea, 1 land, 2 coast. Packed 4 cells per byte, base64.
const packed = new Uint8Array(Math.ceil((cols * rows) / 4));
const landCells = [];
let landCount = 0, coastCount = 0;
for (let r = 0; r < rows; r++) {
  for (let c = 0; c < cols; c++) {
    if (!landAt(c, r)) continue;
    const coast = neighbours(c, r).some(([nc, nr]) => !landAt(nc, nr));
    const v = coast ? 2 : 1;
    const i = r * cols + c;
    packed[i >> 2] |= v << ((i & 3) * 2);
    landCells.push(cellXY(c, r));
    landCount++; if (coast) coastCount++;
  }
}

// ------------------------------------------------------------------ cities
// [id, name, country, lon, lat, rank]  rank 1 = major freight hub
const CITY_LIST = [
  ['rtm', 'Rotterdam', 'NL', 4.48, 51.92, 1], ['anr', 'Antwerp', 'BE', 4.40, 51.22, 1],
  ['tlb', 'Tilburg', 'NL', 5.09, 51.56, 3], ['vnl', 'Venlo', 'NL', 6.17, 51.37, 3],
  ['dui', 'Duisburg', 'DE', 6.76, 51.43, 2], ['cgn', 'Cologne', 'DE', 6.96, 50.94, 2],
  ['ham', 'Hamburg', 'DE', 9.99, 53.55, 1], ['bre', 'Bremen', 'DE', 8.80, 53.08, 3],
  ['han', 'Hanover', 'DE', 9.73, 52.37, 2], ['ber', 'Berlin', 'DE', 13.40, 52.52, 1],
  ['lej', 'Leipzig', 'DE', 12.37, 51.34, 2], ['drs', 'Dresden', 'DE', 13.74, 51.05, 3],
  ['fra', 'Frankfurt', 'DE', 8.68, 50.11, 1], ['nue', 'Nuremberg', 'DE', 11.08, 49.45, 2],
  ['muc', 'Munich', 'DE', 11.58, 48.14, 1], ['stu', 'Stuttgart', 'DE', 9.18, 48.78, 2],
  ['par', 'Paris', 'FR', 2.35, 48.86, 1], ['lil', 'Lille', 'FR', 3.06, 50.63, 3],
  ['lyo', 'Lyon', 'FR', 4.84, 45.76, 1], ['mrs', 'Marseille', 'FR', 5.37, 43.30, 2],
  ['bod', 'Bordeaux', 'FR', -0.58, 44.84, 3], ['sxb', 'Strasbourg', 'FR', 7.75, 48.57, 3],
  ['bcn', 'Barcelona', 'ES', 2.17, 41.39, 1], ['mad', 'Madrid', 'ES', -3.70, 40.42, 1],
  ['vlc', 'Valencia', 'ES', -0.38, 39.47, 3], ['lis', 'Lisbon', 'PT', -9.14, 38.72, 3],
  ['mil', 'Milan', 'IT', 9.19, 45.46, 1], ['vrn', 'Verona', 'IT', 10.99, 45.44, 3],
  ['blq', 'Bologna', 'IT', 11.34, 44.49, 3], ['rom', 'Rome', 'IT', 12.50, 41.90, 2],
  ['zrh', 'Zurich', 'CH', 8.54, 47.37, 3], ['vie', 'Vienna', 'AT', 16.37, 48.21, 1],
  ['lnz', 'Linz', 'AT', 14.29, 48.31, 3], ['prg', 'Prague', 'CZ', 14.42, 50.08, 2],
  ['brq', 'Brno', 'CZ', 16.61, 49.20, 3], ['bts', 'Bratislava', 'SK', 17.11, 48.15, 3],
  ['bud', 'Budapest', 'HU', 19.04, 47.50, 1], ['poz', 'Poznań', 'PL', 16.93, 52.41, 2],
  ['waw', 'Warsaw', 'PL', 21.01, 52.23, 1], ['wro', 'Wrocław', 'PL', 17.04, 51.11, 3],
  ['ktw', 'Katowice', 'PL', 19.02, 50.26, 3], ['gdn', 'Gdańsk', 'PL', 18.65, 54.35, 3],
  ['kun', 'Kaunas', 'LT', 23.90, 54.90, 3], ['rix', 'Riga', 'LV', 24.11, 56.95, 3],
  ['cph', 'Copenhagen', 'DK', 12.57, 55.68, 2], ['got', 'Gothenburg', 'SE', 11.97, 57.71, 3],
  ['zag', 'Zagreb', 'HR', 15.98, 45.81, 3], ['lju', 'Ljubljana', 'SI', 14.51, 46.06, 3],
  ['beg', 'Belgrade', 'RS', 20.46, 44.79, 2], ['buh', 'Bucharest', 'RO', 26.10, 44.43, 1],
  ['clj', 'Cluj-Napoca', 'RO', 23.59, 46.77, 3], ['tsr', 'Timișoara', 'RO', 21.23, 45.75, 3],
  ['sof', 'Sofia', 'BG', 23.32, 42.70, 1], ['pdv', 'Plovdiv', 'BG', 24.75, 42.15, 3],
  ['bou', 'Burgas', 'BG', 27.47, 42.50, 2], ['var', 'Varna', 'BG', 27.91, 43.21, 3],
  ['skg', 'Thessaloniki', 'GR', 22.94, 40.64, 3], ['ist', 'Istanbul', 'TR', 28.98, 41.01, 2],
  ['lon', 'London', 'GB', -0.13, 51.51, 2], ['bhx', 'Birmingham', 'GB', -1.89, 52.49, 3],
  ['lux', 'Luxembourg', 'LU', 6.13, 49.61, 3], ['gyr', 'Győr', 'HU', 17.63, 47.69, 3],
  ['ini', 'Niš', 'RS', 21.90, 43.32, 3],
];
const cities = CITY_LIST.map(([id, name, cc, lon, lat, rank]) => {
  const [x, y] = toMap(lon, lat);
  return { id, name, cc, x, y, rank };
});
const cityIndex = Object.fromEntries(cities.map((c, i) => [c.id, i]));

// Main motorway corridors, drawn faintly as the background network.
const EDGES = `rtm-anr rtm-vnl vnl-dui dui-cgn anr-lil lil-par cgn-fra dui-bre bre-ham han-ham dui-han
han-ber han-lej ber-lej lej-drs drs-prg lej-nue fra-nue fra-stu stu-muc nue-muc muc-lnz lnz-vie nue-lnz
vie-bts vie-brq brq-prg bts-gyr gyr-bud bud-beg beg-ini ini-sof sof-pdv pdv-bou pdv-ist sof-skg bou-var
var-buh buh-tsr tsr-bud bud-clj bud-ktw ktw-wro wro-poz wro-drs poz-ber poz-waw waw-kun kun-rix waw-ktw
gdn-waw ham-cph cph-got par-lyo lyo-mrs lyo-mil mrs-bcn bcn-vlc vlc-mad mad-lis mad-bod bod-par par-sxb
sxb-stu lux-sxb cgn-lux mil-zrh zrh-stu muc-vrn vrn-mil vrn-blq blq-rom vrn-lju lju-zag zag-beg zag-bud
lju-vie lon-bhx lon-lil anr-cgn`.split(/\s+/).map((e) => e.split('-').map((id) => cityIndex[id]));

// ------------------------------------------------------------------- lanes
// Sample truck lanes along real motorway corridors (waypoints as lon/lat).
const LANES = {
  // Truck 1 outbound: Rotterdam -> Sofia via DE, AT, HU, RS
  'nl-bg': [[4.48, 51.92], [5.09, 51.56], [5.47, 51.44], [6.17, 51.37], [6.96, 50.94], [8.0, 50.35], [8.68, 50.11],
    [9.95, 49.79], [11.08, 49.45], [12.10, 49.01], [13.43, 48.57], [14.29, 48.31], [15.62, 48.20], [16.37, 48.21],
    [17.10, 47.95], [17.63, 47.69], [19.04, 47.50], [19.69, 46.91], [20.14, 46.25], [19.83, 45.27], [20.46, 44.79],
    [21.26, 43.98], [21.90, 43.32], [22.59, 43.15], [23.32, 42.70]],
  // Truck 1 return: Sofia -> Munich via RS, HR, SI, AT
  'bg-de': [[23.32, 42.70], [22.59, 43.15], [21.90, 43.32], [21.26, 43.98], [20.46, 44.79], [19.61, 44.98],
    [18.02, 45.16], [16.85, 45.55], [15.98, 45.81], [14.51, 46.06], [13.85, 46.61], [13.04, 47.81],
    [12.13, 47.86], [11.58, 48.14]],
  // Truck 2: Burgas -> Hamburg via RO, HU, SK, CZ
  'bg-ham': [[27.47, 42.50], [26.93, 43.27], [25.97, 43.85], [26.10, 44.43], [24.87, 44.86], [24.15, 45.79],
    [22.90, 45.88], [21.31, 46.17], [20.14, 46.25], [19.69, 46.91], [19.04, 47.50], [17.63, 47.69], [17.11, 48.15],
    [16.61, 49.20], [15.59, 49.40], [14.42, 50.08], [13.74, 51.05], [12.37, 51.34], [11.63, 52.12], [9.99, 53.55]],
  // Truck 3: Poznań -> Lyon via DE, FR
  'pl-fr': [[16.93, 52.41], [14.55, 52.34], [13.40, 52.35], [12.37, 51.34], [11.03, 50.98], [9.6, 50.85],
    [8.68, 50.11], [8.40, 49.01], [7.75, 48.57], [7.34, 47.75], [6.02, 47.24], [4.84, 47.03], [4.83, 46.31], [4.84, 45.76]],
};
const lanes = Object.fromEntries(Object.entries(LANES).map(([id, pts]) => [id, pts.map(([lo, la]) => toMap(lo, la))]));

// Sample annotations for the costed trip (step 4). Figures are illustrative.
const annotations = {
  tolls: [
    { cc: 'NL', amount: 15, at: toMap(5.80, 51.42) },
    { cc: 'DE', amount: 205, at: toMap(10.4, 49.65) },
    { cc: 'AT', amount: 185, at: toMap(15.0, 48.27) },
    { cc: 'HU', amount: 125, at: toMap(19.4, 47.10) },
    { cc: 'RS', amount: 65, at: toMap(20.9, 44.30) },
    { cc: 'BG', amount: 25, at: toMap(22.95, 42.93) },
  ],
  fuel: { label: 'Fuel stop', at: toMap(17.63, 47.69) },
  works: { label: 'Roadworks +25 min', at: toMap(21.90, 43.32) },
};

const trucks = [
  { id: 1, name: 'Truck 1', at: toMap(5.09, 51.56), lane: 'nl-bg', next: 'bg-de', city: 'Tilburg' },
  { id: 2, name: 'Truck 2', at: toMap(27.47, 42.50), lane: 'bg-ham', city: 'Burgas' },
  { id: 3, name: 'Truck 3', at: toMap(16.93, 52.41), lane: 'pl-fr', city: 'Poznań' },
];

// ------------------------------------------------------------------ offers
// Deterministic sample offers clustered around hubs, snapped to land cells.
let seed = 20261201;
const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
const gauss = () => { let u = 0, v = 0; while (!u) u = rnd(); while (!v) v = rnd(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); };
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
// Bucket land cells for fast nearest-cell lookups.
const bucket = new Map();
const key = (x, y) => `${Math.floor(x / (spacing * 3))}:${Math.floor(y / (spacing * 3))}`;
for (const q of landCells) { const k = key(q[0], q[1]); if (!bucket.has(k)) bucket.set(k, []); bucket.get(k).push(q); }
const nearestLand = (p) => {
  let best = null, bd = Infinity;
  const bx = Math.floor(p[0] / (spacing * 3)), by = Math.floor(p[1] / (spacing * 3));
  for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) {
    for (const q of bucket.get(`${bx + dx}:${by + dy}`) ?? []) { const d = dist(p, q); if (d < bd) { bd = d; best = q; } }
  }
  return bd < spacing * 2.5 ? best : null;
};
const matchZones = trucks.map((t) => ({ id: t.id, at: t.at, r: t.id === 1 ? 0.07 : 0.06 }));
const offers = [];
const perRank = { 1: 46, 2: 26, 3: 13 };
for (const c of cities) {
  const n = perRank[c.rank];
  const sigma = c.rank === 1 ? 0.028 : c.rank === 2 ? 0.022 : 0.016;
  for (let i = 0; i < n; i++) {
    const p = nearestLand([c.x + gauss() * sigma, c.y + gauss() * sigma]);
    if (!p) continue;
    const h = 0.25 + rnd() * 0.75;
    const zone = matchZones.find((z) => dist(p, z.at) < z.r);
    let flags = 0;
    if (zone && rnd() < 0.62) {
      flags |= 1;                      // matches a truck
      flags |= zone.id << 1;           // which truck (bits 1-2)
      if (rnd() < 0.6) flags |= 8;     // offer had no price -> enquiry sent
    }
    offers.push([Math.round(p[0] * 1e4), Math.round(p[1] * 1e4), Math.round(h * 100), flags]);
  }
}
// The chosen sample offer: Rotterdam -> Sofia, loading at Rotterdam.
const rtm = cities[cityIndex.rtm];
offers.push([Math.round(rtm.x * 1e4), Math.round(rtm.y * 1e4), 100, 1 | (1 << 1) | 8 | 16]);

const out = {
  note: 'Generated by scripts/build-map.mjs. Land: Natural Earth 1:50m (public domain). Lanes, offers and amounts are sample data.',
  grid: { cols, rows, spacing, rowH: +rowH.toFixed(6), halfH: +halfH.toFixed(6), cells: Buffer.from(packed).toString('base64') },
  cities, edges: EDGES, lanes, trucks, annotations, offers,
};
writeFileSync(new URL('src/data/europe.json', root), JSON.stringify(out));
console.log(`grid ${cols}x${rows}, land ${landCount}, coast ${coastCount}, offers ${offers.length}, matched ${offers.filter((o) => o[3] & 1).length}, halfH ${halfH.toFixed(3)}`);
