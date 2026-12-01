import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import type { FreightMap, MapState } from './map/scene';

/**
 * Connects the scroll position to the 3D map. The map module (three.js) is
 * loaded after the first paint so it never competes with the page's text.
 */
/** True when WebGL runs on a real GPU. Software renderers would make the 3D map stutter. */
function gpuWebGL(): boolean {
  try {
    if (localStorage.getItem('tovar-force-webgl') === '1') return true; // for testing in headless browsers
  } catch { /* storage unavailable */ }
  try {
    const canvas = document.createElement('canvas');
    const opts = { failIfMajorPerformanceCaveat: true };
    const gl = (canvas.getContext('webgl2', opts) ?? canvas.getContext('webgl', opts)) as WebGLRenderingContext | null;
    if (!gl) return false;
    const info = gl.getExtension('WEBGL_debug_renderer_info');
    const name = String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER) ?? '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return !/swiftshader|llvmpipe|softpipe|software|basic render/i.test(name);
  } catch {
    return false;
  }
}

export function initStory(reduced: boolean) {
  const stage = document.querySelector<HTMLElement>('.stage');
  if (!stage) return;

  let map: FreightMap | null = null;
  let wanted: MapState = 'hero';
  const go = (s: MapState) => { wanted = s; map?.setState(s); };

  // Each block that carries data-map-state takes over the map while it crosses the middle of the screen.
  const blocks = gsap.utils.toArray<HTMLElement>('[data-map-state]');
  blocks.forEach((el) => {
    const state = el.dataset.mapState as MapState;
    ScrollTrigger.create({
      trigger: el,
      start: 'top 60%',
      end: 'bottom 40%',
      onToggle: (self) => { if (self.isActive) go(state); },
    });
    if (state.startsWith('s')) el.classList.add('step--js');
  });
  // Back at the very top, the hero state always applies.
  ScrollTrigger.create({ trigger: '.hero', start: 'top top', end: 'bottom 60%', onEnterBack: () => go('hero') });

  // Active step card: lifts while the map shows its state.
  gsap.utils.toArray<HTMLElement>('.step').forEach((step) => {
    ScrollTrigger.create({
      trigger: step, start: 'top 60%', end: 'bottom 40%',
      toggleClass: { targets: step, className: 'is-active' },
    });
  });

  // Step 5: accept the top offer (by click, or by itself once the step is in view).
  const accept = document.querySelector<HTMLButtonElement>('.accept');
  const note = document.querySelector<HTMLElement>('[data-accept-note]');
  const doAccept = () => {
    if (!accept || accept.getAttribute('aria-pressed') === 'true') return;
    accept.setAttribute('aria-pressed', 'true');
    accept.querySelector('span')!.textContent = 'Accepted';
    accept.closest('li')?.classList.add('is-accepted');
    if (note) note.textContent = 'Saved with its two emails. Tovar is now looking for Sofia to Munich, loading Monday or Tuesday.';
    if (!reduced) gsap.fromTo(accept, { scale: 0.92 }, { scale: 1, duration: 0.5, ease: 'back.out(3)' });
  };
  accept?.addEventListener('click', doAccept);
  const last = document.querySelector<HTMLElement>('[data-map-state="s5"]');
  if (last) ScrollTrigger.create({ trigger: last, start: 'top 35%', once: true, onEnter: () => gsap.delayedCall(reduced ? 0 : 1.4, doAccept) });

  // No GPU (software WebGL, as in headless test browsers) or no WebGL at all: draw a static 2D map instead.
  const fallback = () => {
    document.documentElement.classList.add('no-webgl');
    const canvas = stage.querySelector<HTMLCanvasElement>('.stage__canvas');
    if (canvas) import('./map/fallback').then(({ drawStaticMap }) => { drawStaticMap(canvas); document.documentElement.classList.add('map-ready'); });
  };
  if (!gpuWebGL()) { fallback(); return; }

  // Load the map once the browser is idle (or after 1.2 s at the latest).
  const load = () =>
    import('./map/scene')
      .then(({ createFreightMap }) => {
        map = createFreightMap(stage, { reduced });
        if (!map) { fallback(); return; }
        map.setState(wanted);
        requestAnimationFrame(() => document.documentElement.classList.add('map-ready'));
      })
      .catch(fallback);
  const ric = (window as Window & { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number }).requestIdleCallback;
  if (ric) ric(load, { timeout: 1200 }); else setTimeout(load, 300);
}
