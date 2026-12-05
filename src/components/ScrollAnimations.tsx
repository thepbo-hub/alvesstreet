import React, { useEffect, useRef } from 'react';
import gsap from 'gsap';
import { prefersReducedMotion, ScrollTrigger } from '../animations/gsapAnimations';

export function mountEditorialScrollTriggers(root: HTMLElement): gsap.Context {
  const reduced = prefersReducedMotion();

  return gsap.context(() => {
    const groups = root.querySelectorAll<HTMLElement>('[data-scroll-group]');

    if (reduced) {
      root
        .querySelectorAll<HTMLElement>('[data-scroll-reveal], [data-scroll-media]')
        .forEach((el) => {
          gsap.set(el, { opacity: 1, y: 0, scale: 1 });
        });
      return;
    }

    groups.forEach((group) => {
      const items = group.querySelectorAll<HTMLElement>('[data-scroll-reveal]');
      if (items.length > 0) {
        gsap.fromTo(
          items,
          { opacity: 0, y: 24 },
          {
            opacity: 1,
            y: 0,
            duration: 0.72,
            stagger: 0.09,
            ease: 'power3.out',
            clearProps: 'transform',
            scrollTrigger: {
              trigger: group,
              start: 'top 84%',
              once: true,
            },
          }
        );
      }

      const mediaItems = group.querySelectorAll<HTMLElement>('[data-scroll-media]');
      if (mediaItems.length > 0) {
        gsap.fromTo(
          mediaItems,
          { opacity: 0.85, scale: 1.04 },
          {
            opacity: 1,
            scale: 1,
            duration: 0.9,
            ease: 'power3.out',
            clearProps: 'transform',
            scrollTrigger: {
              trigger: group,
              start: 'top 85%',
              once: true,
            },
          }
        );
      }
    });

    const singleBlocks = root.querySelectorAll<HTMLElement>(
      '[data-scroll-reveal]:not([data-scroll-group] [data-scroll-reveal])'
    );
    singleBlocks.forEach((el) => {
      gsap.fromTo(
        el,
        { opacity: 0, y: 22 },
        {
          opacity: 1,
          y: 0,
          duration: 0.7,
          ease: 'power3.out',
          clearProps: 'transform',
          scrollTrigger: {
            trigger: el,
            start: 'top 86%',
            once: true,
          },
        }
      );
    });
  }, root);
}

interface ScrollAnimationsProps {
  children: React.ReactNode;
  className?: string;
}

export const ScrollAnimations: React.FC<ScrollAnimationsProps> = ({
  children,
  className,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const ctx = mountEditorialScrollTriggers(el);
    ScrollTrigger.refresh();
    return () => ctx.revert();
  }, []);

  return (
    <div ref={containerRef} className={className}>
      {children}
    </div>
  );
};
