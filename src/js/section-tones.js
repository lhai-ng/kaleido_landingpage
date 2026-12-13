// Moving between the light and the dark part of the page, on scroll:
//
// 1. "A note on scores" -> "Why a beta?": at the end of the scores section both sections are held.
//    The Kaleido mark rises from the bottom centre and grows, its hexagons turning in opposite
//    directions all the way; inside it only the section's paper and grid remain. Its dot is a window
//    onto the beta section lying over it, and opens from the bottom centre until "Why a beta?" fills
//    the screen.
// 2. Leaving the dark part (end of the beta notes -> Pricing): no hard edge; both sections' background
//    and grid blend from navy to paper while the pricing section comes up, and the beta notes' text,
//    button and dashed line swap to the opposite colours with it.
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

const PAPER = '#f5f1ec', INK = '#111236';
const GRID_INK = 'rgba(17,18,54,0.1)', GRID_PAPER = 'rgba(245,241,236,0.1)';
const NS = 'http://www.w3.org/2000/svg';
const clamp = (v) => Math.min(1, Math.max(0, v));
const inOut = (t) => (t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2);

// the mark (public/assets/kaleido-mark.svg), centred on 0,0: outer hexagon r 18.8, inner 12.8, circle 3.6
const OUTER = 'M0 -18.8L18.8 -9V9L0 18.8L-18.8 9V-9Z';
const INNER = 'M0 -12.8L12.8 -6V6L0 12.8L-12.8 6V-6Z';
const DOT = 3.6;

function buildMark() {
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('class', 'logo-wipe');
  svg.setAttribute('aria-hidden', 'true');
  // inside the outer hexagon: the section's paper and its grid lines only (its content is covered);
  // outside it the section shows as it is. The mask hides everything inside the opening dot, where
  // the beta section shows.
  svg.innerHTML = `
    <defs><mask id="lw-hole" maskUnits="userSpaceOnUse">
      <rect class="lw-r" x="0" y="0" fill="#fff"/><circle class="lw-c" r="1" fill="#000"/>
    </mask>
    <clipPath id="lw-hex"><path class="lw-h" d="${OUTER}"/></clipPath></defs>
    <g mask="url(#lw-hole)"><g clip-path="url(#lw-hex)">
      <rect class="lw-bg" x="0" y="0"/><g class="lw-grid"></g>
    </g></g>
    <g mask="url(#lw-hole)" fill="none" stroke="${INK}" stroke-linejoin="round">
      <path class="lw-o" d="${OUTER}" stroke-width="1.4"/>
      <path class="lw-i" d="${INNER}" stroke-opacity="0.55" stroke-width="1"/>
    </g>`;
  document.body.appendChild(svg);
  return svg;
}

function scoresToBeta() {
  const scores = document.querySelector('.s-scores'), beta = document.querySelector('.s-beta');
  if (!scores || !beta) return;
  const svg = buildMark();
  const rect = svg.querySelector('.lw-r'), hole = svg.querySelector('.lw-c');
  const outer = svg.querySelector('.lw-o'), inner = svg.querySelector('.lw-i');
  const hex = svg.querySelector('.lw-h'), bg = svg.querySelector('.lw-bg'), grid = svg.querySelector('.lw-grid');

  // a copy of the scores section's grid lines (js/grid.js draws them as <i> elements) where they are
  // on screen now (the section is held still, but js/grid.js may redraw them on a refresh)
  const copyGrid = (vw, vh) => {
    bg.setAttribute('width', vw); bg.setAttribute('height', vh);
    bg.setAttribute('fill', getComputedStyle(scores).backgroundColor);
    const out = [];
    for (const g of scores.querySelectorAll('.grid.gv, .grid.gh')) {
      const fill = getComputedStyle(g).color;
      const lines = g.children.length ? g.children : [];
      for (const l of lines) {
        const r = l.getBoundingClientRect();
        if (r.right < 0 || r.left > vw || r.bottom < 0 || r.top > vh) continue;
        out.push(`<rect x="${r.left.toFixed(2)}" y="${r.top.toFixed(2)}" width="${r.width.toFixed(2)}" height="${r.height.toFixed(2)}" fill="${fill}"/>`);
      }
    }
    grid.innerHTML = out.join('');
  };

  // The beta section is pulled up one screen so it lies over the last screen of "A note on scores",
  // clipped to a circle: it is the mark's dot. Both are held for the whole scene, one timeline.
  beta.classList.add('is-reveal');

  const st = { p: 0 };
  const render = () => {
    const p = st.p, vw = innerWidth, vh = innerHeight;
    const on = p > 0.001 && p < 0.999;
    svg.style.visibility = on ? 'visible' : 'hidden';
    if (p >= 0.999) { beta.style.clipPath = 'none'; return; }
    const rise = inOut(clamp(p / 0.55));                   // mark comes up and grows
    const open = inOut(clamp((p - 0.4) / 0.6));            // dot opens onto the beta section
    const far = Math.hypot(vw / 2, vh);                    // bottom centre -> top corners
    const k0 = (0.16 * Math.min(vw, vh)) / 18.8;
    const k1 = (0.9 * far) / 16.3;
    const k = k0 * (k1 / k0) ** rise * (1 + 1.5 * open);
    const cx = vw / 2, cy = vh + 19 * k0 * (1 - rise);     // from below the screen to its bottom edge
    // keeps turning the whole way, slowing down, upright again as the beta section takes over
    const rot = 360 * (1 - p) ** 1.4;
    const r = DOT * k + (1.05 * far - DOT * k) * open;     // dot radius -> past the corners
    const b = beta.getBoundingClientRect();
    beta.style.clipPath = p > 0.001 ? `circle(${r.toFixed(1)}px at ${(cx - b.left).toFixed(1)}px ${(cy - b.top).toFixed(1)}px)` : 'circle(0px at 50% 100%)';
    if (!on) return;
    svg.setAttribute('viewBox', `0 0 ${vw} ${vh}`);
    rect.setAttribute('width', vw); rect.setAttribute('height', vh);
    copyGrid(vw, vh);
    outer.setAttribute('transform', `translate(${cx} ${cy}) rotate(${rot}) scale(${k})`);
    hex.setAttribute('transform', `translate(${cx} ${cy}) rotate(${rot}) scale(${k})`);
    inner.setAttribute('transform', `translate(${cx} ${cy}) rotate(${-rot}) scale(${k})`);
    hole.setAttribute('transform', `translate(${cx} ${cy}) scale(${r})`);
  };

  const dur = () => innerHeight * 2;
  // "A note on scores" stays put behind the mark (no extra space: the beta pin gives the scroll room)
  ScrollTrigger.create({ trigger: scores, start: 'bottom bottom', end: () => `+=${dur()}`, pin: true, pinSpacing: false });
  const st2 = ScrollTrigger.create({
    trigger: beta,
    start: 'top top',
    end: () => `+=${dur()}`,
    pin: true,
    scrub: true,
    animation: gsap.to(st, { p: 1, ease: 'none', onUpdate: render }),
    invalidateOnRefresh: true,
    onRefresh: render,
  });
  if (import.meta.env.DEV) window.__logoWipe = st2;     // for checking in the browser
  render();
  addEventListener('resize', render);
}

function darkToLight() {
  const dark = document.querySelector('.s-wontdark'), light = document.querySelector('.s-pricing');
  if (!dark || !light) return;
  const tl = gsap.timeline({ defaults: { ease: 'none' } });
  // no fading out: the section's own text, button and dashed line turn over with the background,
  // so they stay readable against it all the way (light on navy -> ink on paper)
  const q = (sel) => dark.querySelectorAll(sel);
  const SWAP = 1, AT = 0;   // in step with the background, all the way
  tl.fromTo([dark, light], { backgroundColor: INK, '--gc': GRID_PAPER }, { backgroundColor: PAPER, '--gc': GRID_INK, duration: 1 }, 0)
    .fromTo(q('.k1, .k2, .k3, .k4, .k5'), { color: '#ffffff' }, { color: INK, duration: SWAP }, AT)
    .fromTo(q('.k9, .k10'), { color: PAPER }, { color: INK, duration: SWAP }, AT)
    .fromTo(q('.k7'), { backgroundColor: PAPER }, { backgroundColor: INK, duration: SWAP }, AT)
    .fromTo(q('.k8'), { color: INK }, { color: PAPER, duration: SWAP }, AT)
    .fromTo(dark, { '--dash': PAPER }, { '--dash': INK, duration: SWAP }, AT)
    // the "Pricing" title comes in under the same light: it turns over with the text above it
    .fromTo(light.querySelectorAll('.k1'), { color: '#ffffff' }, { color: INK, duration: SWAP }, AT);
  ScrollTrigger.create({
    trigger: light,
    start: 'top bottom',
    end: 'top 60%',
    scrub: 0.5,
    animation: tl,
    invalidateOnRefresh: true,
  });
}

export function initSectionTones() {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  scoresToBeta();
  darkToLight();
}
