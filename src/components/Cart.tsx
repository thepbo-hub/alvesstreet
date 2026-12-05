import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Check, Minus, Plus, ShoppingBag, Trash2, X } from 'lucide-react';
import { formatCurrencyBRL } from '../data/products';
import { useStore } from '../context/StoreContext';

export const Cart: React.FC = () => {
  const {
    cartItems,
    cartOpen,
    setCartOpen,
    totalItemsCount,
    subtotal,
    updateItemQuantity,
    removeCartItem,
    clearCart,
    activeDraft,
    discardDraftOrder,
  } = useStore();

  const [demoSubmitted, setDemoSubmitted] = useState(false);

  useEffect(() => {
    if (!cartOpen) {
      setDemoSubmitted(false);
      return;
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setCartOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [cartOpen, setCartOpen]);

  if (!cartOpen) return null;

  const total = subtotal;

  const handleConfirmDemoOrder = () => {
    setDemoSubmitted(true);
    clearCart();
    if (activeDraft) {
      void discardDraftOrder(activeDraft.id);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="cart-drawer-heading"
      className="fixed inset-0 z-50 flex justify-end bg-[#080808]/80"
      onClick={() => setCartOpen(false)}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="flex h-full w-full max-w-md flex-col border-l border-[#202020] bg-[#080808] text-[#F5F5F5]"
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#202020] px-6 py-5">
          <div className="flex items-center gap-2.5">
            <ShoppingBag className="h-4 w-4 text-[#F5F5F5]" aria-hidden="true" />
            <h2
              id="cart-drawer-heading"
              className="font-display text-2xl font-bold tracking-tight text-[#F5F5F5]"
            >
              Sacola ({totalItemsCount})
            </h2>
          </div>

          <button
            type="button"
            onClick={() => setCartOpen(false)}
            aria-label="Fechar sacola"
            className="inline-flex h-9 w-9 items-center justify-center border border-[#202020] bg-[#111111] text-[#858585] transition-colors hover:border-[#858585] hover:text-[#F5F5F5]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* Body */}
        <div
          data-lenis-prevent="true"
          className="flex-1 overflow-y-auto overscroll-contain px-6 py-5"
        >
          {demoSubmitted ? (
            <div className="flex h-full flex-col items-center justify-center text-center">
              <div className="flex h-11 w-11 items-center justify-center border border-[#202020] bg-[#111111]">
                <Check className="h-5 w-5 text-[#F5F5F5]" aria-hidden="true" />
              </div>
              <h3 className="font-display mt-5 text-2xl font-bold text-[#F5F5F5]">
                Pedido demonstrativo registrado
              </h3>
              <p className="mt-2 max-w-xs text-xs leading-relaxed text-[#858585]">
                Os itens e personalizações foram processados em modo demonstrativo local. Nenhum pagamento real foi cobrado.
              </p>
              <button
                type="button"
                onClick={() => setCartOpen(false)}
                className="mt-6 border border-[#F5F5F5] bg-[#F5F5F5] px-5 py-2.5 text-xs font-semibold tracking-wide text-[#080808] uppercase transition-colors hover:bg-transparent hover:text-[#F5F5F5]"
              >
                Continuar comprando
              </button>
            </div>
          ) : cartItems.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center text-center">
              <p className="text-sm text-[#858585]">Sua sacola está vazia.</p>
              <p className="mt-1 max-w-xs text-xs text-[#858585]/80">
                Escolha uma cor no catálogo para personalizar e finalizar seu pedido.
              </p>
              <Link
                to="/"
                onClick={() => {
                  setCartOpen(false);
                  window.setTimeout(() => {
                    document.getElementById('colecao')?.scrollIntoView({ behavior: 'smooth' });
                  }, 120);
                }}
                className="mt-6 border border-[#202020] bg-[#111111] px-5 py-2.5 text-xs font-medium tracking-wide text-[#F5F5F5] uppercase transition-colors hover:border-[#858585]"
              >
                Escolher no catálogo
              </Link>
            </div>
          ) : (
            <ul className="divide-y divide-[#202020]">
              {cartItems.map((item) => (
                <li key={item.lineId} className="flex gap-4 py-5">
                  <div className="relative h-24 w-20 shrink-0 border border-[#202020] bg-[#111111] p-1.5">
                    <img
                      src={item.previewImageUrl}
                      alt={`${item.name} ${item.colorName}`}
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-contain"
                    />
                    {item.customPrintDataUrl && (
                      <img
                        src={item.customPrintDataUrl}
                        alt="Estampa enviada"
                        title="Arquivo de estampa personalizada"
                        className="absolute right-1 bottom-1 h-6 w-6 border border-[#202020] bg-[#080808] object-contain p-0.5"
                      />
                    )}
                  </div>

                  <div className="flex min-w-0 flex-1 flex-col justify-between">
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <Link
                          to={`/produto/${item.slug}`}
                          onClick={() => setCartOpen(false)}
                          className="truncate text-sm font-semibold text-[#F5F5F5] hover:underline"
                        >
                          {item.name}
                        </Link>
                        <button
                          type="button"
                          onClick={() => removeCartItem(item.lineId)}
                          aria-label={`Remover ${item.name} ${item.colorName}`}
                          className="text-[#858585] transition-colors hover:text-[#F5F5F5]"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </div>

                      <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-[#858585]">
                        <span>{item.colorName}</span>
                        <span aria-hidden="true">·</span>
                        <span>Tam. {item.size}</span>
                        {(item.hasCustomization || item.customPrintDataUrl) && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="text-[#F5F5F5]">Com estampa personalizada</span>
                          </>
                        )}
                      </div>
                    </div>

                    <div className="mt-3 flex items-center justify-between">
                      <div className="inline-flex items-center border border-[#202020] bg-[#111111]">
                        <button
                          type="button"
                          onClick={() => updateItemQuantity(item.lineId, -1)}
                          aria-label="Diminuir quantidade"
                          className="p-2 text-[#858585] transition-colors hover:text-[#F5F5F5]"
                        >
                          <Minus className="h-3 w-3" aria-hidden="true" />
                        </button>
                        <span className="font-mono-tabular min-w-[28px] text-center text-xs text-[#F5F5F5]">
                          {item.quantity}
                        </span>
                        <button
                          type="button"
                          onClick={() => updateItemQuantity(item.lineId, 1)}
                          aria-label="Aumentar quantidade"
                          className="p-2 text-[#858585] transition-colors hover:text-[#F5F5F5]"
                        >
                          <Plus className="h-3 w-3" aria-hidden="true" />
                        </button>
                      </div>

                      <span className="font-mono-tabular text-sm font-medium text-[#F5F5F5]">
                        {formatCurrencyBRL(item.unitPrice * item.quantity)}
                      </span>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Footer */}
        {cartItems.length > 0 && !demoSubmitted && (
          <div className="border-t border-[#202020] bg-[#111111] px-6 py-5">
            <div className="space-y-2 text-xs">
              <div className="flex items-center justify-between text-[#858585]">
                <span>Subtotal demonstrativo</span>
                <span className="font-mono-tabular text-[#F5F5F5]">
                  {formatCurrencyBRL(subtotal)}
                </span>
              </div>
              <div className="flex items-center justify-between border-t border-[#202020] pt-2 text-sm font-semibold text-[#F5F5F5]">
                <span>Total</span>
                <span className="font-mono-tabular">
                  {formatCurrencyBRL(total)}
                </span>
              </div>
            </div>

            <div className="mt-4 flex flex-col gap-2">
              <button
                type="button"
                onClick={handleConfirmDemoOrder}
                className="min-h-[46px] w-full border border-[#F5F5F5] bg-[#F5F5F5] px-4 py-3 text-xs font-semibold tracking-wide text-[#080808] uppercase transition-colors hover:bg-transparent hover:text-[#F5F5F5]"
              >
                Registrar resumo demonstrativo
              </button>
              <button
                type="button"
                onClick={() => setCartOpen(false)}
                className="min-h-[42px] w-full border border-[#202020] bg-transparent px-4 py-2 text-xs font-medium text-[#858585] transition-colors hover:border-[#858585] hover:text-[#F5F5F5]"
              >
                Continuar comprando
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
