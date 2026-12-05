import React from 'react';
import { SIZE_ORDER, type SizeCode } from '../data/products';

interface SizeSelectorProps {
  selectedSize: SizeCode | null;
  availability: Record<SizeCode, boolean>;
  onSelectSize: (size: SizeCode) => void;
  showValidationError?: boolean;
  onOpenSizeGuide: () => void;
}

export const SizeSelector: React.FC<SizeSelectorProps> = ({
  selectedSize,
  availability,
  onSelectSize,
  showValidationError = false,
  onOpenSizeGuide,
}) => {
  return (
    <div className="border-t border-[#202020] pt-5">
      <div className="flex items-center justify-between gap-4">
        <span className="text-xs font-medium tracking-wide text-[#F5F5F5] uppercase">
          Tamanho {selectedSize ? `· ${selectedSize}` : '· Selecione'}
        </span>
        <button
          type="button"
          onClick={onOpenSizeGuide}
          className="text-xs text-[#858585] underline decoration-[#202020] underline-offset-4 transition-colors hover:text-[#F5F5F5] hover:decoration-[#F5F5F5]"
        >
          Tabela de medidas
        </button>
      </div>

      <div
        role="radiogroup"
        aria-label="Selecionar tamanho da camiseta"
        className="mt-2.5 grid grid-cols-3 gap-2 sm:grid-cols-6"
      >
        {SIZE_ORDER.map((size) => {
          const isAvailable = availability[size];
          const isSelected = selectedSize === size;

          return (
            <button
              key={size}
              type="button"
              role="radio"
              aria-checked={isSelected}
              aria-disabled={!isAvailable}
              disabled={!isAvailable}
              onClick={() => isAvailable && onSelectSize(size)}
              className={`min-h-[40px] border text-xs font-semibold tracking-wide transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F5F5F5] ${
                !isAvailable
                  ? 'cursor-not-allowed border-[#191919] bg-[#0B0B0B] text-[#454545] line-through'
                  : isSelected
                    ? 'border-[#F5F5F5] bg-[#F5F5F5] text-[#080808]'
                    : 'border-[#202020] bg-[#111111] text-[#F5F5F5] hover:border-[#858585]'
              }`}
            >
              {size}
            </button>
          );
        })}
      </div>

      {showValidationError && !selectedSize && (
        <p role="alert" className="mt-2.5 text-xs text-[#F5F5F5]">
          Selecione um tamanho disponível antes de adicionar à sacola.
        </p>
      )}
    </div>
  );
};
