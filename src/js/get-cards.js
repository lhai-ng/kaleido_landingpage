// "Before / While / After you write": the two side cards lean in (Figma 3D space) and lie down flat
// as the section scrolls in. The unfold starts when the cards come up from the bottom of the screen
// and is done after 80% of a screen height of scrolling. Desktop only (the 3D layout is desktop only).
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

export function initGetCards() {
  const cards = document.querySelectorAll('.s-get .k58, .s-get .k65');
  if (!cards.length || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  gsap.matchMedia().add('(min-width: 1024px)', () => {
    gsap.fromTo(cards, { '--fold': 1 }, {
      '--fold': 0,
      ease: 'none',
      scrollTrigger: {
        trigger: cards[0],
        start: 'top bottom',
        end: () => `+=${window.innerHeight * 0.8}`,
        scrub: 0.5,
        invalidateOnRefresh: true,
      },
    });
    return () => cards.forEach((c) => c.style.removeProperty('--fold'));
  });
}
