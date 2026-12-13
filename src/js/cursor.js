// Custom cursor (mouse / trackpad only). The system cursor is hidden and these images follow the pointer.
// States: arrow (default), pointer (links/buttons), grab, grabbing, plus an optional label under the hand ("Drag").
// Changing between the two families (arrow/pointer <-> grab/grabbing): the current image scales down to 0,
// then the new one scales up to 1. Inside a family (arrow <-> pointer, grab <-> grabbing) it swaps at once.
// Every change kills the running timeline and starts from the current scales, so a fast change in the middle of
// a transition carries on from where it is instead of stacking a second animation on top.
//
// Where it comes from:
//   - hover: the closest element with data-cursor="grab" (and data-cursor-label="Drag") under the pointer,
//            otherwise pointer over links and buttons
//   - hold(state): forced while something is pressed (dragging), until release()
import { gsap } from 'gsap';

const IMGS = {
  // name: [1x width, 1x height, hotspot x, hotspot y]
  arrow: [22, 24, 2, 2],
  pointer: [24, 28, 9, 1],
  grab: [37, 33, 18, 16],
  grabbing: [37, 25, 18, 12],
};

let root, els = {}, label, tl;
const FAMILY = { arrow: 'a', pointer: 'a', grab: 'h', grabbing: 'h' };
const CLICKABLE = 'a[href], button, [role="button"], summary, label[for], select';

let shown = null;          // { state, label } currently targeted
let held = null;           // forced state while pressing
let hover = { state: 'arrow', label: null };
let inside = false;
let px = -1, py = -1;     // last pointer position (viewport)

const fine = () => matchMedia('(hover: hover) and (pointer: fine)').matches;

function build() {
  root = document.createElement('div');
  root.className = 'cur';
  root.setAttribute('aria-hidden', 'true');
  for (const [name, [w, h, hx, hy]] of Object.entries(IMGS)) {
    const img = new Image(w, h);
    img.src = `/assets/cursor/${name}.png`;
    img.srcset = `/assets/cursor/${name}.png 1x, /assets/cursor/${name}@2x.png 2x, /assets/cursor/${name}@3x.png 3x`;
    img.alt = '';
    img.draggable = false;
    img.className = 'cur__img';
    img.style.cssText = `left:${-hx}px;top:${-hy}px;transform-origin:${hx}px ${hy}px`;
    root.appendChild(img);
    els[name] = img;
  }
  label = document.createElement('div');
  label.className = 'cur__label';
  root.appendChild(label);
  gsap.set([...Object.values(els), label], { scale: 0 });
  gsap.set(label, { xPercent: -50 });   // labels of any length stay centred under the hand
  document.body.appendChild(root);
}

function go(state, text = null) {
  if (shown && shown.state === state && shown.label === text) return;

  const prev = shown;
  shown = { state, label: text };
  if (text) label.textContent = text;

  tl?.kill();
  tl = gsap.timeline();
  const target = els[state] || null;
  const outs = Object.values(els).filter((el) => el !== target && gsap.getProperty(el, 'scale') > 0.001);

  // same family: swap at once, keeping whatever size the cursor is at right now
  if (target && prev && FAMILY[prev.state] === FAMILY[state]) {
    const now = Math.max(gsap.getProperty(target, 'scale'), ...outs.map((el) => gsap.getProperty(el, 'scale')));
    gsap.set(outs, { scale: 0 });
    gsap.set(target, { scale: now });
    if (now < 1) tl.to(target, { scale: 1, duration: 0.3 * (1 - now) + 0.1, ease: 'back.out(2.2)' }, 0);
    const labelScale = text ? (state === 'grabbing' ? 0.9 : 1) : 0;
    tl.to(label, { scale: labelScale, duration: 0.15, ease: 'power2.out' }, 0);
    return;
  }
  const inAt = outs.length ? 0.12 : 0;

  if (outs.length) tl.to(outs, { scale: 0, duration: 0.16, ease: 'power2.in' }, 0);
  if (target) tl.to(target, { scale: 1, duration: 0.3, ease: 'back.out(2.2)' }, inAt);

  const labelScale = text ? (state === 'grabbing' ? 0.9 : 1) : 0;
  tl.to(label, text
    ? { scale: labelScale, duration: 0.3, ease: 'back.out(2)' }
    : { scale: 0, duration: 0.16, ease: 'power2.in' }, text ? inAt : 0);
}

const resolve = () => {
  if (!inside) return go(null);
  if (held) return go(held.state, held.label);
  go(hover.state, hover.label);
};

function readHover(target) {
  const el = target instanceof Element ? target.closest('[data-cursor]') : null;
  if (el) { hover = { state: el.dataset.cursor, label: el.dataset.cursorLabel || null }; return; }
  const click = target instanceof Element ? target.closest(CLICKABLE) : null;
  hover = { state: click ? 'pointer' : 'arrow', label: null };
}

export const cursor = {
  hold(state, text = null) { held = { state, label: text }; resolve(); },
  release(target) { held = null; if (target) readHover(target); resolve(); },
};

export function initCursor() {
  if (!fine()) return;
  build();
  document.documentElement.classList.add('has-cursor');

  addEventListener('pointermove', (e) => {
    if (e.pointerType === 'touch') return;
    px = e.clientX; py = e.clientY;
    gsap.set(root, { x: px, y: py });
    if (!inside) inside = true;
    readHover(e.target);
    resolve();
  }, { passive: true });

  // the page can move under a still pointer (wheel, keys, smooth scroll, the card strip sliding):
  // look again at what is under it, once per frame
  let queued = false;
  const recheck = () => {
    if (queued || !inside || px < 0) return;
    queued = true;
    requestAnimationFrame(() => {
      queued = false;
      readHover(document.elementFromPoint(px, py));
      resolve();
    });
  };
  addEventListener('scroll', recheck, { passive: true });
  addEventListener('wheel', recheck, { passive: true });
  gsap.ticker.add(() => { if (held === null && inside) recheck(); });

  // safety net: whatever was pressed, letting go of the button ends the held state
  const letGo = (e) => {
    if (!held) return;
    held = null;
    readHover(document.elementFromPoint(e.clientX, e.clientY));
    resolve();
  };
  addEventListener('pointerup', letGo, true);
  addEventListener('pointercancel', letGo, true);

  // pointer leaves the window: shrink away; it comes back on the next move
  document.documentElement.addEventListener('pointerleave', () => { inside = false; resolve(); });
  addEventListener('blur', () => { inside = false; resolve(); });
}
