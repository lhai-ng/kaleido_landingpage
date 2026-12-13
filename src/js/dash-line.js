// "Why a beta?" (dark section): the dashed line that runs from note to note draws itself as the page
// scrolls. Each dash is drawn along its own direction, one after the other along the line (not a
// horizontal wipe), so every dash stays clean and follows the curve. The SVG is inlined (one
// <path> per dash) in place of the image; it is rebuilt when the breakpoint swaps the drawing.
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);
const NS = 'http://www.w3.org/2000/svg';

async function build(pic, img) {
  const src = img.currentSrc || img.src;
  if (pic.dataset.lineSrc === src) return pic._dashes;
  const text = await (await fetch(src)).text();
  const doc = new DOMParser().parseFromString(text, 'image/svg+xml');
  const from = doc.querySelector('svg'), path = doc.querySelector('path');
  pic.querySelector('svg.dash-line')?.remove();
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('class', 'dash-line');
  svg.setAttribute('viewBox', from.getAttribute('viewBox'));
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('preserveAspectRatio', 'none');   // same box as the image it replaces
  svg.setAttribute('fill', 'none');
  for (const a of ['stroke', 'stroke-width', 'stroke-linecap', 'stroke-linejoin']) {
    if (path.hasAttribute(a)) svg.setAttribute(a, path.getAttribute(a));
  }
  pic.appendChild(svg);
  // one dash = one "M…" sub-path
  const dashes = path.getAttribute('d').split(/(?=M)/).map((d) => d.trim()).filter(Boolean).map((d) => {
    const p = document.createElementNS(NS, 'path');
    p.setAttribute('d', d);
    svg.appendChild(p);
    const len = p.getTotalLength();
    const a = p.getPointAtLength(0), b = p.getPointAtLength(len);
    // the line only goes downward: a dash written bottom-up is drawn from its other end
    const rev = a.y > b.y + 0.01;
    p.setAttribute('pathLength', '1');
    p.style.strokeDasharray = '1 1';
    return { p, rev, y: Math.min(a.y, b.y) };
  });
  dashes.sort((m, n) => m.y - n.y);
  img.style.visibility = 'hidden';
  pic.dataset.lineSrc = src;
  return (pic._dashes = dashes);
}

// t: 0..1 of the whole line -> each dash drawn in turn, from its start to its end
function draw(dashes, t) {
  const n = dashes.length;
  dashes.forEach((d, i) => {
    const k = Math.min(1, Math.max(0, t * n - i));
    d.p.style.strokeDashoffset = d.rev ? `${k - 1}` : `${1 - k}`;
  });
}

export function initDashLine() {
  const pic = document.querySelector('.s-wontdark .k20');
  const img = pic?.querySelector('img');
  if (!img) return;
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const state = { t: 0 };
  let dashes = [];
  const render = () => draw(dashes, state.t);
  const load = async () => {
    try { dashes = await build(pic, img); render(); } catch { img.style.visibility = ''; }
  };
  img.complete ? load() : img.addEventListener('load', load, { once: true });
  img.addEventListener('load', load);   // breakpoint swapped the drawing (picture <source>)

  gsap.to(state, {
    t: 1,
    ease: 'none',
    onUpdate: render,
    scrollTrigger: {
      trigger: pic,
      start: 'top 75%',
      end: 'bottom 75%',
      scrub: 0.6,
      invalidateOnRefresh: true,
    },
  });
}
