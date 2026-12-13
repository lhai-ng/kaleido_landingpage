// "What you will do" intro, pinned while it plays (scroll-scrubbed):
//   1. only "What you will do" in the middle of the screen
//   2. "What you" and "will do" part to the left and right, and the video opens between them
//      (clip-path from a thin vertical line to the full frame) - this is the design's own layout
//   3. the two halves run off the screen while the video grows to cover the whole viewport
// Once it covers the screen: the cursor says "Click to play" / "Click to pause", a click plays (at the
// volume the viewer set), and a slim control bar (play/pause, time, seek, volume) shows. Scrolling away pauses it.
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

const fmt = (t) => {
  if (!isFinite(t)) return '0:00';
  const m = Math.floor(t / 60), s = Math.floor(t % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
};

export function initWywdIntro() {
  const sec = document.querySelector('.s-wywd-intro');
  const box = sec?.querySelector('[data-wv]');
  if (!box) return;
  const stage = sec.querySelector('.stage');
  const left = sec.querySelector('.k1'), right = sec.querySelector('.k2');
  const video = box.querySelector('video');
  const bar = sec.querySelector('.wv__bar');
  const playBtn = bar.querySelector('.wv__play'), muteBtn = bar.querySelector('.wv__mute');
  const vol = bar.querySelector('.wv__vol'), track = bar.querySelector('.wv__track'), fill = bar.querySelector('.wv__fill');
  const cur = bar.querySelector('[data-cur]'), dur = bar.querySelector('[data-dur]');

  /* ---------------- player ---------------- */
  let full = false;
  const setLabel = () => {
    if (full) { box.dataset.cursor = 'pointer'; box.dataset.cursorLabel = video.paused ? 'Click to play' : 'Click to pause'; }
    else { delete box.dataset.cursor; delete box.dataset.cursorLabel; }
  };
  const nav = document.querySelector('.nav');
  const sync = () => {
    // no menu over the video while it is full size or playing
    nav?.classList.toggle('is-away', full || !video.paused);
    sec.classList.toggle('is-playing', !video.paused);
    sec.classList.toggle('is-muted', video.muted || video.volume === 0);
    playBtn.setAttribute('aria-label', video.paused ? 'Play' : 'Pause');
    muteBtn.setAttribute('aria-label', video.muted ? 'Unmute' : 'Mute');
    const level = video.muted ? 0 : video.volume;
    vol.style.setProperty('--v', `${level * 100}%`);
    if (document.activeElement !== vol) vol.value = level;
    setLabel();
  };
  // play keeps whatever volume / mute the viewer has set
  const play = () => { video.play().catch(() => {}); };
  const toggle = () => (video.paused ? play() : video.pause());
  ['play', 'pause', 'volumechange', 'ended'].forEach((e) => video.addEventListener(e, sync));
  video.addEventListener('loadedmetadata', () => { dur.textContent = fmt(video.duration); });
  video.addEventListener('timeupdate', () => {
    cur.textContent = fmt(video.currentTime);
    const p = video.duration ? video.currentTime / video.duration : 0;
    fill.style.width = `${p * 100}%`;
    track.setAttribute('aria-valuenow', Math.round(p * 100));
  });
  if (video.readyState >= 1) dur.textContent = fmt(video.duration);

  box.addEventListener('click', (e) => { if (!full || e.target.closest('.wv__bar')) return; toggle(); });
  playBtn.addEventListener('click', toggle);
  muteBtn.addEventListener('click', () => { video.muted = !video.muted; if (!video.muted && video.volume === 0) video.volume = 1; });
  vol.addEventListener('input', () => { video.volume = +vol.value; video.muted = video.volume === 0; });

  // seek: click or drag on the track, arrow keys
  const seekTo = (x) => {
    const r = track.getBoundingClientRect();
    const p = Math.max(0, Math.min(1, (x - r.left) / r.width));
    if (video.duration) video.currentTime = p * video.duration;
  };
  track.addEventListener('pointerdown', (e) => {
    seekTo(e.clientX);
    track.setPointerCapture(e.pointerId);
    const move = (ev) => seekTo(ev.clientX);
    const up = () => { track.removeEventListener('pointermove', move); track.removeEventListener('pointerup', up); };
    track.addEventListener('pointermove', move);
    track.addEventListener('pointerup', up);
  });
  track.addEventListener('keydown', (e) => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    e.preventDefault();
    video.currentTime = Math.max(0, Math.min(video.duration || 0, video.currentTime + (e.key === 'ArrowRight' ? 5 : -5)));
  });

  // the bar steps aside while the video plays and the pointer rests
  let idle = 0;
  const wake = () => {
    sec.classList.remove('is-idle');
    clearTimeout(idle);
    idle = setTimeout(() => { if (!video.paused && !bar.matches(':hover')) sec.classList.add('is-idle'); }, 2200);
  };
  sec.addEventListener('pointermove', wake);
  video.addEventListener('play', wake);
  video.addEventListener('pause', () => { clearTimeout(idle); sec.classList.remove('is-idle'); });

  const setFull = (on) => {
    if (on === full) return;
    full = on;
    sec.classList.toggle('is-full', on);
    if (!on && !video.paused) video.pause();
    sync();
  };
  sync();

  /* ---------------- scroll scene ---------------- */
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) { setFull(true); return; }

  const RADIUS = 0.016;   // corner radius as a share of the video's width: grows with it, same look at every size

  // Everything is placed from the video's visible edges, every frame, so the words always keep the
  // design's distance from it (they can never run over it), at any screen size:
  //   o: 0 -> 1  the video opens (clip-path) from the space between "you" and "will"
  //   z: 0 -> 1  the video grows to its full size; the words are pushed off the screen by its edges
  // Measurements come from the design layout (no transforms). The pin centres the stage on the
  // screen, so the screen's centre is the stage's centre (W/2, H/2).
  const lerp = (a, b, t) => a + (b - a) * t;
  const geo = () => {
    gsap.set([left, right, box], { clearProps: 'all' });
    ['--r', '--cl', '--cr'].forEach((v) => box.style.removeProperty(v));
    const W = stage.offsetWidth, H = stage.offsetHeight, vh = window.innerHeight;
    const space = parseFloat(getComputedStyle(left).fontSize) * 0.26;   // one word space
    // where the glyphs really are (the text boxes can be wider than the words)
    const sr = stage.getBoundingClientRect();
    const ink = (el) => { const r = document.createRange(); r.selectNodeContents(el); const b = r.getBoundingClientRect(); return [b.left - sr.left, b.right - sr.left]; };
    const [lL, lR] = ink(left), [rL, rR] = ink(right);
    const bL = box.offsetLeft, w0 = box.offsetWidth, h0 = box.offsetHeight;
    // the design's distance between each half and the video
    const gapL = Math.max(space, bL - lR), gapR = Math.max(space, rL - (bL + w0));
    // closed: "What you will do" as one line centred on the screen; the video opens from its space
    const start = W / 2 - (lR - lL + space + rR - rL) / 2;
    const seam = start + (lR - lL) + space / 2;
    const fromL = W / 2 - w0 / 2;
    const p = Math.min(Math.max(seam - fromL, 0), w0);   // the seam inside the closed video
    // full size: landscape screens are covered edge to edge. Tall screens (tablet, phone) get the
    // video as big as it goes at its own ratio, with the control bar under it: video + bar are
    // sized and centred together so the bar is always on the screen, never cut off.
    const ar = video.videoWidth && video.videoHeight ? video.videoWidth / video.videoHeight : 16 / 9;
    const cover = W / vh >= 1.2;
    const rem = parseFloat(getComputedStyle(document.documentElement).fontSize);
    const barH = bar.offsetHeight, GAP = 16, EDGE = 16;
    let w1 = W, h1 = vh, cy1 = H / 2;
    if (!cover) {
      h1 = Math.min(W / ar, vh - 2 * EDGE - GAP - barH);
      w1 = h1 * ar;
      cy1 = H / 2 - (GAP + barH) / 2;
    }
    bar.style.width = `${cover ? Math.min(64 * rem, W - 48) : Math.max(w1 - 32, Math.min(W - 32, 280))}px`;
    bar.style.top = cover ? `${H / 2 + vh / 2 - barH - 32}px` : `${cy1 + h1 / 2 + GAP}px`;
    return {
      W, H, lR, rL, space, gapL, gapR, p, w0, h0, w1, h1, cy1,
      dy: H / 2 - (box.offsetTop + h0 / 2),   // words stay level with the video's middle
    };
  };
  let g = geo();
  const st8 = { o: 0, z: 0 };
  const render = () => {
    const { o, z } = st8;
    const w = lerp(g.w0, g.w1, z), h = lerp(g.h0, g.h1, z);
    const x0 = g.W / 2 - w / 2;
    const cl = g.p * (1 - o), cr = (g.w0 - g.p) * (1 - o);   // clip insets (only while opening)
    box.style.left = `${x0}px`;
    box.style.top = `${lerp(g.H / 2, g.cy1, z) - h / 2}px`;
    box.style.width = `${w}px`;
    box.style.height = `${h}px`;
    box.style.setProperty('--r', `${w * RADIUS}px`);
    box.style.setProperty('--cl', `${cl}px`);
    box.style.setProperty('--cr', `${cr}px`);
    const visL = x0 + cl, visR = x0 + w - cr;
    const gl = lerp(g.space / 2, g.gapL, o), gr = lerp(g.space / 2, g.gapR, o);
    // when the full-size video is narrower than the screen its edges stop short of the screen's
    // edges: push the words the rest of the way out (outward only, so they still never touch it)
    const side = g.W / 2 - g.w1 / 2;
    const pushL = z * Math.max(0, side - g.gapL + 10), pushR = z * Math.max(0, side - g.gapR + 10);
    gsap.set(left, { x: visL - gl - pushL - g.lR, y: g.dy });
    gsap.set(right, { x: visR + gr + pushR - g.rL, y: g.dy });
  };
  render();
  video.addEventListener('loadedmetadata', () => ScrollTrigger.refresh());

  const tl = gsap.timeline({ defaults: { ease: 'none' }, onUpdate: render });
  // one continuous move: a single progress u drives both phases, which overlap, so the opening
  // hands over to the zoom without stopping in between (each phase eased on its own used to come
  // to rest before the next one started, a visible step)
  const seq = { u: 0 };
  const clamp01 = (v) => Math.min(1, Math.max(0, v));
  const drive = () => {
    const a = clamp01(seq.u / 0.5);                 // opening: 0 .. 0.5, slowing to a stop
    const b = clamp01((seq.u - 0.3) / 0.7);         // zoom: 0.3 .. 1, picking up as the opening slows
    st8.o = 1 - (1 - a) ** 2;
    st8.z = b * b * (3 - 2 * b);
  };
  tl.to(seq, { u: 1, duration: 2.55, ease: 'power1.inOut', onUpdate: drive }, 0)
    .to({}, { duration: 0.6 });    // hold on the full-size video (about half a screen of scrolling) before the pin lets go

  const fullAt = 2.55 / tl.duration();
  ScrollTrigger.create({
    trigger: sec,
    start: 'center center',
    end: () => '+=' + window.innerHeight * 2.85,   // same pace as before for the reveal and the zoom
    pin: true,
    scrub: 0.6,
    animation: tl,
    invalidateOnRefresh: true,
    onRefreshInit: () => { g = geo(); },
    onRefresh: render,
    onUpdate: (self) => setFull(self.isActive && self.progress >= fullAt - 0.01),
    onLeave: () => { video.pause(); setFull(false); },
    onLeaveBack: () => { video.pause(); setFull(false); },
  });
}
