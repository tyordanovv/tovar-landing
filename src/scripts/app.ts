import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';
import { initHeader } from './header';
import { initStory } from './story';
import { initCalculator } from './calculator';
import { initPilotForm } from './form';
import { initTabs } from './tabs';

gsap.registerPlugin(ScrollTrigger);
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/* Smooth scrolling that keeps the native scrollbar; off for reduced motion. */
if (!reduced) {
  const lenis = new Lenis({ autoRaf: false, lerp: 0.11, anchors: { offset: -72 }, respectReducedMotion: true });
  lenis.on('scroll', ScrollTrigger.update);
  gsap.ticker.add((t) => lenis.raf(t * 1000));
  gsap.ticker.lagSmoothing(0);
}

initHeader(reduced);
initStory(reduced);

// Everything below the first screen starts when the browser has a moment.
const idle = (fn: () => void) => {
  const ric = (window as Window & { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number }).requestIdleCallback;
  if (ric) ric(fn, { timeout: 1500 }); else setTimeout(fn, 200);
};
idle(() => {
  initCalculator(reduced);
  initPilotForm();
  initTabs(reduced);
  ScrollTrigger.refresh();
});

/* Page-load moment: the sample offer card arrives and its figures count up.
   The headline is never hidden, so it paints immediately (LCP). */
const card = document.querySelector<HTMLElement>('.offer');
if (card) {
  if (reduced) {
    gsap.set(card, { autoAlpha: 1, y: 0 });
  } else {
    const tl = gsap.timeline({ delay: 0.9 });
    tl.fromTo(card, { autoAlpha: 0, y: 26 }, { autoAlpha: 1, y: 0, duration: 0.9, ease: 'power3.out' });
    card.querySelectorAll<HTMLElement>('[data-count]').forEach((el) => {
      const end = Number(el.dataset.count);
      const o = { v: 0 };
      tl.to(o, { v: end, duration: 1.1, ease: 'power2.out', onUpdate: () => { el.textContent = `${el.dataset.prefix ?? ''}${Math.round(o.v).toLocaleString('en-GB')}`; } }, '<0.15');
    });
    tl.from(card.querySelector('.verdict'), { scale: 0.6, autoAlpha: 0, duration: 0.6, ease: 'back.out(2.4)' }, '-=0.4');
  }
}

/* Empty-running figure: flag the empty trucks once, when the grid comes into view. */
const fleet = document.querySelector('.fleet');
if (fleet && !reduced) {
  new IntersectionObserver((entries, obs) => {
    if (entries[0].isIntersecting) { fleet.classList.add('is-live'); obs.disconnect(); }
  }, { threshold: 0.5 }).observe(fleet);
}

/* Primary buttons lean towards the pointer a little (uses `translate`, so the
   CSS press effect on `transform` keeps working). */
if (!reduced && window.matchMedia('(hover: hover) and (pointer: fine)').matches) {
  document.querySelectorAll<HTMLElement>('.hero .btn--primary, .pform__submit').forEach((btn) => {
    let x = 0, y = 0, tx = 0, ty = 0, raf = 0;
    const loop = () => {
      x += (tx - x) * 0.18; y += (ty - y) * 0.18;
      btn.style.translate = `${x.toFixed(2)}px ${y.toFixed(2)}px`;
      raf = Math.abs(tx - x) + Math.abs(ty - y) > 0.08 ? requestAnimationFrame(loop) : 0;
    };
    const kick = () => { if (!raf) raf = requestAnimationFrame(loop); };
    btn.addEventListener('pointermove', (e) => {
      const r = btn.getBoundingClientRect();
      tx = (e.clientX - r.left - r.width / 2) * 0.16;
      ty = (e.clientY - r.top - r.height / 2) * 0.28;
      kick();
    });
    btn.addEventListener('pointerleave', () => { tx = 0; ty = 0; kick(); });
  });
}

/* Fonts can change line breaks after load: re-measure scroll positions. */
document.fonts?.ready.then(() => idle(() => ScrollTrigger.refresh()));
