import {
  WebGLRenderer, Scene, OrthographicCamera, Mesh, ShaderMaterial, CanvasTexture, TextureLoader,
  NoColorSpace, DoubleSide, LinearFilter, Vector3,
} from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

// The two "To write…" sticky notes in the Think section, as a real 3D sheet.
//
// Model: tools/note/build_note.py (Blender) → /assets/think/sticky-note.glb. A finely divided
// sheet whose bottom-right corner is rolled up; its UVs are the FLAT sheet, so the paper + text
// drawn flat into a canvas (below) bends with the curl. Two shape keys: "less" (almost flat)
// and "more" (curled further).
//
// Hover: the curl reacts to the direction the pointer moves near the corner. Sweeping toward
// the page centre rolls it further, sweeping out toward the corner flattens it; a spring
// brings it back to the design's curl.
//
// The original PNG stays in the page (invisible once the 3D copy is ready) for its alt text,
// and as the fallback without WebGL.

const MODEL = '/assets/think/sticky-note.glb';
const SHEET = 923 / 824;             // width / height of the modelled sheet
const MARGIN = 0.18;                 // canvas overflow around the note (flap lift, shadow), × height
const TEX_W = 1024;
const TEX_H = Math.round(TEX_W / SHEET);
// Outward direction of the curl (from the fold toward the corner), in CSS axes (y down)
const OUT = { x: 0.54, y: 0.84 };

// Text layout measured on the design's note images (923 px wide sheet)
const NOTES = {
  green: {
    paper: '/assets/think/paper-green.jpg',
    ink: '#45594e', pill: '#829e8c', pillInk: '#eef2ec', pillRadius: 1,
    pre: 'To', word: 'write', line2: 'you need to have ideas.',
    pillBox: [218, 298, 490, 405],
  },
  pink: {
    paper: '/assets/think/paper-pink.jpg',
    ink: '#4c4560', pill: '#c991a6', pillInk: '#f8eef2', pillRadius: 0.21,
    pre: 'To', word: 'write better', line2: 'you need to write more.',
    pillBox: [217, 300, 682, 405],
  },
};
const LAYOUT = { left: 103, line2Width: 751, base1: 382, base2: 482, weight: 500 };

const vertexShader = /* glsl */ `
  attribute vec3 dLess; attribute vec3 dMore; attribute vec3 nLess; attribute vec3 nMore;
  uniform float uLess; uniform float uMore;
  varying vec2 vUv; varying vec3 vN;
  void main() {
    vUv = uv;
    vec3 p = position + uLess * dLess + uMore * dMore;
    vec3 n = normalize(normal + uLess * nLess + uMore * nMore);
    vN = normalize(normalMatrix * n);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
  }
`;
// Shaded relative to a flat sheet facing the camera, so the flat part shows the texture's own
// colours exactly (= the design) and only the curl gets lighter / darker.
const fragmentShader = /* glsl */ `
  uniform sampler2D uFront; uniform sampler2D uBack; uniform vec3 uLight;
  varying vec2 vUv; varying vec3 vN;
  const float RC = 0.07;   // the curled corner is rounded (sheet height = 1), so its tip is soft, not a point
  void main() {
    vec2 q = vec2((1.0 - vUv.x) * ${SHEET.toFixed(5)}, 1.0 - vUv.y);   // distance from the bottom-right corner
    if (q.x < RC && q.y < RC && length(vec2(RC) - q) > RC) discard;
    // (a mirrored sheet needs nothing here: three.js flips the front-face winding for a negative scale)
    bool front = gl_FrontFacing;
    vec4 tf = texture2D(uFront, vUv);
    if (tf.a < 0.02) discard;                               // image notes: the paper's own outline
    vec3 n = normalize(vN);
    if (!gl_FrontFacing) n = -n;
    float d = dot(n, uLight) - uLight.z;
    float shade = 1.0 + (d > 0.0 ? 0.45 * d : 0.3 * d);   // soft: paper never goes near black
    vec3 c = front
      ? tf.rgb
      : texture2D(uBack, vec2(1.0 - vUv.x, vUv.y)).rgb * 1.04;
    gl_FragColor = vec4(clamp(c * shade, 0.0, 1.0), front ? tf.a : 1.0);
  }
`;

let modelPromise;
function loadModel() {
  modelPromise ??= new GLTFLoader().loadAsync(MODEL).then((gltf) => {
    let geo;
    gltf.scene.traverse((o) => { if (o.isMesh && !geo) geo = o.geometry; });
    // Move the shape keys into plain attributes: the shader blends them itself
    const names = (gltf.scene.getObjectByProperty('isMesh', true).morphTargetDictionary) || {};
    const idx = (n) => names[n] ?? (n === 'less' ? 0 : 1);
    geo.setAttribute('dLess', geo.morphAttributes.position[idx('less')]);
    geo.setAttribute('dMore', geo.morphAttributes.position[idx('more')]);
    geo.setAttribute('nLess', geo.morphAttributes.normal[idx('less')]);
    geo.setAttribute('nMore', geo.morphAttributes.normal[idx('more')]);
    geo.morphAttributes = {};
    return geo;
  });
  return modelPromise;
}

const loadImage = (src) => new Promise((res, rej) => {
  const im = new Image(); im.onload = () => res(im); im.onerror = rej; im.src = src;
});

function roundRect(ctx, x0, y0, x1, y1, r) {
  ctx.beginPath();
  ctx.moveTo(x0 + r, y0);
  ctx.arcTo(x1, y0, x1, y1, r); ctx.arcTo(x1, y1, x0, y1, r);
  ctx.arcTo(x0, y1, x0, y0, r); ctx.arcTo(x0, y0, x1, y0, r);
  ctx.closePath();
}

// Paper + text, flat, in the sheet's UV space
async function drawFace(spec) {
  const paper = await loadImage(spec.paper);
  await document.fonts.load(`${LAYOUT.weight} 80px Paquito`);
  const c = document.createElement('canvas');
  c.width = TEX_W; c.height = TEX_H;
  const ctx = c.getContext('2d');
  const k = TEX_W / 923;
  ctx.drawImage(paper, 0, 0, TEX_W, TEX_H);
  ctx.scale(k, k);

  // font size: line 2 fills the measured width
  const font = (px) => `${LAYOUT.weight} ${px}px Paquito`;
  ctx.font = font(100);
  const size = 100 * LAYOUT.line2Width / ctx.measureText(spec.line2).width;
  ctx.font = font(size);

  // ink is multiplied onto the paper, like print: the grain shows through
  ctx.globalCompositeOperation = 'multiply';
  ctx.fillStyle = spec.ink;
  ctx.fillText(spec.pre, LAYOUT.left - 4, LAYOUT.base1);
  ctx.fillText(spec.line2, LAYOUT.left, LAYOUT.base2);
  const [x0, y0, x1, y1] = spec.pillBox;
  ctx.fillText(',', x1 + 10, LAYOUT.base1);
  ctx.fillStyle = spec.pill;
  roundRect(ctx, x0, y0, x1, y1, spec.pillRadius * (y1 - y0) / 2);
  ctx.fill();
  // the word in the pill: light ink on the pill (normal blend), centred
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 0.95;
  ctx.fillStyle = spec.pillInk;
  ctx.textAlign = 'center';
  ctx.fillText(spec.word, (x0 + x1) / 2, LAYOUT.base1);

  const front = new CanvasTexture(c);
  const back = new CanvasTexture(paper);
  for (const t of [front, back]) {
    t.colorSpace = NoColorSpace; t.minFilter = LinearFilter; t.generateMipmaps = false;
    t.flipY = false;   // glTF UVs: v runs top → bottom
  }
  return { front, back };
}

// The beta notes along the dashed line (s-wontdark), drawn the same way: paper + label pill, title
// and body, placed on the measured ink of the design's note images (923 × 824 px sheet). Each line:
// [text, ink top, ink left, ink width]. The design curls two of them on the left: their sheet is
// mirrored, so their face is drawn mirrored too.
const BETA = {
  'beta-pink': {
    paper: '/assets/think/paper-beta-pink.jpg', ink: '#24203f', pill: '#bf778f', pillInk: '#f3e3e5',
    pillBox: [80, 91, 270, 163], label: 'NOW', labelH: 0.44,
    title: [['Idea Lens, free.', 469, 96, 626]],
    body: [['All 500 Library questions, no account needed.', 600, 99, 702],
      ['A free account keeps the phrases you save.', 651, 101, 648]],
  },
  'beta-yellow': {
    paper: '/assets/think/paper-beta-yellow.jpg', ink: '#1c233e', pill: '#b18b36', pillInk: '#f6efd8',
    pillBox: [72, 80, 480, 149], label: 'From Jan–Feb 2027', labelW: 321,
    title: [['The full beta.', 425, 96, 575]],
    body: [['Your own questions and the Writing IDE,  for', 561, 104, 686],
      ['1,000 learners. We measure how much', 613, 106, 591],
      ['practice it takes.', 663, 105, 247]],
  },
  'beta-mint': {
    paper: '/assets/think/paper-beta-mint.jpg', ink: '#172343', pill: '#3e786e', pillInk: '#dcefea',
    pillBox: [76, 83, 460, 149], label: 'After we measure', labelW: 318,
    title: [['A study plan', 342, 102, 508], ['built on data.', 442, 104, 541]],
    body: [['We share what we found, and turn it into a', 569, 107, 641],
      ['plan: how much practice you need, from', 616, 108, 599],
      ['where you are now.', 663, 108, 0]],
  },
};

async function drawBetaFace(spec, mirror) {
  const paper = await loadImage(spec.paper);
  await Promise.all([600, 400].map((w) => document.fonts.load(`${w} 80px Paquito`)));
  const c = document.createElement('canvas');
  c.width = TEX_W; c.height = TEX_H;
  const ctx = c.getContext('2d');
  const k = TEX_W / 923;
  ctx.drawImage(paper, 0, 0, TEX_W, TEX_H);
  ctx.scale(k, k);
  ctx.textBaseline = 'alphabetic';
  // one size per block: the widest line fills its measured width; each line sits on its measured top
  const block = (lines, weight) => {
    const font = (px) => `${weight} ${px}px Paquito`;
    ctx.font = font(100);
    const ref = lines.reduce((m, l) => (l[3] > m[3] ? l : m));
    const px = 100 * ref[3] / ctx.measureText(ref[0]).width;
    ctx.font = font(px);
    for (const [t, top, left] of lines) {
      const m = ctx.measureText(t);
      ctx.fillText(t, left + m.actualBoundingBoxLeft, top + m.actualBoundingBoxAscent);
    }
  };
  ctx.globalCompositeOperation = 'multiply';
  ctx.fillStyle = spec.ink;
  block(spec.title, 600);
  block(spec.body, 400);
  // label pill
  const [x0, y0, x1, y1] = spec.pillBox;
  ctx.fillStyle = spec.pill;
  roundRect(ctx, x0, y0, x1, y1, 0.24 * (y1 - y0));
  ctx.fill();
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 0.95;
  ctx.fillStyle = spec.pillInk;
  ctx.textAlign = 'center';
  ctx.font = '400 100px Paquito';
  const lm = ctx.measureText(spec.label);
  const px = spec.labelW ? 100 * spec.labelW / lm.width : 100 * spec.labelH * (y1 - y0) / lm.actualBoundingBoxAscent;
  ctx.font = `400 ${px}px Paquito`;
  const m2 = ctx.measureText(spec.label);
  ctx.fillText(spec.label, (x0 + x1) / 2, (y0 + y1) / 2 + m2.actualBoundingBoxAscent / 2);

  let face = c;
  if (mirror) {
    face = document.createElement('canvas');
    face.width = TEX_W; face.height = TEX_H;
    const f = face.getContext('2d');
    f.translate(TEX_W, 0); f.scale(-1, 1); f.drawImage(c, 0, 0);
  }
  const front = new CanvasTexture(face), back = new CanvasTexture(paper);
  for (const t of [front, back]) {
    t.colorSpace = NoColorSpace; t.minFilter = LinearFilter; t.generateMipmaps = false;
    t.flipY = false;
  }
  return { front, back };
}

class Note {
  constructor(el, geo, face, { mirror = false, rest = 0 } = {}) {
    this.el = el;
    this.mirror = mirror; this.rest = rest;   // rest: resting curl (image notes curl a little less)
    this.curl = rest; this.vel = 0;       // -1 = flat … 0 = design … 1 = curled further
    this.last = null;

    this.canvas = document.createElement('canvas');
    this.canvas.className = 'note3d';
    this.canvas.setAttribute('aria-hidden', 'true');
    el.appendChild(this.canvas);

    this.renderer = new WebGLRenderer({ canvas: this.canvas, alpha: true, antialias: true, premultipliedAlpha: false });
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    this.scene = new Scene();
    this.camera = new OrthographicCamera(-1, 1, 1, -1, -10, 10);
    this.uniforms = {
      uFront: { value: face.front }, uBack: { value: face.back },
      uLess: { value: 0 }, uMore: { value: 0 },
      uLight: { value: new Vector3(-0.35, 0.45, 1).normalize() },
    };
    this.mesh = new Mesh(geo, new ShaderMaterial({ vertexShader, fragmentShader, uniforms: this.uniforms, side: DoubleSide, transparent: true }));
    this.scene.add(this.mesh);
    this.resize();
    el.classList.add('is-3d');
  }

  resize() {
    const w = this.el.offsetWidth, h = this.el.offsetHeight;
    if (!w || !h) return false;
    // units: the note's height = 1. The sheet is stretched to the note's box exactly.
    const aspect = w / h;
    this.mesh.scale.set((this.mirror ? -1 : 1) * aspect / SHEET, 1, 1);
    const hw = aspect / 2 + MARGIN, hh = 0.5 + MARGIN;
    Object.assign(this.camera, { left: -hw, right: hw, top: hh, bottom: -hh });
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w * (1 + 2 * MARGIN / aspect), h * (1 + 2 * MARGIN), false);
    // the canvas overflows by MARGIN × height on every side
    const m = MARGIN * h;
    Object.assign(this.canvas.style, { left: `${-m}px`, top: `${-m}px`, width: `${w + 2 * m}px`, height: `${h + 2 * m}px` });
    this.size = { w, h };
    this.render();
    return true;
  }

  // pointer in the note's own axes (its CSS rotation undone), in note heights; corner = (aspect/2, 0.5)
  local(x, y) {
    const r = this.el.getBoundingClientRect();
    const m = new DOMMatrix(getComputedStyle(this.el).transform);
    const a = Math.atan2(m.b, m.a);
    const dx = x - (r.left + r.width / 2), dy = y - (r.top + r.height / 2);
    const c = Math.cos(-a), s = Math.sin(-a), h = this.size.h;
    return { x: (dx * c - dy * s) / h, y: (dx * s + dy * c) / h };
  }

  pointer(x, y) {
    if (!this.size) return;
    const p = this.local(x, y);
    if (this.last) {
      const sx = this.mirror ? -1 : 1;
      const cx = sx * this.size.w / this.size.h / 2, cy = 0.5;
      const d = Math.hypot(p.x - cx, p.y - cy);
      const near = Math.max(0, 1 - d / 0.55);           // only around the curled corner
      if (near > 0) {
        const vx = p.x - this.last.x, vy = p.y - this.last.y;
        const along = vx * OUT.x * sx + vy * OUT.y;      // + = toward the corner
        this.vel += -along * 40 * near * near;           // toward the centre = roll further
        this.wake();
      }
    }
    this.last = p;
  }

  leave() { this.last = null; }

  wake() {
    if (this.raf) return;
    let prev = performance.now();
    const step = (now) => {
      const dt = Math.min(0.05, (now - prev) / 1000); prev = now;
      // soft spring back to the design's curl
      this.vel += (-60 * (this.curl - this.rest) - 9 * this.vel) * dt;
      this.curl = Math.max(-1, Math.min(1, this.curl + this.vel * dt));
      this.render();
      if (Math.abs(this.curl - this.rest) < 0.002 && Math.abs(this.vel) < 0.01) {
        this.curl = this.rest; this.vel = 0; this.render(); this.raf = 0; return;
      }
      this.raf = requestAnimationFrame(step);
    };
    this.raf = requestAnimationFrame(step);
  }

  render() {
    this.uniforms.uLess.value = Math.max(0, -this.curl);
    this.uniforms.uMore.value = Math.max(0, this.curl);
    this.renderer.render(this.scene, this.camera);
  }
}

export function initStickyNotes() {
  const els = [...document.querySelectorAll('.s-think [data-note], .s-wontdark [data-note]')];
  if (!els.length) return;
  const probe = document.createElement('canvas');
  if (!(probe.getContext('webgl2') || probe.getContext('webgl'))) return;

  const notes = new Map();
  if (import.meta.env.DEV) window.__stickyNotes = notes;   // for checking in the browser
  const faces = {};
  const face = (name) => (faces[name] ??= drawFace(NOTES[name]));

  // create a note's WebGL copy the first time it is visible (hidden breakpoints never get one)
  const ensure = async (el) => {
    if (notes.has(el) || !el.offsetWidth) return;
    notes.set(el, null);
    const beta = BETA[el.dataset.note], mirror = el.dataset.curl === 'left';
    const [geo, f] = await Promise.all([loadModel(), beta ? drawBetaFace(beta, mirror) : face(el.dataset.note)]);
    const note = new Note(el, geo, f, { mirror, rest: beta ? -0.4 : 0 });
    notes.set(el, note);
  };
  const ro = new ResizeObserver((entries) => {
    for (const e of entries) {
      const n = notes.get(e.target);
      if (n) n.resize(); else ensure(e.target);
    }
  });
  els.forEach((el) => { ro.observe(el); ensure(el); });

  if (!matchMedia('(hover: hover) and (pointer: fine)').matches) return;
  window.addEventListener('pointermove', (e) => {
    for (const n of notes.values()) n?.pointer(e.clientX, e.clientY);
  }, { passive: true });
  document.documentElement.addEventListener('pointerleave', () => {
    for (const n of notes.values()) n?.leave();
  });
}
