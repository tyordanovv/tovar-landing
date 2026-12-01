import { gsap } from 'gsap';

/** Accessible tabs (arrow keys, Home/End) with a sliding ink plate. */
export function initTabs(reduced: boolean) {
  document.querySelectorAll<HTMLElement>('[role="tablist"]').forEach((list) => {
    const tabs = Array.from(list.querySelectorAll<HTMLButtonElement>('[role="tab"]'));
    const ink = list.querySelector<HTMLElement>('.tabs__ink');
    const place = (tab: HTMLElement, animate = true) => {
      if (!ink) return;
      const lr = list.getBoundingClientRect(), tr = tab.getBoundingClientRect();
      ink.style.transition = animate && !reduced ? '' : 'none';
      ink.style.width = `${tr.width}px`;
      ink.style.transform = `translateX(${tr.left - lr.left - 5}px)`;
    };
    const select = (tab: HTMLButtonElement, focus = false) => {
      tabs.forEach((t) => {
        const on = t === tab;
        t.setAttribute('aria-selected', String(on));
        t.tabIndex = on ? 0 : -1;
        const panel = document.getElementById(t.getAttribute('aria-controls')!);
        if (!panel) return;
        if (on && panel.hidden) {
          panel.hidden = false;
          if (!reduced) gsap.from(panel.querySelectorAll('.panel__title, li'), { y: 14, opacity: 0, duration: 0.5, stagger: 0.06, ease: 'power3.out' });
        } else if (!on) panel.hidden = true;
      });
      place(tab);
      if (focus) tab.focus();
    };
    tabs.forEach((t, i) => {
      t.addEventListener('click', () => select(t));
      t.addEventListener('keydown', (e) => {
        const k = e.key;
        const next = k === 'ArrowRight' ? tabs[(i + 1) % tabs.length] : k === 'ArrowLeft' ? tabs[(i - 1 + tabs.length) % tabs.length] : k === 'Home' ? tabs[0] : k === 'End' ? tabs[tabs.length - 1] : null;
        if (next) { e.preventDefault(); select(next, true); }
      });
    });
    const current = tabs.find((t) => t.getAttribute('aria-selected') === 'true') ?? tabs[0];
    requestAnimationFrame(() => place(current, false));
    new ResizeObserver(() => place(tabs.find((t) => t.getAttribute('aria-selected') === 'true') ?? tabs[0], false)).observe(list);
  });
}
