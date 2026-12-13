// Pinned paper notes swing around their pin when the pointer brushes across them.
// The push follows the pointer: torque = (pointer − pin) × pointer velocity, so a stroke to the
// right below the pin swings the paper clockwise, and so on. Damped pendulum, then still.
// The pin itself stays put; only the paper (and the text on it) turns, centred on the pin.

const PIN_IMGS = ['1cd42372e88222d5', '2e463785d384d7aa', '33e7aaff2be779d3', '50fbf7a36242da1a',
  '5330489eff3c3df4', 'b28dcc99aed7e7a7', 'c04025d8840bc215'];
const MAX = 9;            // deg
const K = 90, DAMP = 5.5; // spring stiffness / damping (per second)

function findNotes() {
  const out = [];
  document.querySelectorAll('section img').forEach((img) => {
    if (!PIN_IMGS.some((h) => img.src.includes(h))) return;
    const pin = img.parentElement;
    let wrap = pin, group = pin.parentElement;
    if (group.classList.contains('stage')) return;               // pins on cards, not on paper
    if (img.closest('.wywd')) return;                            // the strip's notes hang from their card (wywd-motion.js)
    if (group.children.length === 1) { wrap = group; group = group.parentElement; }
    const papers = [...group.children].filter((c) => c !== wrap);
    if (!papers.length) return;
    out.push({ pin, papers, angle: 0, vel: 0,
      base: (el) => { const m = new DOMMatrix(getComputedStyle(el).transform); return Math.atan2(m.b, m.a); } });
  });
  return out;
}

export function initPinSway() {
  if (!matchMedia('(hover: hover) and (pointer: fine)').matches) return;
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const notes = findNotes();
  if (!notes.length) return;

  // pivot = the pin's centre, in each paper's own (untransformed) box
  // The design's own tilt stays in `transform` (untouched); the swing uses the separate `rotate`
  // and `translate` properties: turn about the paper's own origin, then shift so the pin stays put
  // (t = q − R·q, q = pin − transform-origin). When the swing ends the paper is exactly at its design angle.
  const setOrigin = (n) => {
    const p = n.pin.getBoundingClientRect();
    const px = p.left + p.width / 2, py = p.top + p.height * 0.45;
    n.q = n.papers.map((el) => {
      // the paper turns about its own transform-origin (0 0 on stage elements, see base.css)
      el.style.transform = 'none';
      const r = el.getBoundingClientRect();
      el.style.transform = '';
      const o = getComputedStyle(el).transformOrigin.split(' ').map(parseFloat);
      const s = el.offsetWidth ? r.width / el.offsetWidth : 1;      // screen px per CSS px
      return [(px - r.left) / s - (o[0] || 0), (py - r.top) / s - (o[1] || 0)];
    });
  };

  let raf = 0, prevT = 0;
  const loop = (t) => {
    const dt = Math.min(0.05, (t - prevT) / 1000 || 0.016); prevT = t;
    let busy = false;
    for (const n of notes) {
      if (!n.vel && !n.angle) continue;
      n.vel += (-K * n.angle - DAMP * n.vel) * dt;
      n.angle = Math.max(-MAX, Math.min(MAX, n.angle + n.vel * dt));
      if (Math.abs(n.angle) < 0.02 && Math.abs(n.vel) < 0.05) { n.angle = 0; n.vel = 0; }
      else busy = true;
      const a = n.angle * Math.PI / 180, c = Math.cos(a), si = Math.sin(a);
      n.papers.forEach((el, k) => {
        if (!n.angle) { el.style.rotate = ''; el.style.translate = ''; return; }
        const [qx, qy] = n.q[k];
        el.style.rotate = `${n.angle.toFixed(3)}deg`;
        el.style.translate = `${(qx - (c * qx - si * qy)).toFixed(2)}px ${(qy - (si * qx + c * qy)).toFixed(2)}px`;
      });
    }
    raf = busy ? requestAnimationFrame(loop) : 0;
  };
  const wake = () => { if (!raf) { prevT = performance.now(); raf = requestAnimationFrame(loop); } };

  let last = null;
  window.addEventListener('pointermove', (e) => {
    if (e.pointerType === 'touch') return;
    const p = { x: e.clientX, y: e.clientY, t: e.timeStamp };
    if (last && p.t > last.t) {
      const dt = Math.max(8, p.t - last.t) / 1000;
      const vx = (p.x - last.x) / dt, vy = (p.y - last.y) / dt;
      for (const n of notes) {
        const inside = n.papers.some((el) => {
          const r = el.getBoundingClientRect();
          return p.x >= r.left && p.x <= r.right && p.y >= r.top && p.y <= r.bottom;
        });
        if (!inside) continue;
        if (!n.angle && !n.vel) setOrigin(n);
        const pr = n.pin.getBoundingClientRect();            // the pin never turns: always current
        n.cx = pr.left + pr.width / 2; n.cy = pr.top + pr.height * 0.45;
        const rx = p.x - n.cx, ry = p.y - n.cy;
        const len = Math.hypot(rx, ry) || 1;
        // torque about the pin (screen y is down, so + = clockwise = CSS rotate +)
        const torque = (rx * vy - ry * vx) / len;
        n.vel += Math.max(-22, Math.min(22, torque * 0.012));
        wake();
      }
    }
    last = p;
  }, { passive: true });
}
