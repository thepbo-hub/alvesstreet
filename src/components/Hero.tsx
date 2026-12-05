import React, { useEffect, useRef } from 'react';
import { ArrowDownRight } from 'lucide-react';
import { CursorReveal } from './CursorReveal';
import { runHeroEntrance } from '../animations/gsapAnimations';

export const Hero: React.FC = () => {
  const heroRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    const el = heroRef.current;
    if (!el) return;
    const ctx = runHeroEntrance(el);
    return () => ctx.revert();
  }, []);

  const handleExploreClick = () => {
    document.getElementById('colecao')?.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <section
      id="hero"
      ref={heroRef}
      className="hero-stage relative border-b border-[#202020] bg-[#080808]"
    >
      <div className="mx-auto grid max-w-[1440px] grid-cols-1 items-center gap-10 px-5 py-10 sm:px-8 sm:py-14 lg:min-h-[calc(100vh-68px)] lg:grid-cols-[minmax(0,0.92fr)_minmax(0,1.08fr)] lg:gap-12 lg:px-12 lg:py-12">
        {/* Editorial Copy Column */}
        <div className="order-2 flex flex-col items-start lg:order-1">
          <p
            data-hero-stagger
            className="font-mono-tabular text-xs font-medium tracking-widest text-[#858585] uppercase"
          >
            Drop 01 · Atelier Sob Encomenda
          </p>

          <h1
            data-hero-stagger
            className="font-display mt-4 max-w-xl text-[clamp(3rem,6vw,5.25rem)] leading-[0.94] font-bold tracking-tight text-balance text-[#F5F5F5]"
          >
            Use sua identidade.
          </h1>

          <p
            data-hero-stagger
            className="mt-5 max-w-md text-base leading-relaxed text-[#858585] sm:text-lg"
          >
            Peças essenciais em Malha PV Premium. Escolha sua opção e finalize direto com a loja.
          </p>

          <div
            data-hero-stagger
            className="mt-9 flex flex-wrap items-center gap-4"
          >
            <button
              type="button"
              onClick={handleExploreClick}
              className="group inline-flex min-h-[46px] items-center gap-3 whitespace-nowrap border border-[#F5F5F5] bg-[#F5F5F5] px-6 py-3 text-xs font-semibold tracking-wide text-[#080808] uppercase transition-colors hover:bg-transparent hover:text-[#F5F5F5] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F5F5F5]"
            >
              <span>Escolher cor no catálogo</span>
              <ArrowDownRight
                className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:translate-y-0.5"
                aria-hidden="true"
              />
            </button>
          </div>
        </div>

        {/* Interactive Cursor Reveal & 3D Tilt Composition */}
        <div
          data-hero-media
          className="order-1 flex w-full items-center justify-center lg:order-2"
        >
          <CursorReveal />
        </div>
      </div>
    </section>
  );
};
