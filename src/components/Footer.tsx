import React from 'react';
import { Link } from 'react-router-dom';
import { useStore } from '../context/StoreContext';
import { ScrollAnimations } from './ScrollAnimations';

interface FooterProps {
  onOpenCookieSettings: () => void;
}

export const Footer: React.FC<FooterProps> = ({ onOpenCookieSettings }) => {
  const { products, requestCatalogColorSelection } = useStore();

  return (
    <footer className="border-t border-[#202020] bg-[#080808] px-5 py-10 sm:px-8 lg:px-10">
      <ScrollAnimations>
        <div
          data-scroll-group
          className="mx-auto max-w-[1220px] space-y-6 text-xs text-[#858585]"
        >
          <div
            data-scroll-reveal
            className="flex flex-col items-start justify-between gap-6 sm:flex-row sm:items-center"
          >
            <div>
              <p className="font-semibold tracking-wide text-[#F5F5F5]">
                ALVE&apos;S STREET · Streetwear Personalizado
              </p>
              <p className="mt-1 text-[11px] text-[#858585]">
                [PREENCHER: Nome Empresarial / Razão Social] · CPF/CNPJ: [PREENCHER: 00.000.000/0001-00]
              </p>
            </div>

            <nav
              aria-label="Cores disponíveis no catálogo"
              className="flex flex-wrap items-center gap-5"
            >
              {products.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => void requestCatalogColorSelection(p.slug, false)}
                  className="transition-colors hover:text-[#F5F5F5]"
                >
                  {p.colorName}
                </button>
              ))}
            </nav>
          </div>

          <div
            data-scroll-reveal
            className="flex flex-col items-start justify-between gap-4 border-t border-[#202020] pt-5 sm:flex-row sm:items-center"
          >
            <nav
              aria-label="Links legais e privacidade"
              className="flex flex-wrap items-center gap-x-6 gap-y-2"
            >
              <Link
                to="/privacidade"
                className="underline decoration-[#202020] underline-offset-4 transition-colors hover:text-[#F5F5F5] hover:decoration-[#F5F5F5]"
              >
                Política de Privacidade
              </Link>
              <Link
                to="/termos"
                className="underline decoration-[#202020] underline-offset-4 transition-colors hover:text-[#F5F5F5] hover:decoration-[#F5F5F5]"
              >
                Termos de Uso
              </Link>
              <Link
                to="/cookies"
                className="underline decoration-[#202020] underline-offset-4 transition-colors hover:text-[#F5F5F5] hover:decoration-[#F5F5F5]"
              >
                Política de Cookies
              </Link>
              <button
                type="button"
                onClick={onOpenCookieSettings}
                className="underline decoration-[#202020] underline-offset-4 transition-colors hover:text-[#F5F5F5] hover:decoration-[#F5F5F5]"
              >
                Preferências de cookies
              </button>
            </nav>

            <p className="max-w-lg text-[11px] leading-relaxed text-[#858585]">
              Aviso informativo: preços, prazos de produção, horários de atendimento e status exibidos no site têm caráter informativo e são confirmados no atendimento oficial.
            </p>
          </div>
        </div>
      </ScrollAnimations>
    </footer>
  );
};
