// "What you will do": the four cards hang on the string by their pins.
//  - Cards are 3D paper: they swing around their pin (pointer brushing across them, or the strip
//    being dragged / scrolled sideways) and turn in depth toward the pointer, with light moving
//    across the surface. The text is the live HTML text on the card, so it follows the surface.
//  - The black string is drawn live: the pointer catches it, pulls it along, and when pulled too
//    far (or the pointer leaves) it snaps back and rings out between the pins like a real cord.
import { gsap } from 'gsap';

const PIN_IMGS = ['c04025d8840bc215', '5330489eff3c3df4', '2e463785d384d7aa', '50fbf7a36242da1a'];
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

// Screen point that an element turns about: its transform-origin. Stage elements use `0 0`
// (base.css), i.e. the untransformed top-left corner.
function originOf(el) {
  const prev = el.style.transform;
  el.style.transform = 'none';
  const r = el.getBoundingClientRect();
  const o = getComputedStyle(el).transformOrigin.split(' ').map(parseFloat);
  el.style.transform = prev;
  return [r.left + (o[0] || 0), r.top + (o[1] || 0)];
}

/* ------------------------------------------------------------------ cards */

class Card {
  constructor(el, pin) {
    this.el = el; this.pin = pin;
    this.angle = 0; this.vel = 0;        // swing around the pin (deg, deg/s)
    this.ry = 0; this.rx = 0;            // depth turn (deg)
    this.try = 0; this.trx = 0;          // depth turn target (pointer over the card)
    this.shade = document.createElement('div');
    this.shade.className = 'card-shade';
    this.shade.setAttribute('aria-hidden', 'true');
    el.appendChild(this.shade);
    this.measure();
  }

  // pivot = pin centre in the card's own (unrotated) box; base = the design's own tilt
  measure() {
    gsap.set(this.el, { clearProps: 'transform,transformOrigin' });
    this.base = gsap.getProperty(this.el, 'rotation');
    // the card keeps the design's own origin (so its tilt is exact) and is shifted so the pin stays put
    const p = this.pin.getBoundingClientRect(), [ox, oy] = originOf(this.el);
    this.origin = getComputedStyle(this.el).transformOrigin;
    this.qx = p.left + p.width / 2 - ox;
    this.qy = p.top + p.height * 0.45 - oy;
    this.apply();
  }

  hit(x, y) {
    const r = this.el.getBoundingClientRect();
    return x >= r.left && x <= r.right && y >= r.top && y <= r.bottom;
  }

  step(dt) {
    const v0 = this.vel;
    this.vel += (-70 * this.angle - 4.2 * this.vel) * dt;
    this.angle = Math.max(-12, Math.min(12, this.angle + this.vel * dt));
    const k = 1 - Math.exp(-dt * 9);
    this.ry += (this.try + this.angle * 0.2 - this.ry) * k;   // only a hint of depth while swinging
    this.rx += (this.trx - this.rx) * k;
    this.apply();
    if (this.note) this.note.kick(-(this.vel - v0) * 0.9);
    return Math.abs(this.angle) > 0.02 || Math.abs(this.vel) > 0.05
      || Math.abs(this.ry - this.try) > 0.03 || Math.abs(this.rx - this.trx) > 0.03 || this.try || this.trx;
  }

  apply() {
    const rad = this.angle * Math.PI / 180, cs = Math.cos(rad), sn = Math.sin(rad);
    gsap.set(this.el, {
      rotation: this.base + this.angle, rotationY: this.ry, rotationX: this.rx,
      x: this.qx - (cs * this.qx - sn * this.qy), y: this.qy - (sn * this.qx + cs * this.qy),
      transformPerspective: 2400, transformOrigin: this.origin,
    });
    // light: the side turned toward the upper-left light gets brighter, the other side darker
    const t = Math.max(-1, Math.min(1, this.ry / 5));
    const a = Math.abs(t);
    this.shade.style.opacity = a < 0.01 ? '0' : '1';
    if (a >= 0.01) {
      const lit = `rgba(255,255,255,${(0.32 * a).toFixed(3)})`, dark = `rgba(17,18,54,${(0.14 * a).toFixed(3)})`;
      this.shade.style.background = t < 0
        ? `linear-gradient(100deg, ${lit}, transparent 55%, ${dark})`
        : `linear-gradient(100deg, ${dark}, transparent 45%, ${lit})`;
    }
  }
}

/* --------------------------------------------- note pinned under a card */
// Rides with the card (turns around the card's pin by the card's swing) and swings on its own pin,
// lagging behind the card like paper pinned to the card's lower edge.
class HangingNote {
  constructor(wrap, paper, pin, card) {
    this.wrap = wrap; this.paper = paper; this.pin = pin; this.card = card;
    this.angle = 0; this.vel = 0;
    card.note = this;
    this.measure();
  }

  measure() {
    gsap.set([this.wrap, this.paper], { clearProps: 'transform,transformOrigin' });
    this.base = gsap.getProperty(this.paper, 'rotation');
    // wrap turns around the card's pin
    const cp = this.card.pin.getBoundingClientRect(), wr = this.wrap.getBoundingClientRect();
    this.wox = cp.left + cp.width / 2 - wr.left; this.woy = cp.top + cp.height * 0.45 - wr.top;
    // paper turns about its centre and shifts so its pin stays put (design tilt kept exact)
    const p = this.pin.getBoundingClientRect(), [ox, oy] = originOf(this.paper);
    this.origin = getComputedStyle(this.paper).transformOrigin;
    this.qx = p.left + p.width / 2 - ox;
    this.qy = p.top + p.height * 0.45 - oy;
    this.apply();
  }

  kick(v) { this.vel += v; }

  hit(x, y) {
    const r = this.paper.getBoundingClientRect();
    return x >= r.left && x <= r.right && y >= r.top && y <= r.bottom;
  }

  step(dt) {
    this.vel += (-85 * this.angle - 4.5 * this.vel) * dt;
    this.angle = Math.max(-10, Math.min(10, this.angle + this.vel * dt));
    this.apply();
    return Math.abs(this.angle) > 0.02 || Math.abs(this.vel) > 0.05;
  }

  apply() {
    gsap.set(this.wrap, { rotation: this.card.angle, transformOrigin: `${this.wox}px ${this.woy}px` });
    const a = this.angle * Math.PI / 180, c = Math.cos(a), s = Math.sin(a);
    gsap.set(this.paper, { rotation: this.base + this.angle, transformOrigin: this.origin,
      x: this.qx - (c * this.qx - s * this.qy), y: this.qy - (s * this.qx + c * this.qy) });
  }
}

/* ----------------------------------------------------------------- string */

class Cord {
  constructor(picture, anchors) {
    this.pic = picture; this.anchorEls = anchors;
    this.ready = this.load();
  }

  async load() {
    const img = this.pic.querySelector('img');
    const src = img.currentSrc || img.src;
    if (this.src === src) return;
    this.src = src;
    const txt = await (await fetch(src)).text();
    const doc = new DOMParser().parseFromString(txt, 'image/svg+xml').documentElement;
    const NS = 'http://www.w3.org/2000/svg';
    this.svg?.remove();
    const svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('viewBox', doc.getAttribute('viewBox'));
    svg.setAttribute('preserveAspectRatio', 'none');
    svg.setAttribute('aria-hidden', 'true');
    svg.setAttribute('class', 'cord');
    const src0 = doc.querySelector('path');
    const path = document.createElementNS(NS, 'path');
    for (const a of ['d', 'stroke', 'stroke-width']) path.setAttribute(a, src0.getAttribute(a));
    path.setAttribute('fill', 'none');
    path.setAttribute('stroke-linecap', 'round');
    path.setAttribute('stroke-linejoin', 'round');
    svg.appendChild(path);
    this.pic.appendChild(svg);
    img.style.visibility = 'hidden';
    this.svg = svg; this.path = path; this.d0 = src0.getAttribute('d');

    // rest shape sampled into points
    const L = path.getTotalLength(), N = 160;
    this.rx = new Float32Array(N + 1); this.ry = new Float32Array(N + 1);
    for (let i = 0; i <= N; i++) { const p = path.getPointAtLength(L * i / N); this.rx[i] = p.x; this.ry[i] = p.y; }
    this.N = N;
    this.rx0 = this.rx.slice(); this.ry0 = this.ry.slice();   // the drawn shape, before it is bent through the dots
    this.ox = new Float32Array(N + 1); this.oy = new Float32Array(N + 1);
    this.vx = new Float32Array(N + 1); this.vy = new Float32Array(N + 1);
    this.fixed = new Uint8Array(N + 1); this.fixed[0] = this.fixed[N] = 1;
    this.hook = -1; this.active = false;
    this.findAnchors();
  }

  // smooth curve through the points between the end pins (quadratic segments between midpoints)
  draw() {
    const X = (i) => this.rx[i] + this.ox[i], Y = (i) => this.ry[i] + this.oy[i];
    const lo = this.lo ?? 0, hi = this.hi ?? this.N;
    let d = `M${X(lo).toFixed(1)} ${Y(lo).toFixed(1)}`;
    for (let i = lo + 1; i < hi; i++) {
      d += `Q${X(i).toFixed(1)} ${Y(i).toFixed(1)} ${((X(i) + X(i + 1)) / 2).toFixed(1)} ${((Y(i) + Y(i + 1)) / 2).toFixed(1)}`;
    }
    d += `L${X(hi).toFixed(1)} ${Y(hi).toFixed(1)}`;
    this.path.setAttribute('d', d);
  }

  toLocal(x, y) {
    const m = this.svg.getScreenCTM();
    if (!m) return null;
    const p = new DOMPoint(x, y).matrixTransform(m.inverse());
    return p;
  }

  // the pins hold the cord: those points never move. The drawn cord passes a little off the dots'
  // centres, so its rest shape is bent (spread smoothly along the cord between the dots) until it
  // runs through the middle of every dot.
  findAnchors() {
    this.rx.set(this.rx0); this.ry.set(this.ry0);
    this.fixed.fill(0); this.fixed[0] = this.fixed[this.N] = 1;
    const ties = [];
    for (const el of this.anchorEls) {
      const r = el.getBoundingClientRect();
      if (!r.width) continue;
      const p = this.toLocal(r.left + r.width / 2, r.top + r.height / 2);
      if (!p) continue;
      let best = 0, bd = Infinity;
      for (let i = 0; i <= this.N; i++) {
        const d = (this.rx[i] - p.x) ** 2 + (this.ry[i] - p.y) ** 2;
        if (d < bd) { bd = d; best = i; }
      }
      if (Math.sqrt(bd) < 40) ties.push({ i: best, dx: p.x - this.rx[best], dy: p.y - this.ry[best] });
    }
    ties.sort((u, v) => u.i - v.i);
    if (ties.length) {
      const smooth = (t) => t * t * (3 - 2 * t);
      for (let i = 0; i <= this.N; i++) {
        let k = 0;
        while (k < ties.length - 1 && ties[k + 1].i <= i) k++;
        const A = ties[k], B = ties[Math.min(k + 1, ties.length - 1)];
        let dx = A.dx, dy = A.dy;
        if (B !== A && i > A.i) { const t = smooth((i - A.i) / (B.i - A.i)); dx += (B.dx - A.dx) * t; dy += (B.dy - A.dy) * t; }
        this.rx[i] += dx; this.ry[i] += dy;
      }
      for (const t of ties) this.fixed[t.i] = 1;
    }
    // the cord is only drawn between the first and the last pin: its ends tuck under those dots
    this.lo = ties.length ? ties[0].i : 0; this.hi = ties.length ? ties[ties.length - 1].i : this.N;
    this.draw();
  }

  nearest(p) {
    let best = -1, bd = Infinity;
    for (let i = 0; i <= this.N; i++) {
      const d = (this.rx[i] + this.ox[i] - p.x) ** 2 + (this.ry[i] + this.oy[i] - p.y) ** 2;
      if (d < bd) { bd = d; best = i; }
    }
    return [best, Math.sqrt(bd)];
  }

  pointer(x, y, prev) {
    if (!this.svg || !this.svg.getBoundingClientRect().width) return false;
    const p = this.toLocal(x, y);
    if (!p) return false;
    if (this.hook >= 0) {
      const i = this.hook;
      const dx = p.x - this.rx[i], dy = p.y - this.ry[i];
      if (Math.hypot(dx, dy) > 38) { this.release(); return true; }   // taut cord: slips off sooner
      this.ox[i] = dx; this.oy[i] = dy; this.vx[i] = this.vy[i] = 0;
      this.active = true;
      return true;
    }
    const [i, d] = this.nearest(p);
    let crossed = false;
    if (prev) {   // swept across the cord between two moves
      const q = this.toLocal(prev.x, prev.y);
      if (q) {
        const cy = this.ry[i] + this.oy[i];
        crossed = (q.y - cy) * (p.y - cy) < 0 && Math.abs(q.x - p.x) < 80 && d < 40;
      }
    }
    if ((d < 7 || crossed) && !this.fixed[i] && i > this.lo && i < this.hi) { this.hook = i; this.active = true; return true; }
    return false;
  }

  release() { this.hook = -1; }

  step(dt) {
    const N = this.N, T = 4.2e6, K = 18, C = 6.5, D = 30;   // taut: fast, small, short-lived swing
    const sub = Math.ceil(dt / 0.0025), h = dt / sub;
    let energy = 0;
    for (let s = 0; s < sub; s++) {
      for (let i = this.lo + 1; i < this.hi; i++) {
        if (this.fixed[i] || i === this.hook) continue;
        // tension + weak pull to rest + air drag + internal damping (kills fine ripples, keeps the swing)
        const ax = T * (this.ox[i - 1] + this.ox[i + 1] - 2 * this.ox[i]) / 64 - K * this.ox[i] - C * this.vx[i]
          + D * (this.vx[i - 1] + this.vx[i + 1] - 2 * this.vx[i]);
        const ay = T * (this.oy[i - 1] + this.oy[i + 1] - 2 * this.oy[i]) / 64 - K * this.oy[i] - C * this.vy[i]
          + D * (this.vy[i - 1] + this.vy[i + 1] - 2 * this.vy[i]);
        this.vx[i] += ax * h; this.vy[i] += ay * h;
      }
      for (let i = this.lo + 1; i < this.hi; i++) {
        if (this.fixed[i] || i === this.hook) continue;
        this.ox[i] += this.vx[i] * h; this.oy[i] += this.vy[i] * h;
      }
    }
    for (let i = 1; i < N; i++) energy += Math.abs(this.ox[i]) + Math.abs(this.oy[i]) + Math.abs(this.vy[i]) * 0.02;
    if (this.hook < 0 && energy < 0.5) {
      this.ox.fill(0); this.oy.fill(0); this.vx.fill(0); this.vy.fill(0);
      this.draw();
      this.active = false;
      return false;
    }
    this.draw();
    return true;
  }
}

/* ------------------------------------------------------------------- init */

export function initWywdMotion() {
  const viewport = document.querySelector('[data-wywd]');
  if (!viewport || reduced()) return;
  const track = viewport.querySelector('[data-wywd-track]');
  const pins = [...viewport.querySelectorAll('.pin')].filter((p) => PIN_IMGS.some((h) => p.querySelector('img')?.src.includes(h)));

  // each card hangs from the pin closest to its top edge
  const cards = [...viewport.querySelectorAll('.card')].map((el) => {
    const stage = el.closest('.stage');
    const cands = pins.filter((p) => p.closest('.stage') === stage);
    let best = null, bd = Infinity;
    const r = el.getBoundingClientRect();
    for (const p of cands) {
      const q = p.getBoundingClientRect();
      const d = Math.hypot(q.left + q.width / 2 - (r.left + r.width / 2), q.top - r.top);
      if (d < bd) { bd = d; best = p; }
    }
    return best ? new Card(el, best) : null;
  }).filter(Boolean);

  // paper notes pinned under a card (C: Trang's note) hang from that card
  const notes = [...viewport.querySelectorAll('.note')].map((wrap) => {
    const pin = [...wrap.querySelectorAll(':scope > div')].find((d) => PIN_IMGS.some((h) => d.querySelector('img')?.src.includes(h)));
    const paper = [...wrap.children].find((c) => c !== pin);
    if (!pin || !paper) return null;
    const pr = pin.getBoundingClientRect();
    const stage = wrap.closest('.stage');
    let best = null, bd = Infinity;
    for (const c of cards) {
      if (c.el.closest('.stage') !== stage) continue;
      const r = c.el.getBoundingClientRect();
      const d = Math.hypot(pr.left + pr.width / 2 - (r.left + r.width / 2), pr.top - r.bottom);
      if (d < bd) { bd = d; best = c; }
    }
    return best ? new HangingNote(wrap, paper, pin, best) : null;
  }).filter(Boolean);

  const picture = viewport.querySelector('.string');
  // the round dots under the pins: where the cord is tied
  const dots = [...viewport.querySelectorAll('.stage > div.n')].filter((d) => !d.children.length
    && getComputedStyle(d).borderRadius === '50%');
  const cord = picture ? new Cord(picture, dots) : null;

  // Layering: the cord lives in the C/D stage, which sits above the A/B stage. So A and B's dots
  // and pins get a copy laid in the C/D stage above the cord (originals stay, hidden, for measuring).
  const abStage = viewport.querySelector('.s-wywd-ab > .stage');
  const abParts = [...dots, ...pins].filter((el) => el.closest('.stage') === abStage);
  let clones = [];
  const layer = () => {
    clones.forEach((c) => c.remove()); clones = [];
    abParts.forEach((el) => { el.style.visibility = ''; });
    if (!picture || !picture.offsetWidth) return;                 // no cord (mobile)
    const host = picture.parentElement, hr = host.getBoundingClientRect();
    abParts.forEach((el) => {
      const r = el.getBoundingClientRect();
      const c = el.cloneNode(true);
      // the k-classes would match the C/D stage's own rules: copy the look inline instead
      const cs = getComputedStyle(el);
      c.className = 'n wywd-clone';
      c.setAttribute('aria-hidden', 'true');
      Object.assign(c.style, {
        left: `${r.left - hr.left}px`, top: `${r.top - hr.top}px`, width: `${r.width}px`, height: `${r.height}px`,
        background: cs.background, borderRadius: cs.borderRadius, overflow: cs.overflow, pointerEvents: 'none',
      });
      const img = el.querySelector('img'), cimg = c.querySelector('img');
      if (img && cimg) {
        const is = getComputedStyle(img);
        Object.assign(cimg.style, { position: is.position, left: is.left, top: is.top, width: is.width, height: is.height, maxWidth: 'none' });
      }
      picture.after(c);
      el.style.visibility = 'hidden';
      clones.push(c);
    });
  };
  layer();

  let raf = 0, prevT = 0, lastX = gsap.getProperty(track, 'x'), lastV = 0;
  const loop = (t) => {
    const dt = Math.min(0.04, Math.max(0.001, (t - prevT) / 1000)); prevT = t;
    let busy = false;
    // the strip moving sideways: hanging cards lag behind its acceleration
    const x = gsap.getProperty(track, 'x');
    const v = (x - lastX) / dt; lastX = x;
    const acc = (v - lastV) / dt; lastV = v;
    if (Math.abs(acc) > 50) for (const c of [...cards, ...notes]) c.vel += Math.max(-25, Math.min(25, acc * 0.0006 * dt * 60));
    if (Math.abs(v) > 1) busy = true;
    for (const c of cards) busy = c.step(dt) || busy;
    for (const n of notes) busy = n.step(dt) || busy;
    if (cord?.active) busy = cord.step(dt) || busy;
    raf = busy ? requestAnimationFrame(loop) : 0;
  };
  const wake = () => { if (!raf) { prevT = performance.now(); lastX = gsap.getProperty(track, 'x'); lastV = 0; raf = requestAnimationFrame(loop); } };

  // track movement (drag, throw, tablet scroll) wakes the loop
  gsap.ticker.add(() => { if (!raf && Math.abs(gsap.getProperty(track, 'x') - lastX) > 0.5) wake(); });

  let last = null;
  window.addEventListener('pointermove', (e) => {
    if (e.pointerType === 'touch' && !e.buttons) return;
    const p = { x: e.clientX, y: e.clientY, t: e.timeStamp };
    if (last && p.t > last.t) {
      const dt = Math.max(8, p.t - last.t) / 1000;
      const vx = (p.x - last.x) / dt, vy = (p.y - last.y) / dt;
      for (const c of cards) {
        if (!c.hit(p.x, p.y)) { c.try = 0; c.trx = 0; continue; }
        const pr = c.pin.getBoundingClientRect();
        const rx = p.x - (pr.left + pr.width / 2), ry = p.y - (pr.top + pr.height * 0.45);
        const len = Math.hypot(rx, ry) || 1;
        c.vel += Math.max(-18, Math.min(18, (rx * vy - ry * vx) / len * 0.008));
        // turn in depth toward the pointer, like pressing on hanging paper
        const r = c.el.getBoundingClientRect();
        c.try = ((p.x - r.left) / r.width - 0.5) * -5;
        c.trx = ((p.y - r.top) / r.height - 0.5) * 2;
        wake();
      }
      for (const n of notes) {
        if (!n.hit(p.x, p.y)) continue;
        const pr = n.pin.getBoundingClientRect();
        const rx = p.x - (pr.left + pr.width / 2), ry = p.y - (pr.top + pr.height * 0.45);
        const len = Math.hypot(rx, ry) || 1;
        n.vel += Math.max(-18, Math.min(18, (rx * vy - ry * vx) / len * 0.01));
        wake();
      }
      if (cord && cord.pointer(p.x, p.y, last)) wake();
    }
    last = p;
  }, { passive: true });
  document.documentElement.addEventListener('pointerleave', () => {
    cord?.release();
    cards.forEach((c) => { c.try = 0; c.trx = 0; });
    last = null; wake();
  });

  // layout changes (breakpoints, root scale): re-measure pivots, reload the right cord drawing
  let to = 0;
  const remeasure = () => {
    clearTimeout(to);
    to = setTimeout(async () => {
      cards.forEach((c) => { c.angle = c.vel = c.ry = c.rx = c.try = c.trx = 0; c.measure(); });
      notes.forEach((n) => { n.angle = n.vel = 0; n.measure(); });
      layer();
      if (cord) { await cord.load(); cord.fixed?.fill(0); if (cord.fixed) { cord.fixed[0] = cord.fixed[cord.N] = 1; cord.findAnchors(); } }
    }, 200);
  };
  addEventListener('resize', remeasure);
  // after the fonts, but out of the way of the page-load intro
  document.fonts?.ready.then(() => setTimeout(() => (window.requestIdleCallback || setTimeout)(remeasure, { timeout: 800 }), 1600));
}
