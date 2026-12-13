// Sticky nav: always shown (except over the full-size video); mobile drawer toggle.
export function initNav(lenis) {
  const nav = document.querySelector('[data-nav]');
  if (!nav) return;
  const toggle = nav.querySelector('[data-nav-toggle]');

  // the menu stays put while scrolling; only the video scene moves it away (`is-away`, wywd-intro.js)
  addEventListener('nav:show', () => nav.classList.remove('is-hidden'));

  const setOpen = (open) => {
    nav.classList.toggle('is-open', open);
    toggle?.setAttribute('aria-expanded', String(open));
  };
  toggle?.addEventListener('click', () => setOpen(!nav.classList.contains('is-open')));

  // in-page links scroll smoothly through Lenis
  document.addEventListener('click', (e) => {
    const a = e.target.closest('a[href^="#"]');
    if (!a) return;
    const id = a.getAttribute('href').slice(1);
    const target = id && document.getElementById(id);
    if (!target) return;
    e.preventDefault();
    setOpen(false);
    lenis.scrollTo(target, { offset: 0, duration: 1.1 });
  });
}
