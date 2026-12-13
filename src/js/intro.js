// Page-load intro: hero text rises row by row (each row in one piece) out of its own hidden overflow, together
// with the highlight boxes behind the marked words; the menu bar drops in from above. Buttons stay as they are.
// index.html adds `intro` to <html> before first paint so nothing flashes before this runs.
import { gsap } from 'gsap';

const TEXT = '.s-hero .k1, .s-hero .ti, .s-hero .k22';

// Wrap every word in a clipping mask: <span class="rv"><span class="rv__i">word</span></span>
function splitWords(el) {
  const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
  const nodes = [];
  while (walker.nextNode()) if (walker.currentNode.nodeValue.trim()) nodes.push(walker.currentNode);
  for (const node of nodes) {
    const frag = document.createDocumentFragment();
    node.nodeValue.split(/(\s+)/).forEach((part) => {
      if (!part) return;
      if (/^\s+$/.test(part)) { frag.appendChild(document.createTextNode(part)); return; }
      const mask = document.createElement('span'); mask.className = 'rv';
      const inner = document.createElement('span'); inner.className = 'rv__i';
      inner.textContent = part;
      mask.appendChild(inner); frag.appendChild(mask);
    });
    node.replaceWith(frag);
  }
}

const frame = () => new Promise((r) => requestAnimationFrame(r));

export async function initIntro() {
  const root = document.documentElement;
  const done = () => root.classList.remove('intro');
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) { done(); return; }

  // Start only once the fonts are in (a font swap mid-animation reflows the text and the menu)
  // and the page's own start-up work has had two frames to finish. Text stays hidden meanwhile.
  await Promise.race([document.fonts?.ready, new Promise((r) => setTimeout(r, 1200))]);
  await frame(); await frame();

  const els = [...document.querySelectorAll(TEXT)];
  els.forEach(splitWords);
  const words = els.flatMap((el) => [...el.querySelectorAll('.rv__i')]);
  const nav = document.querySelector('[data-nav]');

  // group the words into visual rows (before they are moved): a row rises as one piece
  const fs = parseFloat(getComputedStyle(root).fontSize) || 10;
  const rows = [];
  for (const w of words) {
    const m = w.parentElement.getBoundingClientRect();
    const y = m.top + m.height / 2;
    let row = rows.find((r) => Math.abs(r.y - y) < fs * 1.2);
    if (!row) { row = { y, words: [] }; rows.push(row); }
    row.words.push(w);
  }
  rows.sort((a, b) => a.y - b.y);

  // the highlight boxes behind "7+", "IELTS Writing Task 2" and "English" rise with their word,
  // the same distance, clipped by their own group the way each word is clipped by its mask
  const boxes = [...document.querySelectorAll('.s-hero :is(.k6, .k10, .k16)')].flatMap((box) => {
    const group = box.parentElement, word = group.querySelector('.rv__i');
    if (!word || !box.offsetWidth) return [];
    const row = rows.find((r) => r.words.includes(word));
    const y = word.offsetHeight * 1.15;
    group.style.overflow = 'clip';
    gsap.set(box, { y, force3D: true });
    return [{ box, group, row }];
  });

  gsap.set(words, { yPercent: 115, force3D: true });
  // The menu is centred with transform: translateX(-50%). Leave that alone and slide it with the
  // separate `translate` property, so nothing is re-parsed or snaps when the animation ends.
  const drop = { y: nav ? -(nav.getBoundingClientRect().bottom + 20) : 0 };
  const put = () => { nav.style.translate = drop.y ? `0 ${drop.y.toFixed(2)}px` : ''; };
  if (nav) { nav.style.willChange = 'translate'; put(); }
  done();
  await frame();

  const tl = gsap.timeline({ onComplete: () => {
    gsap.set(words, { clearProps: 'transform' });
    for (const b of boxes) { gsap.set(b.box, { clearProps: 'transform' }); b.group.style.overflow = ''; }
    if (nav) nav.style.willChange = '';
  } });
  if (nav) tl.to(drop, { y: 0, duration: 0.9, ease: 'power3.out', onUpdate: put }, 0);
  rows.forEach((r, i) => {
    const at = 0.1 + i * 0.09;
    tl.to(r.words, { yPercent: 0, duration: 0.9, ease: 'power3.out' }, at);
    const own = boxes.filter((b) => b.row === r).map((b) => b.box);
    if (own.length) tl.to(own, { y: 0, duration: 0.9, ease: 'power3.out' }, at);
  });
  window.dispatchEvent(new CustomEvent('intro:start', { detail: { duration: tl.duration() } }));
}
