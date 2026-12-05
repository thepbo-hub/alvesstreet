import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

export function prefersReducedMotion(): boolean {
  return (
    typeof window !== 'undefined' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

/**
 * Staggered editorial entrance for the Hero section.
 */
export function runHeroEntrance(container: HTMLElement): gsap.Context {
  const reduced = prefersReducedMotion();

  return gsap.context(() => {
    const items = container.querySelectorAll('[data-hero-stagger]');
    const media = container.querySelector('[data-hero-media]');

    if (reduced) {
      gsap.set(items, { opacity: 1, y: 0 });
      if (media) gsap.set(media, { opacity: 1, scale: 1 });
      return;
    }

    const tl = gsap.timeline({ defaults: { ease: 'power3.out' } });

    if (media) {
      tl.fromTo(
        media,
        { opacity: 0, scale: 0.97, y: 18 },
        { opacity: 1, scale: 1, y: 0, duration: 1.0 },
        0
      );
    }

    if (items.length > 0) {
      tl.fromTo(
        items,
        { opacity: 0, y: 24 },
        {
          opacity: 1,
          y: 0,
          duration: 0.8,
          stagger: 0.1,
        },
        0.15
      );
    }
  }, container);
}

/**
 * Scroll-triggered editorial reveal for the 3-garment catalog.
 */
export function runCatalogScrollReveal(container: HTMLElement): gsap.Context {
  const reduced = prefersReducedMotion();

  return gsap.context(() => {
    const cards = container.querySelectorAll('[data-catalog-item]');
    const header = container.querySelector('[data-catalog-header]');

    if (reduced) {
      if (header) gsap.set(header, { opacity: 1, y: 0 });
      gsap.set(cards, { opacity: 1, y: 0 });
      return;
    }

    if (header) {
      gsap.fromTo(
        header,
        { opacity: 0, y: 24 },
        {
          opacity: 1,
          y: 0,
          duration: 0.75,
          ease: 'power3.out',
          scrollTrigger: {
            trigger: header,
            start: 'top 86%',
            once: true,
          },
        }
      );
    }

    if (cards.length > 0) {
      gsap.fromTo(
        cards,
        { opacity: 0, y: 36 },
        {
          opacity: 1,
          y: 0,
          duration: 0.85,
          stagger: 0.14,
          ease: 'power3.out',
          scrollTrigger: {
            trigger: container,
            start: 'top 78%',
            once: true,
          },
        }
      );
    }
  }, container);
}

/**
 * Smooth entrance for the Product Detail route.
 */
export function runProductPageEntrance(container: HTMLElement): gsap.Context {
  const reduced = prefersReducedMotion();

  return gsap.context(() => {
    const blocks = container.querySelectorAll('[data-pdp-reveal]');
    if (reduced) {
      gsap.set(blocks, { opacity: 1, y: 0 });
      return;
    }

    gsap.fromTo(
      blocks,
      { opacity: 0, y: 20 },
      {
        opacity: 1,
        y: 0,
        duration: 0.65,
        stagger: 0.08,
        ease: 'power3.out',
      }
    );
  }, container);
}

export { ScrollTrigger };
