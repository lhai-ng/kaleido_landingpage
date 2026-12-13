// Sticky nav: always shown, except over the full-size video (`is-away`, wywd-intro.js) and over the
// footer (`is-hidden`, footer-reveal.js); mobile drawer toggle; in-page links scroll through Lenis.
export function initNav(lenis) {
  const nav = document.querySelector('[data-nav]');
  if (!nav) return;
  const toggle = nav.querySelector('[data-nav-toggle]');

  const setOpen = (open) => {
    nav.classList.toggle('is-open', open);
    toggle?.setAttribute('aria-expanded', String(open));
  };
  toggle?.addEventListener('click', () => setOpen(!nav.classList.contains('is-open')));

  // mobile drawer links: every word in its own mask so it can rise into view (nav.css), one line after another
  nav.querySelectorAll('[data-nav-drawer] > a:not(.nav__cta)').forEach((a, i) => {
    a.style.setProperty('--i', i);
    a.innerHTML = a.textContent.trim().split(/\s+/)
      .map((w) => `<span class="rv"><span class="rv__i">${w}</span></span>`).join(' ');
  });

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
