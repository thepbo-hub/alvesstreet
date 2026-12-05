import React, { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ClipboardList, Menu, ShoppingBag, X } from 'lucide-react';
import { BRAND_ASSETS } from '../data/products';
import { useStore } from '../context/StoreContext';
import { OrderRecoveryModal } from './OrderRecoveryModal';

export const Header: React.FC = () => {
  const {
    totalItemsCount,
    setCartOpen,
    activeDraft,
    recentOrders,
    requestCatalogColorSelection,
  } = useStore();

  const [logoSrc, setLogoSrc] = useState(BRAND_ASSETS.logoC.primarySrc);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [recoveryOpen, setRecoveryOpen] = useState(false);

  const location = useLocation();
  const navigate = useNavigate();

  const handleScrollLink = (sectionId: string) => {
    setMobileMenuOpen(false);
    if (location.pathname !== '/') {
      navigate('/');
      window.setTimeout(() => {
        document.getElementById(sectionId)?.scrollIntoView({ behavior: 'smooth' });
      }, 120);
      return;
    }
    document.getElementById(sectionId)?.scrollIntoView({ behavior: 'smooth' });
  };

  const handlePersonalizeNav = () => {
    setMobileMenuOpen(false);
    if (activeDraft && activeDraft.status === 'Em personalização') {
      void requestCatalogColorSelection(activeDraft.productSlug, true);
      return;
    }
    handleScrollLink('colecao');
  };

  return (
    <>
      <header className="sticky top-0 z-40 border-b border-[#202020] bg-[#080808]">
        <div className="mx-auto flex h-[68px] max-w-[1440px] items-center justify-between gap-6 px-5 sm:px-8 lg:px-12">
          {/* Zone 1: Brand Wordmark (Original Image C preserved) */}
          <Link
            to="/"
            onClick={() => setMobileMenuOpen(false)}
            className="flex shrink-0 items-center focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#F5F5F5]"
            aria-label="Alve's Street — Página inicial"
          >
            <img
              src={logoSrc}
              alt={BRAND_ASSETS.logoC.alt}
              referrerPolicy="no-referrer"
              onError={() => {
                if (logoSrc !== BRAND_ASSETS.logoC.fallbackSrc) {
                  setLogoSrc(BRAND_ASSETS.logoC.fallbackSrc);
                }
              }}
              className="h-9 w-auto object-contain invert mix-blend-screen sm:h-11"
            />
          </Link>

          {/* Zone 2: Minimalist Single-Line Navigation */}
          <nav
            aria-label="Navegação principal"
            className="hidden items-center gap-8 text-sm font-medium text-[#858585] md:flex"
          >
            <button
              type="button"
              onClick={() => handleScrollLink('hero')}
              className="shrink-0 whitespace-nowrap transition-colors hover:text-[#F5F5F5]"
            >
              Identidade
            </button>
            <button
              type="button"
              onClick={() => handleScrollLink('colecao')}
              className="shrink-0 whitespace-nowrap transition-colors hover:text-[#F5F5F5]"
            >
              Produtos
            </button>
            <button
              type="button"
              onClick={handlePersonalizeNav}
              className="shrink-0 whitespace-nowrap transition-colors hover:text-[#F5F5F5]"
            >
              Personalizar
            </button>
            <button
              type="button"
              onClick={() => handleScrollLink('editorial-manifesto')}
              className="shrink-0 whitespace-nowrap transition-colors hover:text-[#F5F5F5]"
            >
              Estúdio
            </button>
          </nav>

          {/* Zone 3: Orders Recovery + Bag Action + Mobile Trigger */}
          <div className="flex shrink-0 items-center gap-2.5">
            <button
              type="button"
              onClick={() => setRecoveryOpen(true)}
              aria-label="Abrir pedidos salvos"
              className="inline-flex min-h-[40px] shrink-0 items-center gap-2 whitespace-nowrap border border-[#202020] bg-[#111111] px-3.5 py-2 text-xs font-medium text-[#F5F5F5] transition-colors hover:border-[#858585] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F5F5F5]"
            >
              <ClipboardList className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">Pedidos</span>
              <span className="font-mono-tabular text-[#858585]">
                {String(recentOrders.length).padStart(2, '0')}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setCartOpen(true)}
              aria-label={`Abrir sacola com ${totalItemsCount} ${
                totalItemsCount === 1 ? 'item' : 'itens'
              }`}
              className="inline-flex min-h-[40px] shrink-0 items-center gap-2 whitespace-nowrap border border-[#202020] bg-[#111111] px-3.5 py-2 text-xs font-medium text-[#F5F5F5] transition-colors hover:border-[#858585] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F5F5F5]"
            >
              <ShoppingBag className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Sacola</span>
              <span className="font-mono-tabular text-[#858585]">
                {String(totalItemsCount).padStart(2, '0')}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label={mobileMenuOpen ? 'Fechar menu' : 'Abrir menu'}
              aria-expanded={mobileMenuOpen}
              className="inline-flex h-[40px] w-[40px] items-center justify-center border border-[#202020] bg-[#111111] text-[#F5F5F5] transition-colors hover:border-[#858585] md:hidden"
            >
              {mobileMenuOpen ? (
                <X className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Menu className="h-4 w-4" aria-hidden="true" />
              )}
            </button>
          </div>
        </div>

        {/* Mobile Compact Menu */}
        {mobileMenuOpen && (
          <nav
            aria-label="Menu mobile"
            className="border-t border-[#202020] bg-[#080808] px-5 py-4 md:hidden"
          >
            <div className="flex flex-col gap-1">
              <button
                type="button"
                onClick={() => handleScrollLink('hero')}
                className="py-2.5 text-left text-sm font-medium text-[#F5F5F5]"
              >
                Identidade
              </button>
              <button
                type="button"
                onClick={() => handleScrollLink('colecao')}
                className="py-2.5 text-left text-sm font-medium text-[#F5F5F5]"
              >
                Produtos
              </button>
              <button
                type="button"
                onClick={handlePersonalizeNav}
                className="py-2.5 text-left text-sm font-medium text-[#F5F5F5]"
              >
                Personalizar estampa
              </button>
              <button
                type="button"
                onClick={() => handleScrollLink('editorial-manifesto')}
                className="py-2.5 text-left text-sm font-medium text-[#858585]"
              >
                Estúdio
              </button>
            </div>
          </nav>
        )}
      </header>

      <OrderRecoveryModal
        open={recoveryOpen}
        onClose={() => setRecoveryOpen(false)}
      />
    </>
  );
};
