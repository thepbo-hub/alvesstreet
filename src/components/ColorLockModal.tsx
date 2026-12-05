import React, { useEffect } from 'react';
import { AlertTriangle, X } from 'lucide-react';
import { useStore } from '../context/StoreContext';

export const ColorLockModal: React.FC = () => {
  const { pendingColorSwitch, cancelColorSwitch, confirmColorSwitch, isSyncingOrder } =
    useStore();

  useEffect(() => {
    if (!pendingColorSwitch) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') cancelColorSwitch();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [pendingColorSwitch, cancelColorSwitch]);

  if (!pendingColorSwitch) return null;

  const { currentColorName, currentFileName, targetColorName, targetSlug } =
    pendingColorSwitch;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="color-lock-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#080808]/88 p-4"
      onClick={cancelColorSwitch}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md border border-[#202020] bg-[#111111] p-6 text-[#F5F5F5]"
      >
        <div className="flex items-start justify-between gap-4 border-b border-[#202020] pb-4">
          <div className="flex items-center gap-2.5">
            <AlertTriangle className="h-4 w-4 shrink-0 text-[#F5F5F5]" aria-hidden="true" />
            <h2
              id="color-lock-modal-title"
              className="font-display text-2xl font-bold tracking-tight text-[#F5F5F5]"
            >
              Nova seleção de cor
            </h2>
          </div>
          <button
            type="button"
            onClick={cancelColorSwitch}
            aria-label="Fechar aviso"
            className="p-1 text-[#858585] transition-colors hover:text-[#F5F5F5]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="mt-4 space-y-3 text-xs leading-relaxed text-[#858585]">
          <p>
            Você já iniciou uma configuração para a{' '}
            <strong className="font-semibold text-[#F5F5F5]">
              Camiseta {currentColorName}
            </strong>
            . A cor escolhida fica bloqueada durante toda a personalização.
          </p>

          {targetSlug ? (
            <p>
              Ao iniciar uma nova seleção para{' '}
              <strong className="font-semibold text-[#F5F5F5]">
                Camiseta {targetColorName}
              </strong>
              , um novo processo de pedido será iniciado.
            </p>
          ) : (
            <p>
              Ao retornar ao catálogo para trocar de cor, um novo processo de
              configuração será iniciado caso selecione outra peça.
            </p>
          )}

          {currentFileName && (
            <div className="border border-[#202020] bg-[#080808] p-3 text-[#F5F5F5]">
              <span className="block text-[11px] uppercase tracking-wider text-[#858585]">
                Arquivo já enviado nesta configuração
              </span>
              <span className="mt-1 block truncate font-medium">
                {currentFileName}
              </span>
              <span className="mt-1 block text-[11px] text-[#858585]">
                Confirmar uma nova seleção removerá este arquivo do rascunho atual.
              </span>
            </div>
          )}
        </div>

        <div className="mt-6 flex flex-col gap-2 sm:flex-row-reverse">
          <button
            type="button"
            disabled={isSyncingOrder}
            onClick={confirmColorSwitch}
            className="min-h-[44px] flex-1 border border-[#F5F5F5] bg-[#F5F5F5] px-4 py-2.5 text-xs font-semibold tracking-wide text-[#080808] uppercase transition-colors hover:bg-transparent hover:text-[#F5F5F5] disabled:opacity-50"
          >
            {isSyncingOrder
              ? 'Preparando...'
              : targetSlug
                ? `Selecionar ${targetColorName}`
                : 'Ir para o catálogo'}
          </button>
          <button
            type="button"
            disabled={isSyncingOrder}
            onClick={cancelColorSwitch}
            className="min-h-[44px] flex-1 border border-[#202020] bg-transparent px-4 py-2.5 text-xs font-medium text-[#858585] transition-colors hover:border-[#858585] hover:text-[#F5F5F5]"
          >
            Manter {currentColorName}
          </button>
        </div>
      </div>
    </div>
  );
};
