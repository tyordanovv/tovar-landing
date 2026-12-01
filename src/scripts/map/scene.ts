/**
 * The freight map: a dot-matrix Europe in three.js with the motorway network,
 * sample freight offers (instanced pins), truck lanes, moving trucks, enquiry
 * pings and HTML labels. It is driven by named states from the scroll story.
 */
import * as THREE from 'three';
import { gsap } from 'gsap';
import data from '../../data/europe.json';

export type MapState = 'hero' | 'intro' | 's1' | 's2' | 's3' | 's4' | 's5';
export interface FreightMap { setState(s: MapState): void; dispose(): void }

type V2 = [number, number];
const ORANGE = new THREE.Color('#ff6b1a');
const WHITE = new THREE.Color('#ffffff');

/* ------------------------------------------------------------------ shaders */
const DOTS_VS = /* glsl */ `
  uniform float uTime, uIntro, uScale, uSize, uDim, uHalfH;
  attribute float aCoast, aSeed, aDist;
  varying float vAlpha;
  void main() {
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    float reveal = smoothstep(aDist - 0.35, aDist, uIntro * 2.9);
    float tw = 0.86 + 0.14 * sin(uTime * 1.1 + aSeed * 50.0);
    float edge = min(1.0 - abs(position.x), uHalfH - abs(position.z));
    vAlpha = reveal * mix(0.34, 0.92, aCoast) * tw * uDim * smoothstep(0.0, 0.16, edge);
    gl_PointSize = uSize * mix(1.0, 1.18, aCoast) * (0.55 + 0.45 * reveal) * uScale / -mv.z;
    gl_Position = projectionMatrix * mv;
  }`;
const DOTS_FS = /* glsl */ `
  uniform vec3 uColor;
  varying float vAlpha;
  void main() {
    float d = length(gl_PointCoord - 0.5);
    float a = smoothstep(0.5, 0.32, d) * vAlpha;
    if (a < 0.01) discard;
    gl_FragColor = vec4(uColor, a);
  }`;

const PIN_VS = /* glsl */ `
  uniform float uReveal, uFilter, uHeight, uTime;
  attribute float aMatch, aSeed;
  varying float vAlpha, vMatch, vTop;
  void main() {
    vec3 p = position;
    float r = clamp((uReveal * 1.6 - aSeed * 0.6), 0.0, 1.0);
    r = r * r * (3.0 - 2.0 * r);
    float keep = mix(1.0, aMatch, uFilter);
    float bob = 1.0 + 0.08 * sin(uTime * 1.7 + aSeed * 30.0);
    p.y *= r * mix(0.22, 1.0, keep) * (1.0 + aMatch * uFilter * 0.7) * uHeight * bob;
    vTop = position.y;
    vAlpha = r * mix(1.0, mix(0.16, 1.0, aMatch), uFilter);
    vMatch = aMatch * uFilter;
    gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(p, 1.0);
  }`;
const PIN_FS = /* glsl */ `
  uniform vec3 uColor, uAccent;
  uniform float uOpacity;
  varying float vAlpha, vMatch, vTop;
  void main() {
    vec3 c = mix(uColor, uAccent, vMatch);
    float a = vAlpha * uOpacity * mix(0.25, 1.0, vTop);
    if (a < 0.01) discard;
    gl_FragColor = vec4(c, a);
  }`;

const LANE_VS = /* glsl */ `
  varying vec2 vUv;
  void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const LANE_FS = /* glsl */ `
  uniform vec3 uColor;
  uniform float uOpacity, uDraw, uDash, uTime, uHead, uFlow;
  varying vec2 vUv;
  void main() {
    if (vUv.x > uDraw) discard;
    float a = uOpacity;
    float dash = step(0.5, fract(vUv.x * 70.0 - uTime * 0.9));
    a *= mix(1.0, dash, uDash);
    float flow = 0.5 + 0.5 * sin(vUv.x * 40.0 - uTime * 3.0);
    a *= mix(1.0, 0.55 + 0.45 * flow, uFlow);
    if (uHead >= 0.0) {
      float k = vUv.x - uHead;
      float trail = smoothstep(-0.12, 0.0, k) * step(k, 0.0);
      a = max(a, trail * 0.95);
    }
    if (a < 0.01) discard;
    gl_FragColor = vec4(uColor, a);
  }`;

const RING_VS = /* glsl */ `
  uniform float uScale, uSize, uTime, uSpeed;
  attribute float aSeed;
  varying float vPhase;
  void main() {
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    vPhase = fract(uTime * uSpeed + aSeed);
    gl_PointSize = uSize * uScale / -mv.z;
    gl_Position = projectionMatrix * mv;
  }`;
const RING_FS = /* glsl */ `
  uniform vec3 uColor;
  uniform float uOpacity;
  varying float vPhase;
  void main() {
    float d = length(gl_PointCoord - 0.5);
    float r = 0.06 + vPhase * 0.4;
    float ring = 1.0 - smoothstep(0.0, 0.05, abs(d - r));
    float core = 1.0 - smoothstep(0.07, 0.11, d);
    float a = max(ring * (1.0 - vPhase), core) * uOpacity;
    if (a < 0.01) discard;
    gl_FragColor = vec4(uColor, a);
  }`;

const GLOW_FS = /* glsl */ `
  uniform vec3 uColor;
  uniform float uOpacity;
  void main() {
    float d = length(gl_PointCoord - 0.5);
    float core = 1.0 - smoothstep(0.1, 0.16, d);
    float halo = (1.0 - smoothstep(0.0, 0.5, d)) * 0.45;
    float a = max(core, halo) * uOpacity;
    if (a < 0.01) discard;
    vec3 c = mix(uColor, vec3(1.0), core * 0.55);
    gl_FragColor = vec4(c, a);
  }`;
const GLOW_VS = /* glsl */ `
  uniform float uScale, uSize;
  void main() {
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    gl_PointSize = uSize * uScale / -mv.z;
    gl_Position = projectionMatrix * mv;
  }`;

/* ------------------------------------------------------------------ helpers */
const w3 = (p: V2, y = 0) => new THREE.Vector3(p[0], y, -p[1]);
const city = (id: string) => data.cities.find((c) => c.id === id)!;
const cityXY = (id: string): V2 => { const c = city(id); return [c.x, c.y]; };

function decodeGrid() {
  const g = data.grid;
  const bin = atob(g.cells);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  const pos: number[] = [], coast: number[] = [], seed: number[] = [], dist: number[] = [];
  const origin = cityXY('rtm');
  for (let r = 0; r < g.rows; r++) {
    for (let c = 0; c < g.cols; c++) {
      const i = r * g.cols + c;
      const v = (bytes[i >> 2] >> ((i & 3) * 2)) & 3;
      if (!v) continue;
      const x = -1 + c * g.spacing + (r % 2 ? g.spacing / 2 : 0);
      const y = -g.halfH + r * g.rowH;
      pos.push(x, 0, -y);
      coast.push(v === 2 ? 1 : 0);
      seed.push(Math.random());
      dist.push(Math.hypot(x - origin[0], y - origin[1]));
    }
  }
  return { pos, coast, seed, dist };
}

/* ------------------------------------------------------------------ factory */
export function createFreightMap(stage: HTMLElement, opts: { reduced: boolean }): FreightMap | null {
  const canvas = stage.querySelector<HTMLCanvasElement>('.stage__canvas');
  const labelsEl = stage.querySelector<HTMLElement>('.stage__labels');
  if (!canvas || !labelsEl) return null;

  let renderer: THREE.WebGLRenderer;
  try {
    // failIfMajorPerformanceCaveat: no software rendering. Without a real GPU the static poster is shown instead.
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance', failIfMajorPerformanceCaveat: true });
  } catch {
    return null;
  }
  THREE.ColorManagement.enabled = false;
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
  renderer.setClearColor(0x000000, 0);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(32, 1, 0.01, 50);
  const shared = { uScale: { value: 800 }, uTime: { value: 0 } };

  /* land dots */
  const grid = decodeGrid();
  const dotsGeo = new THREE.BufferGeometry();
  dotsGeo.setAttribute('position', new THREE.Float32BufferAttribute(grid.pos, 3));
  dotsGeo.setAttribute('aCoast', new THREE.Float32BufferAttribute(grid.coast, 1));
  dotsGeo.setAttribute('aSeed', new THREE.Float32BufferAttribute(grid.seed, 1));
  dotsGeo.setAttribute('aDist', new THREE.Float32BufferAttribute(grid.dist, 1));
  const dotsMat = new THREE.ShaderMaterial({
    vertexShader: DOTS_VS, fragmentShader: DOTS_FS, transparent: true, depthWrite: false,
    uniforms: { ...shared, uIntro: { value: opts.reduced ? 1 : 0 }, uSize: { value: 0.0066 }, uDim: { value: 1 }, uHalfH: { value: data.grid.halfH }, uColor: { value: WHITE } },
  });
  const dots = new THREE.Points(dotsGeo, dotsMat);
  dots.renderOrder = 0;
  scene.add(dots);

  /* motorway network */
  const netPos: number[] = [];
  for (const [a, b] of data.edges as [number, number][]) {
    const A = data.cities[a], B = data.cities[b];
    netPos.push(A.x, 0.0015, -A.y, B.x, 0.0015, -B.y);
  }
  const netGeo = new THREE.BufferGeometry();
  netGeo.setAttribute('position', new THREE.Float32BufferAttribute(netPos, 3));
  const netMat = new THREE.LineBasicMaterial({ color: WHITE, transparent: true, opacity: 0, depthWrite: false });
  const net = new THREE.LineSegments(netGeo, netMat);
  net.renderOrder = 1;
  scene.add(net);

  /* city nodes */
  const nodePos: number[] = [];
  for (const c of data.cities) if (c.rank <= 2) nodePos.push(c.x, 0.002, -c.y);
  const nodeGeo = new THREE.BufferGeometry();
  nodeGeo.setAttribute('position', new THREE.Float32BufferAttribute(nodePos, 3));
  const nodeMat = new THREE.ShaderMaterial({
    vertexShader: GLOW_VS, fragmentShader: GLOW_FS, transparent: true, depthWrite: false,
    uniforms: { ...shared, uSize: { value: 0.03 }, uColor: { value: WHITE }, uOpacity: { value: 0 } },
  });
  const nodes = new THREE.Points(nodeGeo, nodeMat);
  nodes.renderOrder = 2;
  scene.add(nodes);

  /* offers: instanced pins */
  const offers = data.offers as [number, number, number, number][];
  const pinGeo = new THREE.BoxGeometry(0.0036, 1, 0.0036);
  pinGeo.translate(0, 0.5, 0);
  const pinMat = new THREE.ShaderMaterial({
    vertexShader: PIN_VS, fragmentShader: PIN_FS, transparent: true, depthWrite: false,
    uniforms: { ...shared, uReveal: { value: 0 }, uFilter: { value: 0 }, uHeight: { value: 0.5 }, uOpacity: { value: 0.6 }, uColor: { value: WHITE }, uAccent: { value: ORANGE } },
  });
  const pins = new THREE.InstancedMesh(pinGeo, pinMat, offers.length);
  const aMatch = new Float32Array(offers.length), aSeed = new Float32Array(offers.length);
  const m4 = new THREE.Matrix4();
  offers.forEach(([x, y, h, f], i) => {
    m4.makeScale(1, 0.012 + (h / 100) * 0.05, 1).setPosition(x / 1e4, 0, -y / 1e4);
    pins.setMatrixAt(i, m4);
    aMatch[i] = f & 1 ? 1 : 0;
    aSeed[i] = Math.random();
  });
  pinGeo.setAttribute('aMatch', new THREE.InstancedBufferAttribute(aMatch, 1));
  pinGeo.setAttribute('aSeed', new THREE.InstancedBufferAttribute(aSeed, 1));
  pins.instanceMatrix.needsUpdate = true;
  pins.frustumCulled = false;
  pins.renderOrder = 3;
  scene.add(pins);

  /* enquiry pings on matched offers without a price */
  const pingPos: number[] = [], pingSeed: number[] = [];
  for (const [x, y, , f] of offers) if (f & 1 && f & 8) { pingPos.push(x / 1e4, 0.004, -y / 1e4); pingSeed.push(Math.random()); }
  const pingGeo = new THREE.BufferGeometry();
  pingGeo.setAttribute('position', new THREE.Float32BufferAttribute(pingPos, 3));
  pingGeo.setAttribute('aSeed', new THREE.Float32BufferAttribute(pingSeed, 1));
  const pingMat = new THREE.ShaderMaterial({
    vertexShader: RING_VS, fragmentShader: RING_FS, transparent: true, depthWrite: false,
    uniforms: { ...shared, uSize: { value: 0.032 }, uSpeed: { value: 0.45 }, uColor: { value: WHITE }, uOpacity: { value: 0 } },
  });
  const pings = new THREE.Points(pingGeo, pingMat);
  pings.renderOrder = 5;
  scene.add(pings);

  /* lanes */
  type Lane = { curve: THREE.CatmullRomCurve3; mat: THREE.ShaderMaterial; halo?: THREE.ShaderMaterial; length: number };
  const lanes: Record<string, Lane> = {};
  const makeLaneMat = (color: THREE.Color) => new THREE.ShaderMaterial({
    vertexShader: LANE_VS, fragmentShader: LANE_FS, transparent: true, depthWrite: false,
    uniforms: { ...shared, uColor: { value: color.clone() }, uOpacity: { value: 0 }, uDraw: { value: 0 }, uDash: { value: 0 }, uHead: { value: -1 }, uFlow: { value: 0 } },
  });
  for (const [id, pts] of Object.entries(data.lanes as unknown as Record<string, V2[]>)) {
    const curve = new THREE.CatmullRomCurve3(pts.map((p) => w3(p, 0.004)), false, 'centripetal');
    const mat = makeLaneMat(id === 'nl-bg' ? ORANGE : WHITE);
    const tube = new THREE.Mesh(new THREE.TubeGeometry(curve, 360, 0.0027, 6, false), mat);
    tube.renderOrder = 4;
    scene.add(tube);
    const lane: Lane = { curve, mat, length: curve.getLength() };
    if (id === 'nl-bg') {
      const halo = makeLaneMat(ORANGE);
      const haloMesh = new THREE.Mesh(new THREE.TubeGeometry(curve, 360, 0.0085, 6, false), halo);
      haloMesh.renderOrder = 4;
      scene.add(haloMesh);
      lane.halo = halo;
    }
    lanes[id] = lane;
  }

  /* trucks: glowing markers that ride the lanes */
  const truckDefs = data.trucks.map((t) => ({ ...t, laneId: t.lane, lane: lanes[t.lane] }));
  const truckGeo = new THREE.BufferGeometry();
  truckGeo.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(truckDefs.length * 3), 3));
  const truckMat = new THREE.ShaderMaterial({
    vertexShader: GLOW_VS, fragmentShader: GLOW_FS, transparent: true, depthWrite: false,
    uniforms: { ...shared, uSize: { value: 0.07 }, uColor: { value: ORANGE }, uOpacity: { value: 0 } },
  });
  const truckPts = new THREE.Points(truckGeo, truckMat);
  truckPts.renderOrder = 6;
  scene.add(truckPts);
  const ringGeo = new THREE.BufferGeometry();
  ringGeo.setAttribute('position', new THREE.Float32BufferAttribute(truckDefs.flatMap((t) => [t.at[0], 0.005, -t.at[1]]), 3));
  ringGeo.setAttribute('aSeed', new THREE.Float32BufferAttribute(truckDefs.map((_, i) => i / 3), 1));
  const ringMat = new THREE.ShaderMaterial({
    vertexShader: RING_VS, fragmentShader: RING_FS, transparent: true, depthWrite: false,
    uniforms: { ...shared, uSize: { value: 0.1 }, uSpeed: { value: 0.35 }, uColor: { value: ORANGE }, uOpacity: { value: 0 } },
  });
  const truckRings = new THREE.Points(ringGeo, ringMat);
  truckRings.renderOrder = 5;
  scene.add(truckRings);

  /* annotation markers for the costed trip */
  const ann = data.annotations;
  const annPts = [...ann.tolls.map((t) => t.at), ann.fuel.at, ann.works.at] as V2[];
  const annGeo = new THREE.BufferGeometry();
  annGeo.setAttribute('position', new THREE.Float32BufferAttribute(annPts.flatMap((p) => [p[0], 0.006, -p[1]]), 3));
  const annMat = new THREE.ShaderMaterial({
    vertexShader: GLOW_VS, fragmentShader: GLOW_FS, transparent: true, depthWrite: false,
    uniforms: { ...shared, uSize: { value: 0.026 }, uColor: { value: WHITE }, uOpacity: { value: 0 } },
  });
  const annotationPts = new THREE.Points(annGeo, annMat);
  annotationPts.renderOrder = 6;
  scene.add(annotationPts);

  /* ------------------------------------------------------------- labels */
  type Label = { el: HTMLElement; at: THREE.Vector3; states: MapState[]; wide: string; narrow: string };
  const labels: Label[] = [];
  /** cls applies on wide screens; narrow (optional) replaces it on phones. */
  const addLabel = (text: string, at: V2, cls: string, states: MapState[], narrow = cls) => {
    const el = document.createElement('div');
    el.className = `mlabel ${cls}`;
    const inner = document.createElement('span');
    inner.textContent = text;
    el.appendChild(inner);
    labelsEl.appendChild(el);
    labels.push({ el, at: w3(at, 0.006), states, wide: cls, narrow });
  };
  const setLabelLayout = (narrow: boolean) => {
    for (const l of labels) {
      const on = l.el.classList.contains('is-on');
      l.el.className = `mlabel ${narrow ? l.narrow : l.wide}${on ? ' is-on' : ''}`;
    }
  };
  addLabel('Rotterdam', cityXY('rtm'), 'mlabel--city mlabel--l', ['hero', 's3', 's4', 's5'], 'mlabel--city mlabel--t');
  addLabel('Sofia', cityXY('sof'), 'mlabel--city mlabel--r', ['hero', 's4', 's5'], 'mlabel--city mlabel--b');
  addLabel('Munich', cityXY('muc'), 'mlabel--city mlabel--l', ['s5']);
  addLabel('Hamburg', cityXY('ham'), 'mlabel--city mlabel--r', ['intro']);
  addLabel('Milan', cityXY('mil'), 'mlabel--city mlabel--l', ['intro']);
  addLabel('Warsaw', cityXY('waw'), 'mlabel--city mlabel--r', ['intro']);
  addLabel('Paris', cityXY('par'), 'mlabel--city mlabel--l', ['intro']);
  addLabel('Bucharest', cityXY('buh'), 'mlabel--city mlabel--r', ['intro'], 'mlabel--city mlabel--b');
  addLabel('Antwerp', cityXY('anr'), 'mlabel--city mlabel--l', ['s3']);
  addLabel('Venlo', cityXY('vnl'), 'mlabel--city mlabel--r', ['s3']);
  for (const t of data.trucks) addLabel(`${t.name}, ${t.city}`, t.at as V2, 'mlabel--truck mlabel--b', ['s1', 's2']);
  addLabel('Truck 1', data.trucks[0].at as V2, 'mlabel--truck mlabel--b', ['s3']);
  for (const t of ann.tolls) {
    const minor = t.cc === 'NL' || t.cc === 'BG';
    addLabel(`${t.cc} toll €${t.amount}`, t.at as V2, 'mlabel--chip mlabel--t', ['s4'], `mlabel--chip mlabel--t${minor ? ' mlabel--hide' : ''}`);
  }
  addLabel(ann.fuel.label, ann.fuel.at as V2, 'mlabel--chip mlabel--chip-fuel mlabel--b', ['s4'], 'mlabel--chip mlabel--chip-fuel mlabel--b mlabel--hide');
  addLabel(ann.works.label, ann.works.at as V2, 'mlabel--chip mlabel--chip-warn mlabel--l', ['s4'], 'mlabel--chip mlabel--chip-warn mlabel--b');

  /* ------------------------------------------------------------- camera */
  // A view is a target on the map, an orbit (distance, polar, azimuth) and a lens
  // shift that moves the picture inside the screen without changing perspective.
  type View = { tx: number; tz: number; d: number; polar: number; az: number; sx: number; sy: number };
  type Region = [left: number, top: number, right: number, bottom: number]; // screen fractions
  const view: View = { tx: 0, tz: 0, d: 3, polar: 46, az: 0, sx: 0, sy: 0 };
  const pointer = { x: 0, y: 0, tx: 0, ty: 0 };
  let width = 1, height = 1, aspect = 1;
  const DEG = Math.PI / 180;

  const place = (cam: THREE.PerspectiveCamera, v: View, px = 0, py = 0) => {
    const polar = (v.polar + py * 2.5) * DEG, az = (v.az + px * 3.5) * DEG;
    cam.position.set(v.tx + v.d * Math.sin(polar) * Math.sin(az), v.d * Math.cos(polar), v.tz + v.d * Math.sin(polar) * Math.cos(az));
    cam.lookAt(v.tx, 0, v.tz);
    cam.updateProjectionMatrix();
    cam.projectionMatrix.elements[8] -= 2 * v.sx;
    cam.projectionMatrix.elements[9] -= 2 * v.sy;
    cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
    cam.updateMatrixWorld();
  };

  // Find the closest distance at which every point lands inside the screen region.
  const fitCam = new THREE.PerspectiveCamera(camera.fov, 1, 0.01, 50);
  const pv = new THREE.Vector3();
  const frame = (pts: V2[], region: Region, polar: number, az: number, pad = 0.07): View => {
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    for (const [x, y] of pts) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
    const [l, t, r, b] = region;
    const v: View = { tx: (x0 + x1) / 2, tz: -(y0 + y1) / 2, d: 3, polar, az, sx: (l + r) / 2 - 0.5, sy: 0.5 - (t + b) / 2 };
    const L = l + pad * (r - l), R = r - pad * (r - l), T = t + pad * (b - t), B = b - pad * (b - t);
    fitCam.aspect = aspect;
    let lo = 0.12, hi = 14;
    for (let k = 0; k < 24; k++) {
      v.d = (lo + hi) / 2;
      place(fitCam, v);
      let ok = true;
      for (const [x, y] of pts) {
        pv.set(x, 0.01, -y).project(fitCam);
        const sxp = (pv.x + 1) / 2, syp = (1 - pv.y) / 2;
        if (pv.z > 1 || sxp < L || sxp > R || syp < T || syp > B) { ok = false; break; }
      }
      if (ok) hi = v.d; else lo = v.d;
    }
    v.d = hi;
    return v;
  };

  const lanePts = (id: string) => data.lanes[id as keyof typeof data.lanes] as V2[];
  const heroSpace = document.querySelector<HTMLElement>('.hero__mapspace');
  const heroRegion = (): Region => {
    // On phones the map sits in the gap the hero leaves between its text and its buttons.
    const host = stage.parentElement;
    if (heroSpace && host && heroSpace.offsetHeight > 0) {
      const top = (heroSpace.getBoundingClientRect().top - host.getBoundingClientRect().top) / height;
      const bottom = top + heroSpace.offsetHeight / height;
      return [0.03, Math.max(0.05, top - 0.02), 0.97, Math.min(0.98, bottom + 0.02)];
    }
    return [0.03, 0.42, 0.97, 0.8];
  };
  // On wide screens the hero's sample offer card sits bottom-right: keep the lanes above it.
  const offerCard = document.querySelector<HTMLElement>('.offer');
  const heroWideBottom = () => {
    const host = stage.parentElement;
    if (!offerCard || !host || offerCard.offsetParent === null) return 0.66;
    const top = (offerCard.getBoundingClientRect().top - host.getBoundingClientRect().top) / height;
    return Math.max(0.42, Math.min(0.7, top - 0.02));
  };
  // ...and to the right of the headline and intro text.
  const heroText = document.querySelector<HTMLElement>('.hero__text');
  const heroWideLeft = () => {
    const host = stage.parentElement;
    if (!heroText || !host) return 0.47;
    const right = heroText.getBoundingClientRect().right - host.getBoundingClientRect().left;
    return Math.max(0.42, Math.min(0.6, (right + 20) / width));
  };
  const viewFor = (s: MapState): View => {
    const wide = aspect > 1.05;
    const side: Region = wide ? [0.45, 0.12, 0.98, 0.92] : [0.03, 0.08, 0.97, 0.47];
    const t1 = data.trucks[0].at as V2;
    const allLanes = [...lanePts('nl-bg'), ...lanePts('bg-ham'), ...lanePts('pl-fr'), ...lanePts('bg-de')];
    switch (s) {
      case 'hero': return frame(allLanes, wide ? [heroWideLeft(), 0.12, 0.98, heroWideBottom()] : heroRegion(), 46, -3, 0.04);
      case 'intro': return frame([[-0.62, -0.5], [0.78, 0.5]], wide ? [0.42, 0.08, 1.0, 0.96] : [0.0, 0.06, 1.0, 0.5], 36, 0, 0.0);
      case 's1': return frame(data.trucks.map((t) => t.at as V2), side, 40, 4, 0.12);
      case 's2': return frame(data.trucks.map((t) => t.at as V2), side, 50, -2, 0.12);
      case 's3': return frame([[t1[0] - 0.22, t1[1] - 0.14], [t1[0] + 0.24, t1[1] + 0.16]], side, 50, 6, 0);
      case 's4': return frame([...lanePts('nl-bg'), ...ann.tolls.map((t) => t.at as V2)], side, 40, -5, 0.08);
      case 's5': return frame([...lanePts('nl-bg'), ...lanePts('bg-de')], side, 38, 2, 0.08);
    }
  };

  const applyCamera = () => place(camera, view, pointer.x, pointer.y);

  /* ------------------------------------------------------------- state */
  const U = {
    net: netMat, nodes: nodeMat.uniforms.uOpacity, pins: pinMat.uniforms, ping: pingMat.uniforms.uOpacity,
    trucks: truckMat.uniforms.uOpacity, rings: ringMat.uniforms.uOpacity, ann: annMat.uniforms.uOpacity, dots: dotsMat.uniforms.uDim,
  };
  const laneU = (id: string) => lanes[id].mat.uniforms;
  const motion = { mode: 'drive' as 'drive' | 'park' | 'deliver', progress: 0 };
  let current: MapState | null = null;
  let needsRender = true;
  const dur = opts.reduced ? 0 : 1.3;

  const laneTo = (id: string, v: { opacity: number; draw?: number; dash?: number; flow?: number }, d = dur) => {
    const u = laneU(id);
    gsap.to(u.uOpacity, { value: v.opacity, duration: d * 0.8, ease: 'power2.out', overwrite: true });
    if (v.draw !== undefined) gsap.to(u.uDraw, { value: v.draw, duration: v.draw > u.uDraw.value ? d * 1.6 : d * 0.6, ease: 'power2.inOut', overwrite: true });
    if (v.dash !== undefined) u.uDash.value = v.dash;
    if (v.flow !== undefined) u.uFlow.value = v.flow;
    const halo = lanes[id].halo;
    if (halo) {
      gsap.to(halo.uniforms.uOpacity, { value: v.opacity * 0.22, duration: d, overwrite: true });
      if (v.draw !== undefined) gsap.to(halo.uniforms.uDraw, { value: v.draw, duration: d * 1.6, ease: 'power2.inOut', overwrite: true });
    }
  };
  const to = (u: { value: number }, value: number, d = dur, ease = 'power2.inOut') => gsap.to(u, { value, duration: d, ease, overwrite: true });

  const setState = (s: MapState) => {
    if (s === current) return;
    const first = current === null;
    current = s;
    const target = viewFor(s);
    if (first) {
      Object.assign(view, target, { d: target.d * (opts.reduced ? 1 : 1.22) });
      gsap.to(view, { d: target.d, duration: opts.reduced ? 0 : 2.6, ease: 'power2.out' });
    } else {
      gsap.to(view, { ...target, duration: opts.reduced ? 0 : 1.6, ease: 'power3.inOut', overwrite: true });
    }
    for (const l of labels) l.el.classList.toggle('is-on', l.states.includes(s));

    const others = ['bg-ham', 'pl-fr'];
    switch (s) {
      case 'hero':
        to(U.dots, 1); gsap.to(U.net, { opacity: 0.16, duration: dur }); to(U.nodes, 0.75);
        to(U.pins.uReveal, 1, dur * 2); to(U.pins.uFilter, 0); to(U.pins.uHeight, 0.45); to(U.pins.uOpacity, 0.55); to(U.ping, 0);
        laneTo('nl-bg', { opacity: 1, draw: 1, dash: 0, flow: 1 });
        others.forEach((id) => laneTo(id, { opacity: 0.4, draw: 1, dash: 0, flow: 1 }));
        laneTo('bg-de', { opacity: 0.28, draw: 1, dash: 1, flow: 0 });
        to(U.trucks, 1); to(U.rings, 0); to(U.ann, 0); motion.mode = 'drive';
        break;
      case 'intro':
        to(U.dots, 0.85); gsap.to(U.net, { opacity: 0.1, duration: dur }); to(U.nodes, 0.4);
        to(U.pins.uReveal, 1); to(U.pins.uFilter, 0); to(U.pins.uHeight, 1.25); to(U.pins.uOpacity, 0.85); to(U.ping, 0);
        ['nl-bg', 'bg-de', ...others].forEach((id) => laneTo(id, { opacity: 0, draw: 0 }));
        to(U.trucks, 0); to(U.rings, 0); to(U.ann, 0);
        break;
      case 's1':
        to(U.dots, 0.8); gsap.to(U.net, { opacity: 0.14, duration: dur }); to(U.nodes, 0.5);
        to(U.pins.uReveal, 1); to(U.pins.uFilter, 0); to(U.pins.uHeight, 0.55); to(U.pins.uOpacity, 0.45); to(U.ping, 0);
        laneTo('nl-bg', { opacity: 0.85, draw: 0.22, dash: 1, flow: 0 });
        others.forEach((id) => laneTo(id, { opacity: 0.85, draw: 0.22, dash: 1, flow: 0 }));
        laneTo('bg-de', { opacity: 0, draw: 0 });
        to(U.trucks, 1); to(U.rings, 1); to(U.ann, 0); motion.mode = 'park';
        break;
      case 's2':
        to(U.dots, 0.75); gsap.to(U.net, { opacity: 0.1, duration: dur }); to(U.nodes, 0.35);
        to(U.pins.uReveal, 1); to(U.pins.uFilter, 1, dur * 1.4); to(U.pins.uHeight, 0.95); to(U.pins.uOpacity, 1); to(U.ping, 0);
        ['nl-bg', ...others].forEach((id) => laneTo(id, { opacity: 0.5, draw: 0.22, dash: 1, flow: 0 }));
        laneTo('bg-de', { opacity: 0, draw: 0 });
        to(U.trucks, 1); to(U.rings, 0.6); to(U.ann, 0); motion.mode = 'park';
        break;
      case 's3':
        to(U.dots, 0.75); gsap.to(U.net, { opacity: 0.12, duration: dur }); to(U.nodes, 0.5);
        to(U.pins.uReveal, 1); to(U.pins.uFilter, 1); to(U.pins.uHeight, 0.9); to(U.pins.uOpacity, 1); to(U.ping, 1);
        ['nl-bg', ...others].forEach((id) => laneTo(id, { opacity: 0.35, draw: 0.22, dash: 1, flow: 0 }));
        laneTo('bg-de', { opacity: 0, draw: 0 });
        to(U.trucks, 1); to(U.rings, 0.35); to(U.ann, 0); motion.mode = 'park';
        break;
      case 's4':
        to(U.dots, 0.7); gsap.to(U.net, { opacity: 0.1, duration: dur }); to(U.nodes, 0.4);
        to(U.pins.uReveal, 1); to(U.pins.uFilter, 1); to(U.pins.uHeight, 0.6); to(U.pins.uOpacity, 0.35); to(U.ping, 0);
        laneTo('nl-bg', { opacity: 1, draw: 1, dash: 0, flow: 0 });
        others.forEach((id) => laneTo(id, { opacity: 0, draw: 0 }));
        laneTo('bg-de', { opacity: 0, draw: 0 });
        to(U.trucks, 0); to(U.rings, 0); to(U.ann, 1); motion.mode = 'park';
        break;
      case 's5':
        to(U.dots, 0.85); gsap.to(U.net, { opacity: 0.12, duration: dur }); to(U.nodes, 0.5);
        to(U.pins.uReveal, 1); to(U.pins.uFilter, 1); to(U.pins.uHeight, 0.5); to(U.pins.uOpacity, 0.25); to(U.ping, 0);
        laneTo('nl-bg', { opacity: 1, draw: 1, dash: 0, flow: 1 });
        others.forEach((id) => laneTo(id, { opacity: 0, draw: 0 }));
        laneTo('bg-de', { opacity: 0.9, draw: 1, dash: 1, flow: 0 });
        to(U.trucks, 1); to(U.rings, 0); to(U.ann, 0);
        motion.mode = 'deliver'; motion.progress = 0;
        break;
    }
    needsRender = true;
  };

  /* ------------------------------------------------------------- frame */
  const tmp = new THREE.Vector3();
  const truckAttr = truckGeo.getAttribute('position') as THREE.BufferAttribute;
  const placeTrucks = (time: number, dt: number) => {
    if (motion.mode === 'deliver') motion.progress = Math.min(1, motion.progress + dt * 0.11);
    truckDefs.forEach((t, i) => {
      const u = laneU(t.laneId);
      let p: THREE.Vector3;
      if (motion.mode === 'drive') {
        const along = (time * (0.035 + i * 0.006) + i * 0.37) % 1;
        p = t.lane.curve.getPointAt(along, tmp);
        u.uHead.value = along;
      } else if (motion.mode === 'deliver') {
        if (i === 0) {
          p = t.lane.curve.getPointAt(motion.progress, tmp);
          u.uHead.value = motion.progress;
        } else {
          p = tmp.set(99, 0, 99);
          u.uHead.value = -1;
        }
      } else {
        p = tmp.set(t.at[0], 0.005, -t.at[1]);
        u.uHead.value = -1;
      }
      truckAttr.setXYZ(i, p.x, 0.006, p.z);
    });
    truckAttr.needsUpdate = true;
  };

  const projected = new THREE.Vector3();
  const placeLabels = () => {
    for (const l of labels) {
      if (!l.el.classList.contains('is-on')) continue;
      projected.copy(l.at).project(camera);
      const x = (projected.x * 0.5 + 0.5) * width;
      const y = (-projected.y * 0.5 + 0.5) * height;
      l.el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`;
    }
  };

  const resize = () => {
    width = stage.clientWidth || window.innerWidth;
    height = stage.clientHeight || window.innerHeight;
    aspect = width / height;
    const dpr = Math.min(window.devicePixelRatio || 1, width < 700 ? 1.75 : 2);
    renderer.setPixelRatio(dpr);
    renderer.setSize(width, height, false);
    camera.aspect = aspect;
    setLabelLayout(aspect <= 1.05);
    shared.uScale.value = (height * dpr) / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2));
    if (current) Object.assign(view, viewFor(current));
    needsRender = true;
  };
  const ro = new ResizeObserver(resize);
  ro.observe(stage);
  resize();

  const onPointer = (e: PointerEvent) => {
    if (e.pointerType !== 'mouse') return;
    pointer.tx = (e.clientX / window.innerWidth) * 2 - 1;
    pointer.ty = (e.clientY / window.innerHeight) * 2 - 1;
  };
  if (!opts.reduced) window.addEventListener('pointermove', onPointer, { passive: true });

  let visible = true;
  const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; }, { rootMargin: '0px' });
  io.observe(stage.parentElement ?? stage);

  // Modest devices draw at ~30 fps; the motion is slow enough that nobody notices.
  const nav = navigator as Navigator & { deviceMemory?: number };
  const lowPower = (nav.hardwareConcurrency ?? 8) <= 4 || (nav.deviceMemory ?? 8) <= 4;
  let elapsed = 0, last = 0, tick = 0;
  renderer.setAnimationLoop((now: number) => {
    if (lowPower && tick++ % 2) return;
    const dt = last ? Math.min((now - last) / 1000, 0.05) : 0;
    last = now;
    if (!visible || document.hidden) return;
    if (!opts.reduced) {
      elapsed += dt;
      shared.uTime.value = elapsed;
      pointer.x += (pointer.tx - pointer.x) * 0.04;
      pointer.y += (pointer.ty - pointer.y) * 0.04;
    } else if (!needsRender && !gsap.isTweening(view)) {
      return;
    }
    placeTrucks(elapsed, opts.reduced ? 0 : dt);
    applyCamera();
    renderer.render(scene, camera);
    placeLabels();
    needsRender = false;
  });

  // first light: dots ripple out from Rotterdam
  if (!opts.reduced) gsap.to(dotsMat.uniforms.uIntro, { value: 1, duration: 2.4, ease: 'power2.out', delay: 0.1 });

  return {
    setState,
    dispose() {
      renderer.setAnimationLoop(null);
      ro.disconnect(); io.disconnect();
      window.removeEventListener('pointermove', onPointer);
      renderer.dispose();
    },
  };
}
