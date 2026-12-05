import React, { useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import type { GarmentProduct } from '../data/products';
import { prefersReducedMotion, ScrollTrigger } from '../animations/gsapAnimations';
import { ProductCard } from './ProductCard';

interface HorizontalProductGalleryProps {
  products: GarmentProduct[];
  emptyMessage?: string;
}

const HORIZONTAL_PIN_THRESHOLD = 6;

export const HorizontalProductGallery: React.FC<HorizontalProductGalleryProps> = ({
  products,
  emptyMessage = 'Nenhuma camiseta encontrada para esta seleção.',
}) => {
  const enableHorizontalMode = products.length >= HORIZONTAL_PIN_THRESHOLD;

  const pinSectionRef = useRef<HTMLDivElement | null>(null);
  const trackRef = useRef<HTMLDivElement | null>(null);
  const mobileStripRef = useRef<HTMLDivElement | null>(null);

  const [progressPct, setProgressPct] = useState(0);
  const [isDesktop, setIsDesktop] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 1024 : true
  );

  useEffect(() => {
    const mq = window.matchMedia('(min-width: 1024px)');
    const sync = () => setIsDesktop(mq.matches);
    sync();
    mq.addEventListener('change', sync);
    return () => mq.removeEventListener('change', sync);
  }, []);

  const useDesktopHorizontalPin =
    enableHorizontalMode && isDesktop && !prefersReducedMotion();

  useEffect(() => {
    if (!useDesktopHorizontalPin) {
      setProgressPct(0);
      return;
    }

    const triggerEl = pinSectionRef.current;
    const trackEl = trackRef.current;
    if (!triggerEl || !trackEl) return;

    const ctx = gsap.context(() => {
      const getDistance = () =>
        Math.max(0, trackEl.scrollWidth - triggerEl.clientWidth);

      gsap.to(trackEl, {
        x: () => -getDistance(),
        ease: 'none',
        scrollTrigger: {
          trigger: triggerEl,
          pin: true,
          scrub: 0.85,
          invalidateOnRefresh: true,
          end: () => `+=${Math.max(getDistance(), 400)}`,
          onUpdate: (self) => {
            setProgressPct(Math.round(self.progress * 100));
          },
        },
      });
    }, triggerEl);

    ScrollTrigger.refresh();
    return () => {
      ctx.revert();
    };
  }, [useDesktopHorizontalPin, products.length]);

  const scrollMobileStripBy = (direction: -1 | 1) => {
    const strip = mobileStripRef.current;
    if (!strip) return;
    const step = Math.max(280, Math.round(strip.clientWidth * 0.8));
    strip.scrollBy({ left: direction * step, behavior: 'smooth' });
  };

  if (products.length === 0) {
    return (
      <div className="border border-[#202020] bg-[#111111] px-6 py-14 text-center">
        <p className="text-sm text-[#858585]">{emptyMessage}</p>
      </div>
    );
  }

  // Standard 3-column architectural grid while catalog has < 6 items
  if (!enableHorizontalMode) {
    return (
      <div className="grid grid-cols-1 gap-8 md:grid-cols-3 md:gap-7 lg:gap-8">
        {products.map((product) => (
          <ProductCard key={product.id} product={product} />
        ))}
      </div>
    );
  }

  // Automatic horizontal pinned gallery on desktop (products.length >= 6)
  if (useDesktopHorizontalPin) {
    return (
      <div ref={pinSectionRef} className="overflow-hidden">
        <div className="mb-6 flex items-center justify-between gap-4 border-b border-[#202020] pb-3">
          <span className="font-mono-tabular text-[11px] tracking-widest text-[#858585] uppercase">
            Galeria Horizontal · {String(products.length).padStart(2, '0')} peças
          </span>
          <div className="flex items-center gap-3">
            <div className="h-[2px] w-36 bg-[#202020]">
              <div
                className="h-full bg-[#F5F5F5] transition-[width] duration-150"
                style={{ width: `${Math.max(8, progressPct)}%` }}
              />
            </div>
            <span className="font-mono-tabular w-9 text-right text-[11px] text-[#858585]">
              {progressPct}%
            </span>
          </div>
        </div>

        <div
          ref={trackRef}
          className="flex w-max items-start gap-7 will-change-transform"
        >
          {products.map((product) => (
            <div key={product.id} className="w-[310px] shrink-0 xl:w-[340px]">
              <ProductCard product={product} />
            </div>
          ))}
        </div>
      </div>
    );
  }

  // Accessible mobile / reduced-motion horizontal snap strip (products.length >= 6)
  return (
    <div>
      <div className="mb-4 flex items-center justify-between gap-3">
        <span className="font-mono-tabular text-[11px] tracking-widest text-[#858585] uppercase">
          Deslize para explorar ({products.length} peças)
        </span>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => scrollMobileStripBy(-1)}
            aria-label="Peça anterior"
            className="inline-flex h-9 w-9 items-center justify-center border border-[#202020] bg-[#111111] text-[#858585] transition-colors hover:border-[#858585] hover:text-[#F5F5F5]"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => scrollMobileStripBy(1)}
            aria-label="Próxima peça"
            className="inline-flex h-9 w-9 items-center justify-center border border-[#202020] bg-[#111111] text-[#858585] transition-colors hover:border-[#858585] hover:text-[#F5F5F5]"
          >
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </div>

      <div
        ref={mobileStripRef}
        className="flex snap-x snap-mandatory gap-6 overflow-x-auto pb-4"
      >
        {products.map((product) => (
          <div
            key={product.id}
            className="w-[82vw] max-w-[360px] shrink-0 snap-start"
          >
            <ProductCard product={product} />
          </div>
        ))}
      </div>
    </div>
  );
};
