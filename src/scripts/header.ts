import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

/** Header: tone follows the band underneath, hides while reading down, nav marker follows the section. */
export function initHeader(reduced: boolean) {
  const hdr = document.querySelector<HTMLElement>('.hdr');
  if (!hdr) return;

  // Tone: which band sits under the header right now?
  const bands: [string, string][] = [
    ['.journey', 'blue'], ['.empty', 'paper'], ['.svc', 'paper'], ['.calc', 'paper'], ['.trust', 'night'],
    ['.aud', 'paper'], ['.faq', 'paper'], ['.pilot', 'orange'], ['.ftr', 'night'], ['.nf', 'paper'],
  ];
  for (const [sel, tone] of bands) {
    const el = document.querySelector(sel);
    if (!el) continue;
    ScrollTrigger.create({
      trigger: el, start: 'top 32px', end: 'bottom 32px',
      onToggle: (self) => { if (self.isActive) hdr.dataset.tone = tone; },
    });
  }

  // Scrolled state and hide-on-scroll-down
  let lastY = window.scrollY;
  ScrollTrigger.create({
    start: 0, end: 'max',
    onUpdate: (self) => {
      const y = self.scroll();
      hdr.classList.toggle('is-scrolled', y > 24);
      const menuOpen = hdr.querySelector('.hdr__menu')?.getAttribute('aria-expanded') === 'true';
      if (!menuOpen && !reduced) hdr.classList.toggle('is-hidden', y > 480 && y > lastY + 2);
      if (y < lastY - 2) hdr.classList.remove('is-hidden');
      lastY = y;
    },
  });

  // Nav marker under the section in view
  const marker = hdr.querySelector<HTMLElement>('.hdr__marker');
  const nav = hdr.querySelector<HTMLElement>('.hdr__nav');
  const links = Array.from(hdr.querySelectorAll<HTMLAnchorElement>('[data-spy]'));
  const moveTo = (link: HTMLAnchorElement | null) => {
    links.forEach((l) => l.removeAttribute('aria-current'));
    if (!marker || !nav) return;
    if (!link) { gsap.to(marker, { opacity: 0, duration: 0.3 }); return; }
    link.setAttribute('aria-current', 'true');
    const r = link.getBoundingClientRect(), n = nav.getBoundingClientRect();
    gsap.to(marker, { x: r.left - n.left + 12, width: r.width - 24, opacity: 1, duration: reduced ? 0 : 0.45, ease: 'power3.out' });
  };
  for (const link of links) {
    const section = document.getElementById(link.dataset.spy!);
    if (!section) continue;
    ScrollTrigger.create({
      trigger: section, start: 'top 45%', end: 'bottom 45%',
      onToggle: (self) => { if (self.isActive) moveTo(link); else if (links.every((l) => l === link || !l.hasAttribute('aria-current'))) moveTo(null); },
    });
  }

  // Mobile menu
  const btn = hdr.querySelector<HTMLButtonElement>('.hdr__menu');
  const menu = document.getElementById('menu');
  if (btn && menu) {
    const setOpen = (open: boolean) => {
      btn.setAttribute('aria-expanded', String(open));
      menu.hidden = !open;
      document.documentElement.style.overflow = open ? 'hidden' : '';
      if (open) {
        hdr.classList.remove('is-hidden');
        if (!reduced) gsap.from(menu.querySelectorAll('li'), { y: 18, opacity: 0, duration: 0.45, stagger: 0.05, ease: 'power3.out' });
        menu.querySelector<HTMLAnchorElement>('a')?.focus();
      }
    };
    btn.addEventListener('click', () => setOpen(btn.getAttribute('aria-expanded') !== 'true'));
    menu.addEventListener('click', (e) => { if ((e.target as HTMLElement).closest('a')) setOpen(false); });
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !menu.hidden) { setOpen(false); btn.focus(); } });
    window.matchMedia('(min-width: 981px)').addEventListener('change', (m) => { if (m.matches) setOpen(false); });
  }
}
