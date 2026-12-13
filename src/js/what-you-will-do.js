// "What you will do" - the strip of 4 cards (A B C D) on a horizontal track (the intro frame is its own section).
//   desktop (>=1024): drag sideways with hand cursors and a "Drag" label under them (Draggable + inertia)
//   tablet (600-1023): section pins, vertical scroll drives the track sideways, then releases
//   mobile (<600): panels simply stack (CSS only)
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { Draggable } from 'gsap/Draggable';
import { InertiaPlugin } from 'gsap/InertiaPlugin';
import { cursor } from './cursor.js';

gsap.registerPlugin(ScrollTrigger, Draggable, InertiaPlugin);

export function initWhatYouWillDo() {
  const viewport = document.querySelector('[data-wywd]');
  if (!viewport) return;
  const section = viewport.closest('.wywd');
  const track = viewport.querySelector('[data-wywd-track]');
  const span = () => Math.max(0, track.scrollWidth - viewport.clientWidth);

  // lift the strip 4rem while travelling from the A/B view to the C/D view (see wywd.css)
  const ab = track.querySelector('.s-wywd-ab');
  let lastP = -1;
  const lift = () => {
    if (!ab || innerWidth < 600) return;
    const x = -gsap.getProperty(track, 'x');
    const p = gsap.utils.clamp(0, 1, x / ab.offsetWidth);
    if (Math.abs(p - lastP) < 0.0005) return;
    lastP = p;
    track.style.setProperty('--wy', (-4 * p).toFixed(3) + 'rem');
  };
  gsap.ticker.add(lift);

  const mm = gsap.matchMedia();

  // ---------- desktop: drag ----------
  mm.add('(min-width: 1024px)', () => {
    const [drag] = Draggable.create(track, {
      type: 'x',
      inertia: true,
      edgeResistance: 0.85,
      dragResistance: 0,
      bounds: { minX: -span(), maxX: 0 },
      allowContextMenu: true,
      zIndexBoost: false,
      cursor: false, // hand cursors come from cursor.js
      activeCursor: false,
      onPress() { cursor.hold('grabbing', 'Drag'); viewport.classList.add('is-dragging'); },
      onRelease(e) { cursor.release(document.elementFromPoint(e.clientX, e.clientY)); viewport.classList.remove('is-dragging'); },
    });

    // the cards swing on their pins as the strip moves: see wywd-motion.js

    const onResize = () => {
      drag.applyBounds({ minX: -span(), maxX: 0 });
    };
    addEventListener('resize', onResize);

    // hand cursor + "Drag" label while over the strip (see cursor.js)
    viewport.dataset.cursor = 'grab';
    viewport.dataset.cursorLabel = 'Drag';

    // keyboard: arrow keys switch between the A/B and C/D views
    viewport.tabIndex = 0;
    const key = (e) => {
      if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
      e.preventDefault();
      // two resting views: A/B and C/D
      const x = e.key === 'ArrowRight' ? -span() : 0;
      gsap.to(track, { x, duration: 0.8, ease: 'power3.inOut', onUpdate: () => drag.update() });
    };
    viewport.addEventListener('keydown', key);

    return () => {
      drag.kill();
      removeEventListener('resize', onResize);
      viewport.removeEventListener('keydown', key);
      viewport.removeAttribute('tabindex');
      delete viewport.dataset.cursor;
      delete viewport.dataset.cursorLabel;
      gsap.set(track, { clearProps: 'transform' });
    };
  });

  // ---------- tablet: pinned horizontal scroll ----------
  mm.add('(min-width: 600px) and (max-width: 1023.98px)', () => {
    const tween = gsap.to(track, {
      x: () => -span(),
      ease: 'none',
      scrollTrigger: {
        trigger: section,
        start: 'top top',
        end: () => '+=' + span(),
        pin: true,
        scrub: 0.6,
        invalidateOnRefresh: true,
        anticipatePin: 1,
      },
    });
    return () => { tween.scrollTrigger?.kill(); tween.kill(); gsap.set(track, { clearProps: 'transform' }); };
  });
}
