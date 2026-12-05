import React, { useEffect, useRef } from 'react';
import { ArrowRight } from 'lucide-react';
import { Hero } from '../components/Hero';
import { HorizontalProductGallery } from '../components/HorizontalProductGallery';
import { ParallaxSection } from '../components/ParallaxSection';
import { Accordion, STORE_FAQ_ITEMS } from '../components/Accordion';
import { ScrollAnimations } from '../components/ScrollAnimations';
import { useStore } from '../context/StoreContext';
import { runCatalogScrollReveal } from '../animations/gsapAnimations';

export const Home: React.FC = () => {
  const { products, isHydratingSession } = useStore();
  const catalogRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    const el = catalogRef.current;
    if (!el) return;
    const ctx = runCatalogScrollReveal(el);
    return () => ctx.revert();
  }, []);

  const handleScrollToCatalog = () => {
    document.getElementById('colecao')?.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <div className="bg-[#080808] text-[#F5F5F5]">
      <Hero />

      {/* Editorial Catalog */}
      <section
        id="colecao"
        ref={catalogRef}
        className="mx-auto max-w-[1220px] px-5 py-14 sm:px-8 sm:py-16 lg:px-10"
      >
        <div
          data-catalog-header
          className="mb-8 flex flex-col justify-between gap-4 border-b border-[#202020] pb-5 sm:flex-row sm:items-end"
        >
          <div>
            <p className="font-mono-tabular text-xs font-medium tracking-widest text-[#858585] uppercase">
              Etapa 01 · Seleção de Cor no Catálogo
            </p>
            <h2 className="font-display mt-2 text-3xl font-bold tracking-tight text-[#F5F5F5] sm:text-4xl">
              Três tons. Silhueta única.
            </h2>
          </div>

          <p className="max-w-sm text-xs leading-relaxed text-[#858585] sm:text-right">
            Escolha a cor da sua camiseta abaixo para personalizar tamanho, estampa e envio pelo WhatsApp.
          </p>
        </div>

        {isHydratingSession && (
          <div
            role="status"
            aria-live="polite"
            className="mb-8 border border-[#202020] bg-[#111111] px-4 py-3 text-xs text-[#858585]"
          >
            Sincronizando estado da sessão...
          </div>
        )}

        <HorizontalProductGallery products={products} />
      </section>

      {/* Editorial Concrete Lookbook Parallax */}
      <ParallaxSection />

      {/* Restrained Editorial Atelier & Guided Flow Strip */}
      <ScrollAnimations>
        <section
          id="editorial-manifesto"
          data-scroll-group
          className="border-t border-[#202020] bg-[#111111]"
        >
          <div className="mx-auto grid max-w-[1220px] grid-cols-1 items-center gap-10 px-5 py-14 sm:px-8 lg:grid-cols-[1.15fr_0.85fr] lg:px-10 lg:py-16">
            <div>
              <p
                data-scroll-reveal
                className="font-mono-tabular text-xs font-medium tracking-widest text-[#858585] uppercase"
              >
                Estúdio de Personalização
              </p>
              <h2
                data-scroll-reveal
                className="font-display mt-3 max-w-2xl text-3xl leading-[1.02] font-bold tracking-tight text-balance text-[#F5F5F5] sm:text-4xl"
              >
                Da escolha da cor ao envio pelo WhatsApp.
              </h2>

              <div className="mt-7 grid grid-cols-1 gap-4 border-t border-[#202020] pt-6 sm:grid-cols-3">
                <div data-scroll-reveal>
                  <span className="font-mono-tabular text-[11px] text-[#858585]">
                    01
                  </span>
                  <p className="mt-1 text-xs font-semibold text-[#F5F5F5] uppercase">
                    Escolha a cor
                  </p>
                  <p className="mt-1 text-xs leading-relaxed text-[#858585]">
                    Selecione branca, marrom ou preta diretamente no catálogo.
                  </p>
                </div>
                <div data-scroll-reveal>
                  <span className="font-mono-tabular text-[11px] text-[#858585]">
                    02
                  </span>
                  <p className="mt-1 text-xs font-semibold text-[#F5F5F5] uppercase">
                    Estampa Sim ou Não
                  </p>
                  <p className="mt-1 text-xs leading-relaxed text-[#858585]">
                    Escolha tamanho, quantidade e informe se deseja estampa personalizada na camiseta.
                  </p>
                </div>
                <div data-scroll-reveal>
                  <span className="font-mono-tabular text-[11px] text-[#858585]">
                    03
                  </span>
                  <p className="mt-1 text-xs font-semibold text-[#F5F5F5] uppercase">
                    Sacola e WhatsApp
                  </p>
                  <p className="mt-1 text-xs leading-relaxed text-[#858585]">
                    Adicione à sacola ou envie o resumo completo diretamente para o WhatsApp da loja.
                  </p>
                </div>
              </div>
            </div>

            <div
              data-scroll-reveal
              className="flex flex-col items-start gap-5 lg:items-end lg:text-right"
            >
              <p className="max-w-md text-sm leading-relaxed text-[#858585]">
                Selecione a cor, o tamanho e se deseja estampa personalizada. Seu pedido segue pronto para o atendimento oficial pelo WhatsApp.
              </p>
              <button
                type="button"
                onClick={handleScrollToCatalog}
                className="inline-flex min-h-[44px] items-center gap-2.5 border border-[#F5F5F5] bg-[#F5F5F5] px-5 py-2.5 text-xs font-semibold tracking-wide text-[#080808] uppercase transition-colors hover:bg-transparent hover:text-[#F5F5F5]"
              >
                <span>Selecionar cor no catálogo</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </div>
        </section>

        {/* Institutional Specs, Size Guide & FAQ Accordion */}
        <section
          id="informacoes"
          data-scroll-group
          className="border-t border-[#202020] bg-[#080808]"
        >
          <div className="mx-auto grid max-w-[1220px] grid-cols-1 gap-10 px-5 py-14 sm:px-8 lg:grid-cols-[0.8fr_1.2fr] lg:gap-14 lg:px-10 lg:py-16">
            <div data-scroll-reveal>
              <p className="font-mono-tabular text-xs font-medium tracking-widest text-[#858585] uppercase">
                Detalhes &amp; Atendimento
              </p>
              <h2 className="font-display mt-3 text-3xl leading-[1.02] font-bold tracking-tight text-[#F5F5F5] sm:text-4xl">
                Especificações e dúvidas frequentes.
              </h2>
              <p className="mt-4 max-w-sm text-xs leading-relaxed text-[#858585] sm:text-sm">
                Informações completas sobre malha, modelagem oversized, personalização, logística de frete e trocas.
              </p>
            </div>

            <div data-scroll-reveal>
              <Accordion items={STORE_FAQ_ITEMS} defaultOpenId="composicao-tecido" />
            </div>
          </div>
        </section>
      </ScrollAnimations>
    </div>
  );
};
