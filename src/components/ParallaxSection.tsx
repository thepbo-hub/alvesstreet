import React, { useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { ArrowRight } from 'lucide-react';
import campaignPhoto from '../assets/images/streetwear_concrete_campaign_1796453422086.jpg';
import { prefersReducedMotion, ScrollTrigger } from '../animations/gsapAnimations';

export const ParallaxSection: React.FC = () => {
  const sectionRef = useRef<HTMLElement | null>(null);
  const mediaWrapRef = useRef<HTMLDivElement | null>(null);
  const contentRef = useRef<HTMLDivElement | null>(null);
  const [imageFailed, setImageFailed] = useState(false);

  useEffect(() => {
    const sectionEl = sectionRef.current;
    const mediaEl = mediaWrapRef.current;
    const contentEl = contentRef.current;
    if (!sectionEl || !mediaEl) return;

    const reduced = prefersReducedMotion();

    const ctx = gsap.context(() => {
      if (reduced) {
        gsap.set(mediaEl, { yPercent: 0 });
        if (contentEl) gsap.set(contentEl, { opacity: 1, y: 0 });
        return;
      }

      gsap.fromTo(
        mediaEl,
        { yPercent: -8 },
        {
          yPercent: 8,
          ease: 'none',
          scrollTrigger: {
            trigger: sectionEl,
            start: 'top bottom',
            end: 'bottom top',
            scrub: 0.6,
          },
        }
      );

      if (contentEl) {
        gsap.fromTo(
          contentEl.querySelectorAll('[data-parallax-reveal]'),
          { opacity: 0, y: 22 },
          {
            opacity: 1,
            y: 0,
            duration: 0.75,
            stagger: 0.09,
            ease: 'power3.out',
            scrollTrigger: {
              trigger: sectionEl,
              start: 'top 76%',
              once: true,
            },
          }
        );
      }
    }, sectionEl);

    ScrollTrigger.refresh();
    return () => ctx.revert();
  }, []);

  const handleCampaignAction = () => {
    document.getElementById('colecao')?.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <section
      ref={sectionRef}
      aria-labelledby="lookbook-parallax-heading"
      className="relative isolate overflow-hidden border-t border-[#202020] bg-[#080808]"
    >
      {/* Parallax Image Container */}
      <div
        ref={mediaWrapRef}
        aria-hidden="true"
        className="pointer-events-none absolute -top-[12%] right-0 -bottom-[12%] left-0 z-0 will-change-transform"
      >
        {!imageFailed ? (
          <img
            src={campaignPhoto}
            alt="Campanha editorial Alve's Street em concreto arquitetônico"
            referrerPolicy="no-referrer"
            loading="lazy"
            onError={() => setImageFailed(true)}
            className="h-full w-full object-cover object-right opacity-85"
          />
        ) : (
          <div className="h-full w-full bg-[radial-gradient(circle_at_72%_40%,#242424_0%,#111111_52%,#080808_100%)]" />
        )}
      </div>

      {/* Editorial Contrast Scrim */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-10 bg-gradient-to-r from-[#080808]/95 via-[#080808]/78 to-[#080808]/30"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-10 bg-gradient-to-t from-[#080808]/70 via-transparent to-[#080808]/40"
      />

      {/* Foreground Editorial Copy */}
      <div
        ref={contentRef}
        className="relative z-20 mx-auto flex min-h-[380px] max-w-[1220px] flex-col justify-end px-5 py-14 sm:min-h-[440px] sm:px-8 sm:py-16 lg:px-10"
      >
        <div className="max-w-xl">
          <p
            data-parallax-reveal
            className="font-mono-tabular text-xs font-medium tracking-widest text-[#858585] uppercase"
          >
            Campanha · Concreto &amp; Estrutura
          </p>
          <h2
            id="lookbook-parallax-heading"
            data-parallax-reveal
            className="font-display mt-3 text-4xl leading-[0.96] font-bold tracking-tight text-balance text-[#F5F5F5] sm:text-5xl"
          >
            Peso visual sem excesso.
          </h2>
          <p
            data-parallax-reveal
            className="mt-4 max-w-md text-sm leading-relaxed text-[#D4D4D4]"
          >
            Malha PV Premium com tratamento antipilling, gola canelada 2.1 e ombro caído em três cores essenciais. Configure sua peça em segundos e finalize direto com a loja.
          </p>

          <div data-parallax-reveal className="mt-6">
            <button
              type="button"
              onClick={handleCampaignAction}
              className="inline-flex min-h-[44px] items-center gap-2.5 border border-[#F5F5F5] bg-[#F5F5F5] px-5 py-2.5 text-xs font-semibold tracking-wide text-[#080808] uppercase transition-colors hover:bg-transparent hover:text-[#F5F5F5]"
            >
              <span>Explorar cores disponíveis</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>
    </section>
  );
};
