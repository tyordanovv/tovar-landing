import { gsap } from 'gsap';
import { PRESETS, compute, fmt, advice, VERDICT_TEXT, type TripInput } from './calc-model';

const KEYS: (keyof TripInput)[] = ['price', 'loaded', 'empty', 'cons', 'diesel', 'tolls', 'running', 'target'];
const STORE = 'tovar-calc-v1';

export function initCalculator(reduced: boolean) {
  const root = document.querySelector<HTMLElement>('[data-calc]');
  if (!root) return;
  const section = root.closest<HTMLElement>('.calc')!;
  const q = <T extends Element>(s: string) => section.querySelector<T>(s);
  const out = (k: string) => section.querySelector<HTMLElement>(`[data-out="${k}"]`);
  const rig = (k: string) => section.querySelector<HTMLElement>(`[data-rig="${k}"]`);
  const inputs = Object.fromEntries(KEYS.map((k) => [k, q<HTMLInputElement>(`#c-${k}`)!])) as Record<keyof TripInput, HTMLInputElement>;
  const range = q<HTMLInputElement>('#c-price-range')!;
  const result = q<HTMLElement>('.result')!;
  const sign = out('verdict')!;
  const presetBtns = Array.from(section.querySelectorAll<HTMLButtonElement>('[data-preset]'));
  const saved = q<HTMLElement>('[data-saved]');
  let activePreset: string | null = 'rtm-sof';

  const read = (): TripInput => Object.fromEntries(KEYS.map((k) => [k, parseFloat(inputs[k].value.replace(',', '.'))])) as unknown as TripInput;
  const write = (v: TripInput) => KEYS.forEach((k) => { inputs[k].value = String(v[k]); });

  // Animated numbers: tween from the shown value to the new one.
  const shown: Record<string, number> = {};
  const tweenText = (key: string, value: number, format: (v: number) => string) => {
    const el = out(key);
    if (!el) return;
    const from = shown[key] ?? value;
    shown[key] = value;
    if (reduced || from === value) { el.textContent = format(value); return; }
    const o = { v: from };
    gsap.to(o, { v: value, duration: 0.5, ease: 'power2.out', overwrite: true, onUpdate: () => { el.textContent = format(o.v); } });
  };

  let lastVerdict = result.dataset.verdict;
  const render = (save = true) => {
    const i = read();
    const r = compute(i);
    const total = Math.max(i.price || 0, r.cost) || 1;
    const pc = (v: number) => `${Math.max(0, (v / total) * 100).toFixed(2)}%`;

    tweenText('margin', r.margin, fmt.eur);
    tweenText('margin2', r.margin, fmt.eur);
    tweenText('peekMargin', r.margin, fmt.eur);
    tweenText('pct', r.pct, fmt.pct);
    tweenText('peekPct', r.pct, fmt.pct);
    tweenText('fuel', r.fuel, fmt.eur);
    tweenText('tolls', r.tolls, fmt.eur);
    tweenText('running', r.running, fmt.eur);
    tweenText('perKm', r.perKm, fmt.eur2);
    tweenText('perLoaded', r.perLoaded, fmt.eur2);
    tweenText('costKm', r.costKm, fmt.eur2);
    tweenText('minPrice', r.minPrice, fmt.eur);
    out('advice')!.textContent = advice(r, i);
    out('peekVerdict')!.textContent = VERDICT_TEXT[r.verdict];

    if (r.verdict !== lastVerdict) {
      result.dataset.verdict = r.verdict;
      sign.textContent = VERDICT_TEXT[r.verdict];
      if (!reduced) { sign.classList.remove('is-bump'); void sign.offsetWidth; sign.classList.add('is-bump'); }
      lastVerdict = r.verdict;
    }

    // The truck: trailer length is the price, the load is the cost.
    rig('trailer')!.style.width = pc(i.price || 0);
    rig('load')!.style.width = `calc(${pc(r.cost)} - 6px)`;
    const share = (v: number) => (r.cost > 0 ? `${((v / r.cost) * 100).toFixed(2)}%` : '0%');
    rig('fuel')!.style.flexBasis = share(r.fuel);
    rig('tolls')!.style.flexBasis = share(r.tolls);
    rig('running')!.style.flexBasis = share(r.running);
    const m = rig('margin')!;
    m.style.right = `calc(${pc(r.cost)} + 2px)`;
    m.style.width = `max(0px, calc(${pc(Math.max(0, r.margin))} - 12px))`;
    const loss = rig('loss')!;
    loss.style.right = pc(i.price || 0);
    loss.style.width = pc(Math.max(0, -r.margin));

    range.value = String(i.price || 0);
    range.style.setProperty('--p', `${(((i.price || 0) - 500) / 5500) * 100}%`);

    if (save) {
      try { localStorage.setItem(STORE, JSON.stringify({ v: i, p: activePreset })); if (saved) saved.hidden = false; } catch { /* storage unavailable */ }
    }
  };

  const selectPreset = (id: string | null) => {
    activePreset = id;
    presetBtns.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.preset === id)));
  };

  for (const k of KEYS) inputs[k].addEventListener('input', () => { selectPreset(null); render(); });
  range.addEventListener('input', () => { inputs.price.value = range.value; selectPreset(null); render(); });
  presetBtns.forEach((b) => b.addEventListener('click', () => {
    const p = PRESETS[b.dataset.preset!];
    write(p); selectPreset(b.dataset.preset!); render();
  }));
  section.querySelector('[data-reset]')?.addEventListener('click', () => {
    const id = activePreset ?? 'rtm-sof';
    write(PRESETS[id]); selectPreset(id); render(false);
    try { localStorage.removeItem(STORE); } catch { /* ignore */ }
    if (saved) saved.hidden = true;
  });

  // Restore the visitor's own figures, if any.
  try {
    const s = JSON.parse(localStorage.getItem(STORE) || 'null');
    if (s?.v) { write(s.v); selectPreset(s.p ?? null); if (saved) saved.hidden = false; }
  } catch { /* ignore */ }
  render(false);

  // Phones: keep the result visible in a slim bar while the inputs are used.
  const form = q<HTMLElement>('.calc__form');
  if (form && 'IntersectionObserver' in window) {
    const card = result;
    let formIn = false, cardIn = true;
    const update = () => section.classList.toggle('is-peeking', formIn && !cardIn);
    new IntersectionObserver(([e]) => { formIn = e.isIntersecting; update(); }, { threshold: 0.05 }).observe(form);
    new IntersectionObserver(([e]) => { cardIn = e.isIntersecting; update(); }, { threshold: 0.15 }).observe(card);
  }
}
