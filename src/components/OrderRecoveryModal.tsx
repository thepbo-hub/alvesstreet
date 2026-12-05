import React, { useEffect, useState } from 'react';
import { ClipboardList, Search, Trash2, X } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { formatCurrencyBRL } from '../data/products';
import { useStore } from '../context/StoreContext';
import { prefersReducedMotion } from '../animations/gsapAnimations';
import { sanitizeOrderLookupInput } from '../utils/sanitize';

interface OrderRecoveryModalProps {
  open: boolean;
  onClose: () => void;
}

export const OrderRecoveryModal: React.FC<OrderRecoveryModalProps> = ({
  open,
  onClose,
}) => {
  const navigate = useNavigate();
  const {
    recentOrders,
    recoverOrderById,
    discardDraftOrder,
    requestCatalogColorSelection,
  } = useStore();

  const [lookupId, setLookupId] = useState('');
  const [lookupError, setLookupError] = useState<string | null>(null);
  const [isSearching, setIsSearching] = useState(false);
  const [deletingOrderId, setDeletingOrderId] = useState<string | null>(null);
  const [scrollActiveInPanel, setScrollActiveInPanel] = useState(false);

  useEffect(() => {
    if (!open) {
      setScrollActiveInPanel(false);
      return;
    }
    setScrollActiveInPanel(false);
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const handleLookup = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = sanitizeOrderLookupInput(lookupId);
    if (!cleaned) return;
    setIsSearching(true);
    setLookupError(null);
    try {
      const recovered = await recoverOrderById(cleaned);
      onClose();
      navigate(`/produto/${recovered.productSlug}`);
    } catch (err) {
      setLookupError(
        err instanceof Error ? err.message : 'Pedido não encontrado nesta sessão.'
      );
    } finally {
      setIsSearching(false);
    }
  };

  const handleCancelAndDeleteOrder = async (orderId: string) => {
    setDeletingOrderId(orderId);
    try {
      await discardDraftOrder(orderId);
    } finally {
      setDeletingOrderId(null);
    }
  };

  // When panel has NOT been clicked yet, wheel events pass through to background scroll
  const handleUnclickedWheel = (e: React.WheelEvent) => {
    if (!scrollActiveInPanel && prefersReducedMotion()) {
      window.scrollBy({ top: e.deltaY });
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="orders-recovery-title"
      className="fixed inset-0 z-50 flex justify-end bg-[#080808]/85"
      onClick={onClose}
      onWheel={handleUnclickedWheel}
    >
      <div
        onPointerDown={() => setScrollActiveInPanel(true)}
        onClick={(e) => {
          e.stopPropagation();
          setScrollActiveInPanel(true);
        }}
        className="flex h-full w-full max-w-lg flex-col border-l border-[#202020] bg-[#080808] text-[#F5F5F5]"
      >
        <div className="flex items-center justify-between border-b border-[#202020] px-6 py-5">
          <div className="flex items-center gap-2.5">
            <ClipboardList className="h-4 w-4 text-[#F5F5F5]" aria-hidden="true" />
            <div>
              <h2
                id="orders-recovery-title"
                className="font-display text-2xl font-bold tracking-tight text-[#F5F5F5]"
              >
                Pedidos Salvos
              </h2>
              <p className="text-[11px] text-[#858585]">
                {scrollActiveInPanel
                  ? 'Rolagem ativa nesta lista'
                  : 'Clique nesta janela para ativar a rolagem da lista'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onClose();
            }}
            aria-label="Fechar histórico de pedidos"
            className="inline-flex h-9 w-9 items-center justify-center border border-[#202020] bg-[#111111] text-[#858585] transition-colors hover:border-[#858585] hover:text-[#F5F5F5]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="border-b border-[#202020] bg-[#111111] px-6 py-4">
          <form onSubmit={handleLookup} className="flex gap-2">
            <label htmlFor="order-lookup-input" className="sr-only">
              Identificador do pedido
            </label>
            <input
              id="order-lookup-input"
              type="text"
              maxLength={32}
              value={lookupId}
              onChange={(e) => setLookupId(sanitizeOrderLookupInput(e.target.value))}
              placeholder="Recuperar por ID (ex.: AS-20261204-...)"
              className="font-mono-tabular min-w-0 flex-1 border border-[#202020] bg-[#080808] px-3 py-2 text-xs text-[#F5F5F5] placeholder:text-[#858585]/80 focus:border-[#858585] focus:outline-none"
            />
            <button
              type="submit"
              disabled={isSearching}
              className="inline-flex items-center gap-1.5 border border-[#F5F5F5] bg-[#F5F5F5] px-4 py-2 text-xs font-semibold tracking-wide text-[#080808] uppercase transition-colors hover:bg-transparent hover:text-[#F5F5F5]"
            >
              <Search className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Buscar</span>
            </button>
          </form>
          {lookupError && (
            <p role="alert" className="mt-2 text-xs text-[#F5F5F5]">
              {lookupError}
            </p>
          )}
        </div>

        <div
          data-lenis-prevent={scrollActiveInPanel ? 'true' : undefined}
          className={`flex-1 px-6 py-5 ${
            scrollActiveInPanel ? 'overflow-y-auto overscroll-contain' : 'overflow-y-hidden'
          }`}
        >
          {recentOrders.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center text-center">
              <p className="text-sm text-[#858585]">
                Nenhum pedido registrado nesta sessão ainda.
              </p>
              <p className="mt-1 max-w-xs text-xs text-[#858585]/80">
                Selecione uma cor no catálogo para iniciar sua camiseta personalizada.
              </p>
            </div>
          ) : (
            <ul className="space-y-4">
              {recentOrders.map((ord) => {
                const isUnfinalized = ord.status === 'Em personalização';
                const isDeletingThis = deletingOrderId === ord.id;
                return (
                  <li
                    key={ord.id}
                    className="border border-[#202020] bg-[#111111] p-4"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2 border-b border-[#202020] pb-3">
                      <div>
                        <span className="font-mono-tabular text-xs font-semibold text-[#F5F5F5]">
                          {ord.id}
                        </span>
                        <p className="mt-0.5 text-[11px] text-[#858585]">
                          {new Date(ord.createdAt).toLocaleString('pt-BR')}
                        </p>
                      </div>
                      <span className="border border-[#202020] bg-[#080808] px-2.5 py-1 text-[10px] font-medium tracking-wider text-[#F5F5F5] uppercase">
                        {ord.status}
                      </span>
                    </div>

                    <div className="mt-3 flex items-center justify-between gap-3 text-xs">
                      <div className="min-w-0">
                        <p className="font-medium text-[#F5F5F5]">
                          {ord.productName} · {ord.colorName}
                        </p>
                        <p className="mt-0.5 text-[#858585]">
                          Tam. {ord.selectedSize || 'Não definido'} · Qtd. {ord.quantity}
                        </p>
                        <p className="mt-1 text-[11px] text-[#858585]">
                          Estampa personalizada: {ord.hasCustomization ? 'Sim' : 'Não'}
                        </p>
                      </div>
                      <span className="font-mono-tabular shrink-0 text-sm font-semibold text-[#F5F5F5]">
                        {formatCurrencyBRL(ord.totalAmount)}
                      </span>
                    </div>

                    <div className="mt-4 flex flex-wrap items-center gap-2">
                      {isUnfinalized ? (
                        <button
                          type="button"
                          onClick={() => {
                            onClose();
                            void requestCatalogColorSelection(ord.productSlug, true);
                          }}
                          className="border border-[#F5F5F5] bg-[#F5F5F5] px-3 py-1.5 text-[11px] font-semibold tracking-wide text-[#080808] uppercase transition-colors hover:bg-transparent hover:text-[#F5F5F5]"
                        >
                          Retomar configuração
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={async () => {
                            await recoverOrderById(ord.id);
                            onClose();
                            navigate(`/produto/${ord.productSlug}`);
                          }}
                          className="border border-[#202020] bg-[#080808] px-3 py-1.5 text-[11px] font-medium text-[#F5F5F5] transition-colors hover:border-[#858585]"
                        >
                          Abrir resumo
                        </button>
                      )}

                      <button
                        type="button"
                        disabled={isDeletingThis}
                        onClick={() => void handleCancelAndDeleteOrder(ord.id)}
                        title="Cancelar e excluir este pedido permanentemente"
                        className="ml-auto inline-flex items-center gap-1 text-[11px] text-[#858585] transition-colors hover:text-[#F5F5F5] disabled:opacity-50"
                      >
                        <Trash2 className="h-3 w-3" aria-hidden="true" />
                        <span>
                          {isDeletingThis
                            ? 'Excluindo...'
                            : isUnfinalized
                            ? 'Descartar pedido'
                            : 'Cancelar e excluir'}
                        </span>
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
};
