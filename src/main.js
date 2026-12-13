import './styles/base.css';
import './styles/nav.css';
import './styles/sections/index.css';

import Lenis from 'lenis';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { initNav } from './js/nav.js';
import { initWhatYouWillDo } from './js/what-you-will-do.js';
import { initGrid } from './js/grid.js';
import { initScrollbar } from './js/scrollbar.js';
import { initCursor } from './js/cursor.js';
import { initFaq } from './js/faq.js';
import { initBoil } from './js/boil.js';
import { initPinSway } from './js/pin-sway.js';
import { initIntro } from './js/intro.js';
import { initWywdMotion } from './js/wywd-motion.js';
import { initWywdIntro } from './js/wywd-intro.js';
import { initGetCards } from './js/get-cards.js';
import { initDashLine } from './js/dash-line.js';
import { initSectionTones } from './js/section-tones.js';
import { initFooterReveal } from './js/footer-reveal.js';

gsap.registerPlugin(ScrollTrigger);

// Smooth scroll, driven by GSAP's ticker so ScrollTrigger stays in sync
const lenis = new Lenis({ lerp: 0.12, smoothWheel: true, wheelMultiplier: 0.85 });   // wheel & touchpad: 15% slower
lenis.on('scroll', ScrollTrigger.update);
gsap.ticker.add((t) => lenis.raf(t * 1000));
gsap.ticker.lagSmoothing(0);

// Root scale is set inline in index.html; refresh pinned sections when it changes
let lastW = document.documentElement.clientWidth;
const onWidth = () => {
  const w = document.documentElement.clientWidth;
  if (w !== lastW) { lastW = w; ScrollTrigger.refresh(); }
};
addEventListener('resize', onWidth);
new ResizeObserver(onWidth).observe(document.documentElement);

initIntro();
initNav(lenis);
// footer "Back to top ↑": glide back to the start of the page
document.querySelectorAll('[data-to-top]').forEach((el) => {
  const go = () => lenis.scrollTo(0, { duration: 2, easing: (t) => 1 - (1 - t) ** 4 });
  el.addEventListener('click', go);
  el.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(); } });
});
initWywdIntro();
initWhatYouWillDo(lenis);
initGetCards();   // after the pinned sections above it, so its start accounts for their pin space
initSectionTones();
initFooterReveal();
initDashLine();
initWywdMotion();
initFaq();
// the 3D sticky notes bring three.js (most of the script weight): loaded on the side, after the page is up
import('./js/sticky-notes.js').then((m) => m.initStickyNotes());
initBoil();
initPinSway();
initGrid();
initScrollbar(lenis);
initCursor();

document.fonts?.ready.then(() => ScrollTrigger.refresh());
