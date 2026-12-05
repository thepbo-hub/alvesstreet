import React, { useEffect, useRef } from 'react';
import { ArrowRight, Lock, Trash2 } from 'lucide-react';
import { Hero } from '../components/Hero';
import { ProductCard } from '../components/ProductCard';
import { useStore } from '../context/StoreContext';
import { runCatalogScrollReveal } from '../animations/gsapAnimations';

export const Home: React.FC = () => {
  const { products, activeDraft, requestCatalogColorSelection, discardDraftOrder } =
    useStore();
  const catalogRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    const el = catalogRef.current;
    if (!el) return;
    const ctx = runCatalogScrollReveal(el);
    return () => ctx.revert();
  }, []);

  const handleManifestoAction = () => {
    if (activeDraft && activeDraft.status === 'Em personalização') {
      void requestCatalogColorSelection(activeDraft.productSlug, true);
      return;
    }
    document.getElementById('colecao')?.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <div className="bg-[#080808] text-[#F5F5F5]">
      <Hero />

      {/* Editorial 3-Garment Catalog */}
      <section
        id="colecao"
        ref={catalogRef}
        className="mx-auto max-w-[1440px] px-5 py-16 sm:px-8 sm:py-24 lg:px-12"
      >
        <div
          data-catalog-header
          className="mb-10 flex flex-col justify-between gap-4 border-b border-[#202020] pb-6 sm:flex-row sm:items-end"
        >
          <div>
            <p className="font-mono-tabular text-xs font-medium tracking-widest text-[#858585] uppercase">
              Etapa 01 · Seleção de Cor no Catálogo
            </p>
            <h2 className="font-display mt-2 text-3xl font-bold tracking-tight text-[#F5F5F5] sm:text-5xl">
              Três tons. Silhueta única.
            </h2>
          </div>
          <p className="max-w-sm text-xs leading-relaxed text-[#858585]">
            Escolha a cor da sua camiseta abaixo. Ao entrar na página de configuração, a cor escolhida permanece fixa durante toda a personalização.
          </p>
        </div>

        {/* Active Configuration Banner when returning to catalog */}
        {activeDraft && activeDraft.status === 'Em personalização' && (
          <div className="mb-10 flex flex-col items-start justify-between gap-4 border border-[#202020] bg-[#111111] px-5 py-4 sm:flex-row sm:items-center">
            <div className="flex items-center gap-3 text-xs">
              <Lock className="h-4 w-4 shrink-0 text-[#F5F5F5]" aria-hidden="true" />
              <div>
                <p className="font-medium text-[#F5F5F5]">
                  Configuração ativa: Camiseta {activeDraft.colorName}{' '}
                  <span className="font-mono-tabular text-[#858585]">
                    ({activeDraft.id})
                  </span>
                </p>
                <p className="mt-0.5 text-[#858585]">
                  {`Estampa personalizada: ${
                    activeDraft.hasCustomization ? 'Sim' : 'Não'
                  }. Retome esta configuração, descarte ou escolha outra cor abaixo.`}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() => void discardDraftOrder(activeDraft.id)}
                className="inline-flex min-h-[40px] shrink-0 items-center gap-1.5 border border-[#202020] bg-[#080808] px-3.5 py-2 text-xs font-medium text-[#858585] transition-colors hover:border-[#858585] hover:text-[#F5F5F5]"
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Descartar</span>
              </button>

              <button
                type="button"
                onClick={() =>
                  void requestCatalogColorSelection(activeDraft.productSlug, true)
                }
                className="inline-flex min-h-[40px] shrink-0 items-center gap-2 border border-[#F5F5F5] bg-[#F5F5F5] px-4 py-2 text-xs font-semibold tracking-wide text-[#080808] uppercase transition-colors hover:bg-transparent hover:text-[#F5F5F5]"
              >
                <span>Continuar {activeDraft.colorName}</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 gap-10 md:grid-cols-3 md:gap-8 lg:gap-10">
          {products.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
      </section>

      {/* Restrained Editorial Atelier & Guided Flow Strip */}
      <section
        id="editorial-manifesto"
        className="border-t border-[#202020] bg-[#111111]"
      >
        <div className="mx-auto grid max-w-[1440px] grid-cols-1 items-center gap-10 px-5 py-16 sm:px-8 lg:grid-cols-[1.15fr_0.85fr] lg:px-12 lg:py-20">
          <div>
            <p className="font-mono-tabular text-xs font-medium tracking-widest text-[#858585] uppercase">
              Estúdio de Personalização
            </p>
            <h2 className="font-display mt-3 max-w-2xl text-3xl leading-[1.02] font-bold tracking-tight text-balance text-[#F5F5F5] sm:text-5xl">
              Da escolha da cor ao envio pelo WhatsApp.
            </h2>

            <div className="mt-8 grid grid-cols-1 gap-4 border-t border-[#202020] pt-6 sm:grid-cols-3">
              <div>
                <span className="font-mono-tabular text-[11px] text-[#858585]">
                  01
                </span>
                <p className="mt-1 text-xs font-semibold text-[#F5F5F5] uppercase">
                  Seleção fixa
                </p>
                <p className="mt-1 text-xs leading-relaxed text-[#858585]">
                  Defina branca, marrom ou preta no catálogo para travar a base do pedido.
                </p>
              </div>
              <div>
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
              <div>
                <span className="font-mono-tabular text-[11px] text-[#858585]">
                  03
                </span>
                <p className="mt-1 text-xs font-semibold text-[#F5F5F5] uppercase">
                  Pedido rastreável
                </p>
                <p className="mt-1 text-xs leading-relaxed text-[#858585]">
                  Identificador único, cálculo no servidor e envio integrado ao WhatsApp da loja.
                </p>
              </div>
            </div>
          </div>

          <div className="flex flex-col items-start gap-5 lg:items-end lg:text-right">
            <p className="max-w-md text-sm leading-relaxed text-[#858585]">
              Selecione a cor, o tamanho e se deseja estampa personalizada. Seu pedido segue pronto para o atendimento oficial pelo WhatsApp.
            </p>
            <button
              type="button"
              onClick={handleManifestoAction}
              className="inline-flex min-h-[46px] items-center gap-2.5 border border-[#F5F5F5] bg-[#F5F5F5] px-6 py-3 text-xs font-semibold tracking-wide text-[#080808] uppercase transition-colors hover:bg-transparent hover:text-[#F5F5F5]"
            >
              <span>
                {activeDraft?.status === 'Em personalização'
                  ? `Retomar Camiseta ${activeDraft.colorName}`
                  : 'Selecionar cor no catálogo'}
              </span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      </section>
    </div>
  );
};
