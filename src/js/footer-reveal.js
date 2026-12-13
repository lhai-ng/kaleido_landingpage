// Footer reveal: the footer lies behind the page (and the menu steps aside for it). As the end of "A note from Trang" scrolls up, the
// footer shows from underneath and rises gently into place, slower than the page (parallax): it starts
// half a screen (or half its own height) up, under the founder section, and arrives at the very end.
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

export function initFooterReveal() {
  const footer = document.querySelector('.s-footer');
  if (!footer) return;
  // the menu goes up out of the way while the footer is on screen, and comes back above it
  const nav = document.querySelector('[data-nav]');
  if (nav) {
    ScrollTrigger.create({
      trigger: footer.previousElementSibling || footer,
      start: 'bottom 85%',
      // hidden from there down to the very bottom (at the bottom the trigger reads as "left" its end,
      // so only scrolling back up above the start brings the menu back)
      onEnter: () => nav.classList.add('is-hidden'),
      onLeaveBack: () => nav.classList.remove('is-hidden'),
      onRefresh: (self) => nav.classList.toggle('is-hidden', self.progress > 0),
    });
  }
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  document.documentElement.classList.add('has-footer-reveal');
  const lift = () => Math.min(footer.offsetHeight, innerHeight) * 0.5;
  gsap.fromTo(footer, { y: () => -lift() }, {
    y: 0,
    ease: 'none',
    // measured on the section above (the footer itself is moved by this very tween)
    scrollTrigger: {
      trigger: footer.previousElementSibling || footer,
      start: 'bottom bottom',
      end: () => `+=${footer.offsetHeight}`,
      scrub: true,
      invalidateOnRefresh: true,
    },
  });
}
