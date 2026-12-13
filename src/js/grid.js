// Page grid, drawn line by line and snapped to device pixels.
// A CSS repeating background can't do this: one cell is 4.8rem, which is rarely a whole number of device pixels
// (e.g. 59.4px on a 125% Windows display), so the browser rounds the tiles and every few rows one line comes out
// two pixels thick. Here each line sits on a whole device pixel and is exactly the same thickness.
// Vertical lines: 4.75rem + n x 4.8rem across the page. Horizontal lines: the same rows down the whole page,
// so they continue across section joins. The CSS gradient stays as the fallback until this runs.
import { ScrollTrigger } from 'gsap/ScrollTrigger';

const SEL = '.grid.gv, .grid.gh, .wywd__gv';

const pageTop = (el) => {
  // inside a pinned section use the pin spacer, which stays in the page flow while the section is fixed
  const spacer = el.closest('.pin-spacer');
  const r = el.getBoundingClientRect();
  if (!spacer) return r.top + scrollY;
  const pinned = spacer.firstElementChild.getBoundingClientRect();
  return spacer.getBoundingClientRect().top + scrollY + (r.top - pinned.top);
};

const colourOf = (el) => {
  el.classList.remove('is-drawn');
  const m = getComputedStyle(el).backgroundImage.match(/rgba?\([^)]*\)/);
  return m ? m[0] : 'rgba(17,18,54,0.1)';
};

let lastKey = '';

export function drawGrid() {
  const dpr = devicePixelRatio || 1;
  const rem = parseFloat(getComputedStyle(document.documentElement).fontSize);
  const period = 4.8 * rem, first = 4.75 * rem;
  const t = Math.max(1, Math.round(0.1 * rem * dpr)) / dpr; // line thickness: whole device pixels
  const snap = (v) => Math.round(v * dpr) / dpr;

  for (const el of document.querySelectorAll(SEL)) {
    if (!el.offsetParent) { el.replaceChildren(); continue; } // hidden at this breakpoint
    const colour = colourOf(el);
    const r = el.getBoundingClientRect();
    const vertical = el.matches('.gv, .wywd__gv');
    const html = [];
    if (vertical) {
      const left = r.left + scrollX;
      for (let x = 0; x < r.width - 0.5; x += period) {
        const px = snap(left + x) - left; // page position on a whole device pixel
        html.push(`<i style="left:${px.toFixed(3)}px;width:${t}px"></i>`);
      }
    } else {
      const top = pageTop(el);
      let y = (((first - top) % period) + period) % period;
      for (; y < r.height - 0.5; y += period) {
        const py = snap(top + y) - top;
        html.push(`<i style="top:${py.toFixed(3)}px;height:${t}px"></i>`);
      }
    }
    // sections whose grid colour is animated (section-tones.js) keep following their --gc live,
    // instead of the colour it happened to have when the lines were drawn
    el.style.color = getComputedStyle(el).getPropertyValue('--gc').trim() ? 'var(--gc)' : colour;
    el.innerHTML = html.join('');
    el.classList.add('is-drawn');
  }
}

const redraw = () => {
  const key = [document.documentElement.clientWidth, document.documentElement.scrollHeight, devicePixelRatio].join('|');
  if (key === lastKey) return;
  lastKey = key;
  drawGrid();
};

export function initGrid() {
  drawGrid();
  lastKey = '';
  ScrollTrigger.addEventListener('refresh', () => { lastKey = ''; redraw(); });
  document.fonts?.ready.then(() => { lastKey = ''; redraw(); });
  addEventListener('load', () => { lastKey = ''; redraw(); });
  // browser zoom / moving the window to another screen changes devicePixelRatio
  const watchDpr = () => matchMedia(`(resolution: ${devicePixelRatio}dppx)`).addEventListener('change', () => { lastKey = ''; redraw(); watchDpr(); }, { once: true });
  watchDpr();
}
