// Hand-drawn "boil" on hover for the Caveat annotations, the menu, button labels and links (stop-motion look):
// while the pointer is over an annotation, every word and every scribble (circle, arrow…) is
// re-placed with a tiny random shift / turn every ~110 ms, like a line redrawn frame by frame.
// Pure vector transforms (the individual `translate` / `rotate` properties, so CSS transforms
// already on the elements are kept): edges stay perfectly sharp, no raster filter.
//
// Target = the annotation's group when it has scribbles of its own (text + circle/arrow boil
// together), otherwise the text alone. Texts written on paper notes are left out (no scribble
// at their level): those notes sway on their pin instead.

const STEP = 110;          // ms per drawing (~9 fps, stop-motion)
const isCaveat = (el) => getComputedStyle(el).fontFamily.startsWith('Caveat');

// wrap each word of a text element in an inline-block span so it can move on its own
function words(el) {
  if (el._boilWords) return el._boilWords;
  const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
  const nodes = [];
  while (walker.nextNode()) if (walker.currentNode.nodeValue.trim()) nodes.push(walker.currentNode);
  for (const node of nodes) {
    const frag = document.createDocumentFragment();
    node.nodeValue.split(/(\s+)/).forEach((part) => {
      if (!part) return;
      if (/^\s+$/.test(part)) { frag.appendChild(document.createTextNode(part)); return; }
      const w = document.createElement('span'); w.className = 'bw'; w.textContent = part;
      frag.appendChild(w);
    });
    node.replaceWith(frag);
  }
  return (el._boilWords = [...el.querySelectorAll('.bw')]);
}

// the moving parts of a target: words of its Caveat texts + its scribble pictures
function parts(els) {
  const out = [];
  for (const el of els) {
    if (el.matches('img, picture')) { out.push(el); continue; }
    if (el.matches('p, span, h2, h3, a')) { out.push(...words(el)); continue; }
    el.querySelectorAll(':scope > img, :scope > picture').forEach((m) => out.push(m));
    el.querySelectorAll('p, span, h2, h3').forEach((t) => { if (isCaveat(t) && !t.closest('.bw')) out.push(...words(t)); });
  }
  return [...new Set(out)];
}

// layout box inside the parent (ignores transforms / 3D scenes / scroll position)
const box = (el) => ({ left: el.offsetLeft, top: el.offsetTop, right: el.offsetLeft + el.offsetWidth, bottom: el.offsetTop + el.offsetHeight });
const near = (a, b, pad) => a.left < b.right + pad && a.right > b.left - pad
  && a.top < b.bottom + pad && a.bottom > b.top - pad;

// Underlined text that boils: a CSS underline is drawn by each word's own box, so when the words
// jitter the line breaks into jittering pieces. While it boils, the CSS underline is hidden and the
// line is drawn instead as one hand-drawn stroke per text line (an SVG over the page), redrawn with
// a slight wobble on every frame of the boil: it moves like the words, but never comes apart.
// Outside the hover nothing changes (the page-load intro keeps the normal CSS underline).
const SVGNS = 'http://www.w3.org/2000/svg';
let layer = null;
const live = new Set();
function underlinedIn(els) {
  const all = els.flatMap((root) => [root, ...root.querySelectorAll('*')]).filter((el) => !el.matches('.bw, .rv, .rv__i, img, picture, svg')
    && getComputedStyle(el).textDecorationLine.includes('underline'));
  return all.filter((el) => !all.some((o) => o !== el && o.contains(el)));   // outermost only
}
// the text lines of an underlined element (measured at rest, relative to the element's box)
function measureLines(el) {
  const cs = getComputedStyle(el);
  const fs = parseFloat(cs.fontSize) || 16;
  const range = document.createRange();
  range.selectNodeContents(el);
  const rows = [];
  for (const r of range.getClientRects()) {
    if (r.width < 1) continue;
    const row = rows.find((o) => Math.abs(o.top - r.top) < fs * 0.5);
    if (row) { row.l = Math.min(row.l, r.left); row.r = Math.max(row.r, r.right); row.top = Math.min(row.top, r.top); }
    else rows.push({ l: r.left, r: r.right, top: r.top });
  }
  rows.sort((u, v) => u.top - v.top);
  // baseline of the first line, as an offset from that line's top
  const probe = document.createElement('span');
  probe.style.cssText = 'display:inline-block;width:0;height:0;vertical-align:baseline';
  el.prepend(probe);
  const base = rows.length ? probe.getBoundingClientRect().top - rows[0].top : fs * 0.8;
  probe.remove();
  const len = (v, d) => (/px$/.test(v) ? parseFloat(v) : d);
  const off = len(cs.textUnderlineOffset, fs * 0.1);
  const er = el.getBoundingClientRect();
  return {
    el, color: cs.textDecorationColor || cs.color,
    thick: Math.max(1, len(cs.textDecorationThickness, fs * 0.065)),
    rows: rows.map((o) => ({ l: o.l - er.left, r: o.r - er.left, y: o.top + base + off - er.top })),
    path: null,
  };
}
function drawLine(u, wobble) {
  const er = u.el.getBoundingClientRect();
  const j = (a) => (wobble ? (Math.random() * 2 - 1) * a : 0);
  let d = '';
  for (const o of u.rows) {
    const x0 = er.left + o.l + j(1), x1 = er.left + o.r + j(1), y = er.top + o.y;
    const w = x1 - x0;
    d += `M${x0.toFixed(1)} ${(y + j(0.7)).toFixed(1)}`
      + `C${(x0 + w / 3).toFixed(1)} ${(y + j(1.1)).toFixed(1)} ${(x0 + 2 * w / 3).toFixed(1)} ${(y + j(1.1)).toFixed(1)} ${x1.toFixed(1)} ${(y + j(0.7)).toFixed(1)}`;
  }
  u.path.setAttribute('d', d);
}
function ulStart(t) {
  t.ul ||= underlinedIn(t.els);
  if (!t.ul.length) return;
  if (!layer) {
    layer = document.createElementNS(SVGNS, 'svg');
    layer.setAttribute('aria-hidden', 'true');
    layer.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:49;overflow:visible';
    document.body.appendChild(layer);
    addEventListener('scroll', () => live.forEach((u) => drawLine(u, false)), { passive: true });
  }
  t.lines = t.ul.map((el) => {
    const u = measureLines(el);
    u.path = document.createElementNS(SVGNS, 'path');
    u.path.setAttribute('fill', 'none');
    u.path.setAttribute('stroke', u.color);
    u.path.setAttribute('stroke-width', u.thick.toFixed(2));
    u.path.setAttribute('stroke-linecap', 'round');
    layer.appendChild(u.path);
    el.classList.add('ul-boil');
    live.add(u);
    return u;
  });
}
const ulTick = (t) => t.lines?.forEach((u) => drawLine(u, true));
function ulStop(t) {
  t.lines?.forEach((u) => { u.path.remove(); u.el.classList.remove('ul-boil'); live.delete(u); });
  t.lines = null;
}

// Each target = the elements that boil together: an annotation's text + its scribbles
function findTargets() {
  const out = [];
  const seen = new Set();
  document.querySelectorAll('section p, section span, section h2, section h3').forEach((el) => {
    if (!getComputedStyle(el).fontFamily.startsWith('Caveat')) return;
    if (el.closest('[data-boil="off"]')) return;   // plain notes: only their links boil
    const parent = el.parentElement;
    if (parent && parent.matches('p, span') && getComputedStyle(parent).fontFamily.startsWith('Caveat')) return;
    if (parent.classList.contains('stage')) {
      // loose text on the stage: its scribbles are the stage pictures drawn over / next to it
      const r = box(el);
      const pad = Math.min(r.right - r.left, r.bottom - r.top) * 0.6;
      const marks = [...parent.querySelectorAll(':scope > img, :scope > picture')]
        .filter((m) => !seen.has(m) && m.offsetWidth && near(box(m), r, pad));
      marks.forEach((m) => seen.add(m));
      out.push([el, ...marks]);
      return;
    }
    if (parent.classList.contains('faq-list')) { out.push([el]); return; }
    if (parent.querySelector(':scope > img, :scope > picture') && !seen.has(parent)) {
      seen.add(parent);
      // an annotation group with its own circle, plus loose scribbles right next to it (an arrow)
      const r = box(parent);
      const pad = Math.min(r.right - r.left, r.bottom - r.top) * 0.6;
      const host = parent.parentElement;
      const marks = host ? [...host.querySelectorAll(':scope > img, :scope > picture')]
        .filter((m) => !seen.has(m) && m.offsetWidth && near(box(m), r, pad)) : [];
      marks.forEach((m) => seen.add(m));
      out.push([parent, ...marks]);
    }
  });
  // buttons: hovering anywhere on the button boils its label (the arrows keep their own slide)
  document.querySelectorAll('a, button').forEach((b) => {
    const txt = b.querySelector('.arw__txt');
    if (txt) out.push(Object.assign([txt], { hit: b }));
  });
  // text links (inline links, "Or create a free account…", the mobile menu) and the footer's link list
  document.querySelectorAll('a[href]').forEach((a) => {
    if (a.closest('.nav__links') || a.matches('.nav__brand') || a.querySelector('.arw__txt, img, svg')) return;
    if (a.textContent.trim()) out.push([a]);
  });
  document.querySelectorAll('.s-footer p[data-cursor="pointer"]').forEach((el) => out.push([el]));
  return out;
}

export async function initBoil() {
  if (!matchMedia('(hover: hover) and (pointer: fine)').matches) return;
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const start = (t) => {
    t.on = true;
    t.parts ||= parts(t.els);
    ulStart(t);
    const r = (a) => (Math.random() * 2 - 1) * a;
    const tick = () => {
      for (const el of t.parts) {
        const big = el.matches('img, picture');          // scribbles: smaller turn, they are long
        el.style.translate = `${r(0.06).toFixed(3)}rem ${r(0.06).toFixed(3)}rem`;
        el.style.rotate = `${r(big ? 0.6 : 2.2).toFixed(2)}deg`;
      }
      ulTick(t);
    };
    tick();
    t.timer = setInterval(tick, STEP);
  };
  const stop = (t) => {
    t.on = false;
    clearInterval(t.timer);
    for (const el of t.parts || []) { el.style.translate = ''; el.style.rotate = ''; }
    ulStop(t);
  };

  // the menu links (their colour goes to 100% on hover in nav.css): the menu is on top of everything,
  // so plain hover events, live from the first moment (not after the intro like the annotations)
  document.querySelectorAll('.nav__links a').forEach((a) => {
    const t = { els: [a], parts: null, on: false, timer: 0 };
    a.addEventListener('pointerenter', (e) => { if (e.pointerType !== 'touch' && !t.on) start(t); });
    a.addEventListener('pointerleave', () => { if (t.on) stop(t); });
    if (a.matches(':hover')) start(t);
  });
  await document.fonts.ready;
  // measuring every annotation is not urgent: do it once the page-load intro has played
  await new Promise((r) => setTimeout(() => (window.requestIdleCallback || setTimeout)(r, { timeout: 800 }), 1600));
  const build = () => findTargets().map((els) => ({ els, hit: els.hit ? [els.hit] : els, parts: null, on: false, timer: 0 }));
  let targets = build();
  // breakpoints show different copies of the annotations: rebuild the list when the layout changes
  let rt = 0;
  addEventListener('resize', () => {
    clearTimeout(rt);
    rt = setTimeout(() => {
      targets.forEach((t) => t.on && stop(t));
      targets = build();
    }, 250);
  });

  // Hit-test by box (annotations can sit under other layers, so no mouseenter)
  let px = -1, py = -1, queued = false;
  const check = () => {
    queued = false;
    for (const t of targets) {
      const inside = t.hit.some((el) => {
        const r = el.getBoundingClientRect();
        if (!r.width) return false;
        return px >= r.left && px <= r.right && py >= r.top && py <= r.bottom;
      });
      if (inside && !t.on) start(t);
      else if (!inside && t.on) stop(t);
    }
  };
  const queue = () => { if (!queued) { queued = true; requestAnimationFrame(check); } };
  window.addEventListener('pointermove', (e) => {
    if (e.pointerType === 'touch') return;
    px = e.clientX; py = e.clientY; queue();
  }, { passive: true });
  window.addEventListener('scroll', queue, { passive: true });
  document.documentElement.addEventListener('pointerleave', () => { px = py = -1; queue(); });
}
