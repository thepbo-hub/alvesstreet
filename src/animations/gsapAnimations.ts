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
 * Scroll-triggered editorial reveal for the 3-garment catalog:
 * animates each card rectangle, its photo, scroll depth, and all written info inside it.
 */
export function runCatalogScrollReveal(container: HTMLElement): gsap.Context {
  const reduced = prefersReducedMotion();

  const ctx = gsap.context(() => {
    const cards = container.querySelectorAll<HTMLElement>('[data-catalog-item]');
    const header = container.querySelector<HTMLElement>('[data-catalog-header]');

    if (reduced) {
      if (header) gsap.set(header, { opacity: 1, y: 0 });
      container
        .querySelectorAll<HTMLElement>(
          '[data-catalog-item], [data-catalog-frame], [data-catalog-photo], [data-catalog-parallax], [data-catalog-copy]'
        )
        .forEach((el) => {
          gsap.set(el, { opacity: 1, y: 0, yPercent: 0, scale: 1 });
        });
      return;
    }

    if (header) {
      const headerChildren = header.children;
      gsap.fromTo(
        headerChildren.length > 0 ? headerChildren : header,
        { opacity: 0, y: 26 },
        {
          opacity: 1,
          y: 0,
          duration: 0.78,
          stagger: 0.1,
          ease: 'power3.out',
          clearProps: 'transform',
          scrollTrigger: {
            trigger: header,
            start: 'top 88%',
            once: true,
          },
        }
      );
    }

    const isMultiColumn =
      typeof window !== 'undefined' && window.innerWidth >= 768;

    cards.forEach((card, index) => {
      const frame = card.querySelector<HTMLElement>('[data-catalog-frame]');
      const photo = card.querySelector<HTMLElement>('[data-catalog-photo]');
      const parallax = card.querySelector<HTMLElement>(
        '[data-catalog-parallax]'
      );
      const copyItems =
        card.querySelectorAll<HTMLElement>('[data-catalog-copy]');
      const cascadeOffset = isMultiColumn ? (index % 3) * 0.12 : 0;

      const tl = gsap.timeline({
        delay: cascadeOffset,
        scrollTrigger: {
          trigger: card,
          start: 'top 86%',
          once: true,
        },
      });

      if (frame) {
        tl.fromTo(
          frame,
          { opacity: 0, y: 36, scale: 0.97 },
          {
            opacity: 1,
            y: 0,
            scale: 1,
            duration: 0.78,
            ease: 'power3.out',
            clearProps: 'transform',
          },
          0
        );
      } else {
        tl.fromTo(
          card,
          { opacity: 0, y: 36 },
          {
            opacity: 1,
            y: 0,
            duration: 0.78,
            ease: 'power3.out',
            clearProps: 'transform',
          },
          0
        );
      }

      if (photo) {
        tl.fromTo(
          photo,
          { opacity: 0, scale: 1.09, y: 18 },
          {
            opacity: 1,
            scale: 1,
            y: 0,
            duration: 0.92,
            ease: 'power3.out',
            clearProps: 'transform',
          },
          0.08
        );
      }

      if (copyItems.length > 0) {
        tl.fromTo(
          copyItems,
          { opacity: 0, y: 16 },
          {
            opacity: 1,
            y: 0,
            duration: 0.65,
            stagger: 0.08,
            ease: 'power3.out',
            clearProps: 'transform',
          },
          0.18
        );
      }

      if (parallax) {
        gsap.fromTo(
          parallax,
          { yPercent: -3.5 },
          {
            yPercent: 3.5,
            ease: 'none',
            scrollTrigger: {
              trigger: card,
              start: 'top bottom',
              end: 'bottom top',
              scrub: 0.65,
            },
          }
        );
      }
    });
  }, container);

  ScrollTrigger.refresh();
  if (typeof window !== 'undefined') {
    window.requestAnimationFrame(() => ScrollTrigger.refresh());
  }

  return ctx;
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
