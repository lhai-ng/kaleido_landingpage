import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

// FAQ accordion: opening one question closes the others.
// The +/- icon has two bars (plus = 0°/90°): opening turns it through an x into a minus
// (0°/180°) in one smooth motion; closing plays it backwards.
const OPEN = { duration: 0.5, ease: 'power3.inOut' };

export function initFaq() {
  const items = [...document.querySelectorAll('.s-faq .faq-item')];
  if (!items.length) return;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let refresh;
  const relayout = () => { clearTimeout(refresh); refresh = setTimeout(() => ScrollTrigger.refresh(), 60); };

  const rows = items.map((item) => {
    const btn = item.querySelector('.faq-btn');
    const panel = item.querySelector('.faq-a');
    const [a, b] = item.querySelectorAll('.fq i');
    // One continuous motion driven by a single progress value t (0 = plus, 1 = minus):
    // bar B turns steadily 90° → 180°, while bar A rises 0° → 45° and settles back to 0°
    // along a sine. At t = 0.5 they form an x (45°/135°), with no pause between the phases.
    const state = { t: 0 };
    const draw = () => {
      gsap.set(a, { rotation: 45 * Math.sin(Math.PI * state.t) });
      gsap.set(b, { rotation: 90 + 90 * state.t });
    };
    draw();
    const icon = gsap.to(state, { t: 1, duration: 0.55, ease: 'power2.inOut', paused: true, onUpdate: draw });
    const row = { item, btn, panel, icon, open: btn.getAttribute('aria-expanded') === 'true' };
    if (row.open) icon.progress(1);
    else gsap.set(panel, { height: 0 });
    btn.addEventListener('click', () => set(row, !row.open));
    return row;
  });

  function set(row, open) {
    if (open) rows.forEach((r) => r !== row && r.open && set(r, false));
    row.open = open;
    row.btn.setAttribute('aria-expanded', String(open));
    row.item.classList.toggle('is-open', open);
    if (reduce) {
      row.icon.progress(open ? 1 : 0);
      row.panel.hidden = !open;
      gsap.set(row.panel, { height: open ? 'auto' : 0 });
      relayout();
      return;
    }
    open ? row.icon.play() : row.icon.reverse();
    row.panel.hidden = false;
    gsap.killTweensOf(row.panel);
    gsap.to(row.panel, {
      height: open ? 'auto' : 0,
      ...OPEN,
      onComplete() { if (!open) row.panel.hidden = true; relayout(); },
    });
  }
}
