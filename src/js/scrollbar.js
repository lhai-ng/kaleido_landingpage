// Custom scrollbar: the native bar is hidden (no track, no reserved width) and only a navy thumb floats
// on the right edge. It follows Lenis, can be dragged, and a click on the empty edge jumps there.
// Over dark sections it turns paper-white so it always contrasts with the background behind it.
import { cursor } from './cursor.js';

export function initScrollbar(lenis) {
  const bar = document.createElement('div');
  bar.className = 'sbar';
  bar.setAttribute('aria-hidden', 'true'); // the page still scrolls with wheel, keys and touch
  bar.innerHTML = '<div class="sbar__thumb"></div>';
  document.body.appendChild(bar);
  const thumb = bar.firstElementChild;
  thumb.dataset.cursor = 'grab';

  let thumbH = 0, maxY = 0, idle;
  const MIN = 40;

  const layout = () => {
    const vh = innerHeight;
    const docH = document.documentElement.scrollHeight;
    maxY = Math.max(0, docH - vh);
    bar.hidden = maxY < 2;
    thumbH = Math.max(MIN, (vh / docH) * vh);
    thumb.style.height = thumbH + 'px';
    place(lenis.scroll);
  };

  const place = (y) => {
    const p = maxY ? Math.min(1, Math.max(0, y / maxY)) : 0;
    const top = p * (innerHeight - thumbH);
    thumb.style.transform = `translateY(${top.toFixed(2)}px)`;
    tone(top + thumbH / 2);
  };

  // light or dark background behind the thumb: first opaque background under that point
  const isDark = (rgb) => {
    const [r, g, b] = rgb.match(/[\d.]+/g).map(Number);
    return 0.2126 * r + 0.7152 * g + 0.0722 * b < 128;
  };
  const tone = (cy) => {
    let dark = false;
    for (const el of document.elementsFromPoint(innerWidth - 6, cy)) {
      if (bar.contains(el)) continue;
      const bg = getComputedStyle(el).backgroundColor;
      const a = bg.match(/rgba?\(([^)]*)\)/);
      if (!a) continue;
      const parts = a[1].split(',').map(Number);
      if (parts.length === 4 && parts[3] < 0.5) continue; // see-through: look further down
      dark = isDark(bg);
      break;
    }
    bar.classList.toggle('is-on-dark', dark);
  };

  const wake = () => {
    bar.classList.add('is-active');
    clearTimeout(idle);
    idle = setTimeout(() => { if (!bar.classList.contains('is-drag')) bar.classList.remove('is-active'); }, 1200);
  };

  lenis.on('scroll', ({ scroll }) => { place(scroll); wake(); });

  // drag the thumb
  let startY = 0, startScroll = 0;
  thumb.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    thumb.setPointerCapture(e.pointerId);
    startY = e.clientY; startScroll = lenis.scroll;
    bar.classList.add('is-drag', 'is-active');
    cursor.hold('grabbing');
    document.documentElement.classList.add('is-sbar-drag');
  });
  thumb.addEventListener('pointermove', (e) => {
    if (!bar.classList.contains('is-drag')) return;
    const ratio = maxY / Math.max(1, innerHeight - thumbH);
    lenis.scrollTo(startScroll + (e.clientY - startY) * ratio, { immediate: true });
  });
  const end = (e) => {
    if (bar.classList.contains('is-drag')) cursor.release(e && document.elementFromPoint(e.clientX, e.clientY));
    bar.classList.remove('is-drag');
    document.documentElement.classList.remove('is-sbar-drag');
    wake();
  };
  thumb.addEventListener('pointerup', end);
  thumb.addEventListener('pointercancel', end);

  // click on the empty edge: centre the thumb there
  bar.addEventListener('pointerdown', (e) => {
    if (e.target !== bar) return;
    const p = (e.clientY - thumbH / 2) / Math.max(1, innerHeight - thumbH);
    lenis.scrollTo(Math.min(1, Math.max(0, p)) * maxY);
  });

  addEventListener('resize', layout);
  new ResizeObserver(layout).observe(document.body);
  layout();
}
