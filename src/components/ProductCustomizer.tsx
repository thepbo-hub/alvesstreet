import React from 'react';
import { Check } from 'lucide-react';

interface ProductCustomizerProps {
  hasCustomization: boolean;
  onChangeCustomization: (value: boolean) => void;
  disabled?: boolean;
}

export const ProductCustomizer: React.FC<ProductCustomizerProps> = ({
  hasCustomization,
  onChangeCustomization,
  disabled = false,
}) => {
  return (
    <div className="border-t border-[#202020] pt-5">
      <div>
        <h2
          id="custom-print-question"
          className="text-xs font-semibold tracking-wide text-[#F5F5F5] uppercase"
        >
          03 · Estampa Personalizada
        </h2>
        <p className="mt-1 text-xs text-[#858585]">
          Deseja que esta camiseta seja produzida com estampa personalizada?
        </p>
      </div>

      <div
        role="radiogroup"
        aria-labelledby="custom-print-question"
        className="mt-3 grid grid-cols-2 gap-3"
      >
        <button
          type="button"
          role="radio"
          aria-checked={!hasCustomization}
          disabled={disabled}
          onClick={() => onChangeCustomization(false)}
          className={`flex min-h-[48px] flex-col items-start justify-center border px-3.5 py-2.5 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F5F5F5] disabled:opacity-50 ${
            !hasCustomization
              ? 'border-[#F5F5F5] bg-[#F5F5F5] text-[#080808]'
              : 'border-[#202020] bg-[#111111] text-[#F5F5F5] hover:border-[#858585]'
          }`}
        >
          <span className="flex w-full items-center justify-between text-xs font-bold tracking-wider uppercase">
            <span>Não</span>
            {!hasCustomization && <Check className="h-3.5 w-3.5" aria-hidden="true" />}
          </span>
          <span
            className={`mt-0.5 text-[11px] ${
              !hasCustomization ? 'text-[#080808]/80' : 'text-[#858585]'
            }`}
          >
            Sem estampa adicional
          </span>
        </button>

        <button
          type="button"
          role="radio"
          aria-checked={hasCustomization}
          disabled={disabled}
          onClick={() => onChangeCustomization(true)}
          className={`flex min-h-[48px] flex-col items-start justify-center border px-3.5 py-2.5 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F5F5F5] disabled:opacity-50 ${
            hasCustomization
              ? 'border-[#F5F5F5] bg-[#F5F5F5] text-[#080808]'
              : 'border-[#202020] bg-[#111111] text-[#F5F5F5] hover:border-[#858585]'
          }`}
        >
          <span className="flex w-full items-center justify-between text-xs font-bold tracking-wider uppercase">
            <span>Sim</span>
            {hasCustomization && <Check className="h-3.5 w-3.5" aria-hidden="true" />}
          </span>
          <span
            className={`mt-0.5 text-[11px] ${
              hasCustomization ? 'text-[#080808]/80' : 'text-[#858585]'
            }`}
          >
            Quero estampa personalizada
          </span>
        </button>
      </div>

      <p className="mt-3 text-[11px] leading-relaxed text-[#858585]">
        {hasCustomization
          ? 'Estampa personalizada selecionada. Os detalhes da personalização serão combinados diretamente no atendimento pelo WhatsApp da loja.'
          : 'Camiseta padrão selecionada, sem aplicação de estampa adicional.'}
      </p>
    </div>
  );
};
