import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import gsap from 'gsap';
import {
  Check,
  Copy,
  Download,
  ExternalLink,
  Minus,
  Plus,
  Share2,
  ShoppingBag,
  Trash2,
  X,
} from 'lucide-react';
import { formatCurrencyBRL } from '../data/products';
import { useStore, type CartItem } from '../context/StoreContext';
import { Modal } from './Modal';
import { useToast } from './ToastProvider';
import { prefersReducedMotion } from '../animations/gsapAnimations';
import {
  canShareFilesWithNavigator,
  copyOrderMessageToClipboard,
  loadImageAsFile,
  resolveWhatsAppLink,
  shareOrderViaNative,
  triggerFileDownload,
} from '../utils/whatsappShare';

function buildCartWhatsAppMessage(items: CartItem[], total: number): string {
  const lines: string[] = [
    'NOVO PEDIDO — SACOLA ALVE’S STREET',
    '',
    'Olá! Gostaria de finalizar os itens da minha sacola:',
    '',
  ];

  items.forEach((item, index) => {
    lines.push(
      `${index + 1}. ${item.name} — Cor: ${item.colorName}`,
      `   Tamanho: ${item.size} · Quantidade: ${item.quantity}`,
      `   Estampa personalizada: ${
        item.hasCustomization || item.customPrintDataUrl ? 'Sim' : 'Não'
      }`,
      `   Subtotal: ${formatCurrencyBRL(item.unitPrice * item.quantity)}`,
      ''
    );
  });

  lines.push(
    `VALOR TOTAL DOS ITENS: ${formatCurrencyBRL(total)}`,
    'FRETE: A combinar pelo WhatsApp'
  );

  return lines.join('\n');
}

interface PreparedBagImage {
  url: string;
  filename: string;
  label: string;
  file: File | null;
}

interface FinalizedBagDispatch {
  messageText: string;
  waLinkUrl: string;
  images: PreparedBagImage[];
  nativeShareAttempted: boolean;
  nativeShareSupported: boolean;
}

export const CartDrawer: React.FC = () => {
  const {
    capabilities,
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
  const toast = useToast();

  const panelRef = useRef<HTMLDivElement | null>(null);
  const openerRef = useRef<HTMLElement | null>(null);

  const [itemPendingRemoval, setItemPendingRemoval] = useState<CartItem | null>(
    null
  );
  const [confirmClearOpen, setConfirmClearOpen] = useState(false);
  const [preloadedImages, setPreloadedImages] = useState<PreparedBagImage[]>([]);
  const [finalizedBag, setFinalizedBag] =
    useState<FinalizedBagDispatch | null>(null);
  const [copiedMessage, setCopiedMessage] = useState(false);
  const [downloadedAll, setDownloadedAll] = useState(false);

  const safeWaUrl = resolveWhatsAppLink(capabilities?.fallbackLink);

  useEffect(() => {
    if (!cartOpen) {
      setItemPendingRemoval(null);
      setConfirmClearOpen(false);
      setFinalizedBag(null);
      setCopiedMessage(false);
      setDownloadedAll(false);
      if (openerRef.current && typeof openerRef.current.focus === 'function') {
        openerRef.current.focus();
      }
      return;
    }

    openerRef.current =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;

    const panel = panelRef.current;
    if (panel && !prefersReducedMotion()) {
      gsap.fromTo(
        panel,
        { x: 36, opacity: 0.92 },
        { x: 0, opacity: 1, duration: 0.28, ease: 'power3.out' }
      );
    }

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !itemPendingRemoval && !confirmClearOpen) {
        setCartOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [cartOpen, itemPendingRemoval, confirmClearOpen, setCartOpen]);

  useEffect(() => {
    if (!cartOpen || cartItems.length === 0) {
      setPreloadedImages([]);
      return;
    }

    let active = true;
    const uniqueEntries = new Map<
      string,
      { url: string; filename: string; label: string }
    >();

    cartItems.forEach((item) => {
      const targetUrl = item.customPrintDataUrl || item.previewImageUrl;
      if (!targetUrl || uniqueEntries.has(targetUrl)) return;
      uniqueEntries.set(targetUrl, {
        url: targetUrl,
        filename: `${item.slug}.png`,
        label: `${item.name} (${item.colorName})`,
      });
    });

    const entries = Array.from(uniqueEntries.values());
    void Promise.all(
      entries.map(async (entry) => ({
        ...entry,
        file: await loadImageAsFile(entry.url, entry.filename),
      }))
    ).then((loaded) => {
      if (active) {
        setPreloadedImages(loaded);
      }
    });

    return () => {
      active = false;
    };
  }, [cartOpen, cartItems]);

  const preloadedFiles = useMemo(
    () =>
      preloadedImages
        .map((entry) => entry.file)
        .filter((f): f is File => f !== null),
    [preloadedImages]
  );

  if (!cartOpen) return null;

  const total = subtotal;

  const handleConfirmRemoveItem = () => {
    if (!itemPendingRemoval) return;
    const removed = itemPendingRemoval;
    removeCartItem(removed.lineId);
    setItemPendingRemoval(null);
    toast.info(
      `${removed.name} (${removed.colorName} · ${removed.size}) removida da sacola.`,
      'Sacola'
    );
  };

  const handleConfirmClearCart = () => {
    clearCart();
    setConfirmClearOpen(false);
    toast.info('Todos os itens da sacola foram removidos.', 'Sacola');
  };

  const handleDecreaseQuantity = (item: CartItem) => {
    if (item.quantity <= 1) {
      setItemPendingRemoval(item);
      return;
    }
    updateItemQuantity(item.lineId, -1);
  };

  const handleFinalizeCartWhatsApp = async () => {
    if (cartItems.length === 0) return;

    const messageText = buildCartWhatsAppMessage(cartItems, total);
    const imagesSnapshot =
      preloadedImages.length > 0
        ? preloadedImages
        : cartItems.map((item) => ({
            url: item.customPrintDataUrl || item.previewImageUrl,
            filename: `${item.slug}.png`,
            label: `${item.name} (${item.colorName})`,
            file: null,
          }));
    const filesSnapshot = preloadedFiles;
    const canShare = canShareFilesWithNavigator(filesSnapshot, messageText);

    let shareResult: 'shared' | 'aborted' | 'unsupported' = 'unsupported';
    if (canShare) {
      shareResult = await shareOrderViaNative({
        title: "Pedido da Sacola — ALVE'S STREET",
        text: messageText,
        files: filesSnapshot,
      });
    }

    // Always clear the cart & active draft once finalized
    clearCart();
    if (activeDraft && activeDraft.status === 'Em personalização') {
      await discardDraftOrder(activeDraft.id);
    }

    setFinalizedBag({
      messageText,
      waLinkUrl: safeWaUrl,
      images: imagesSnapshot,
      nativeShareAttempted: canShare,
      nativeShareSupported: shareResult !== 'unsupported',
    });

    toast.info(
      shareResult === 'shared'
        ? 'Pedido compartilhado e sacola limpa com sucesso.'
        : 'Sacola finalizada e limpa. Conclua o envio pelo WhatsApp abaixo.',
      'Sacola'
    );
  };

  const handleShareFinalizedBagAgain = async () => {
    if (!finalizedBag) return;
    const files = finalizedBag.images
      .map((img) => img.file)
      .filter((f): f is File => f !== null);

    const res = await shareOrderViaNative({
      title: "Pedido da Sacola — ALVE'S STREET",
      text: finalizedBag.messageText,
      files,
    });

    if (res === 'unsupported') {
      setFinalizedBag((prev) =>
        prev ? { ...prev, nativeShareSupported: false } : prev
      );
    }
  };

  const handleDownloadBagImages = () => {
    if (!finalizedBag) return;
    finalizedBag.images.forEach((img) => {
      triggerFileDownload(img.file, img.url, img.filename);
    });
    setDownloadedAll(true);
    window.setTimeout(() => setDownloadedAll(false), 2400);
  };

  const handleCopyBagMessage = async () => {
    if (!finalizedBag) return;
    const ok = await copyOrderMessageToClipboard(finalizedBag.messageText);
    if (ok) {
      setCopiedMessage(true);
      window.setTimeout(() => setCopiedMessage(false), 2400);
    }
  };

  return (
    <>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="cart-drawer-heading"
        className="fixed inset-0 z-50 flex justify-end bg-[#080808]/80 backdrop-blur-[2px]"
        onClick={() => setCartOpen(false)}
      >
        <div
          ref={panelRef}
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
                {finalizedBag ? 'Pedido Preparado' : `Sacola (${totalItemsCount})`}
              </h2>
            </div>

            <div className="flex items-center gap-2">
              {!finalizedBag && cartItems.length > 0 && (
                <button
                  type="button"
                  onClick={() => setConfirmClearOpen(true)}
                  className="inline-flex h-9 items-center gap-1.5 border border-[#202020] bg-[#111111] px-2.5 text-[11px] font-medium text-[#858585] transition-colors hover:border-[#858585] hover:text-[#F5F5F5]"
                >
                  <Trash2 className="h-3 w-3" aria-hidden="true" />
                  <span>Limpar</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => setCartOpen(false)}
                aria-label="Fechar sacola"
                className="inline-flex h-9 w-9 items-center justify-center border border-[#202020] bg-[#111111] text-[#858585] transition-colors hover:border-[#858585] hover:text-[#F5F5F5]"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </div>

          {/* Body */}
          <div
            data-lenis-prevent="true"
            className="flex-1 overflow-y-auto overscroll-contain px-6 py-5"
          >
            {finalizedBag ? (
              <div className="space-y-5">
                <div className="border border-[#202020] bg-[#111111] p-4 text-xs">
                  <p className="font-semibold text-[#F5F5F5]">
                    {finalizedBag.nativeShareSupported
                      ? 'Compartilhe o pedido e as imagens pelo WhatsApp'
                      : 'Baixe a imagem e anexe manualmente no WhatsApp'}
                  </p>
                  <p className="mt-1.5 leading-relaxed text-[#858585]">
                    {finalizedBag.nativeShareSupported
                      ? 'Os itens da sacola já foram limpos. Use o compartilhamento nativo para enviar a mensagem e a foto juntos, ou baixe a imagem manualmente.'
                      : 'Seu navegador não suporta envio direto de arquivos pelo compartilhamento nativo. Baixe a imagem abaixo, copie a mensagem e anexe a foto ao abrir o WhatsApp.'}
                  </p>
                </div>

                {finalizedBag.nativeShareSupported && (
                  <button
                    type="button"
                    onClick={() => void handleShareFinalizedBagAgain()}
                    className="inline-flex min-h-[46px] w-full items-center justify-center gap-2 border border-[#F5F5F5] bg-[#F5F5F5] px-4 py-3 text-xs font-semibold tracking-wide text-[#080808] uppercase transition-colors hover:bg-transparent hover:text-[#F5F5F5]"
                  >
                    <Share2 className="h-4 w-4" aria-hidden="true" />
                    <span>Compartilhar mensagem e imagem</span>
                  </button>
                )}

                <div className="space-y-2">
                  <button
                    type="button"
                    onClick={handleDownloadBagImages}
                    className="inline-flex min-h-[42px] w-full items-center justify-center gap-2 border border-[#202020] bg-[#111111] px-4 py-2 text-xs font-medium text-[#F5F5F5] transition-colors hover:border-[#858585]"
                  >
                    {downloadedAll ? (
                      <Check className="h-3.5 w-3.5" aria-hidden="true" />
                    ) : (
                      <Download className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                    <span>
                      {downloadedAll
                        ? 'Imagem baixada!'
                        : finalizedBag.images.length > 1
                          ? '1. Baixar imagens das peças'
                          : '1. Baixar imagem original'}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => void handleCopyBagMessage()}
                    className="inline-flex min-h-[42px] w-full items-center justify-center gap-2 border border-[#202020] bg-[#111111] px-4 py-2 text-xs font-medium text-[#F5F5F5] transition-colors hover:border-[#858585]"
                  >
                    {copiedMessage ? (
                      <Check className="h-3.5 w-3.5" aria-hidden="true" />
                    ) : (
                      <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                    <span>
                      {copiedMessage
                        ? 'Mensagem copiada!'
                        : '2. Copiar mensagem do pedido'}
                    </span>
                  </button>

                  <a
                    href={finalizedBag.waLinkUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={`inline-flex min-h-[46px] w-full items-center justify-center gap-2 border px-4 py-3 text-xs font-semibold tracking-wide uppercase transition-colors ${
                      finalizedBag.nativeShareSupported
                        ? 'border-[#202020] bg-[#111111] text-[#F5F5F5] hover:border-[#858585]'
                        : 'border-[#F5F5F5] bg-[#F5F5F5] text-[#080808] hover:bg-transparent hover:text-[#F5F5F5]'
                    }`}
                  >
                    <span>3. Abrir WhatsApp e anexar imagem</span>
                    <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                  </a>
                </div>

                <details className="border border-[#202020] bg-[#111111] text-xs">
                  <summary className="cursor-pointer px-3.5 py-2.5 font-medium text-[#858585] hover:text-[#F5F5F5]">
                    Ver mensagem preparada da sacola
                  </summary>
                  <pre className="font-mono-tabular max-h-48 overflow-y-auto border-t border-[#202020] p-3.5 text-[11px] leading-relaxed whitespace-pre-wrap text-[#F5F5F5]/90">
                    {finalizedBag.messageText}
                  </pre>
                </details>

                <button
                  type="button"
                  onClick={() => setCartOpen(false)}
                  className="min-h-[42px] w-full border border-[#202020] bg-transparent px-4 py-2 text-xs font-medium text-[#858585] transition-colors hover:border-[#858585] hover:text-[#F5F5F5]"
                >
                  Fechar sacola
                </button>
              </div>
            ) : cartItems.length === 0 ? (
              <div className="flex h-full flex-col items-center justify-center text-center">
                <p className="text-sm text-[#858585]">Sua sacola está vazia.</p>
                <p className="mt-1 max-w-xs text-xs text-[#858585]/80">
                  Escolha uma cor no catálogo para configurar e finalizar seu pedido.
                </p>
                <Link
                  to="/"
                  onClick={() => {
                    setCartOpen(false);
                    window.setTimeout(() => {
                      document
                        .getElementById('colecao')
                        ?.scrollIntoView({ behavior: 'smooth' });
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
                            onClick={() => setItemPendingRemoval(item)}
                            aria-label={`Remover ${item.name} ${item.colorName}`}
                            className="p-1 text-[#858585] transition-colors hover:text-[#F5F5F5]"
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        </div>

                        <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-[#858585]">
                          <span>{item.colorName}</span>
                          <span aria-hidden="true">·</span>
                          <span>Tam. {item.size}</span>
                          <span aria-hidden="true">·</span>
                          <span className="text-[#F5F5F5]">
                            Estampa:{' '}
                            {item.hasCustomization || item.customPrintDataUrl
                              ? 'Sim'
                              : 'Não'}
                          </span>
                        </div>
                      </div>

                      <div className="mt-3 flex items-center justify-between">
                        <div className="inline-flex items-center border border-[#202020] bg-[#111111]">
                          <button
                            type="button"
                            onClick={() => handleDecreaseQuantity(item)}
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
          {!finalizedBag && cartItems.length > 0 && (
            <div className="border-t border-[#202020] bg-[#111111] px-6 py-5">
              <div className="space-y-2 text-xs">
                <div className="flex items-center justify-between text-[#858585]">
                  <span>Subtotal</span>
                  <span className="font-mono-tabular text-[#F5F5F5]">
                    {formatCurrencyBRL(subtotal)}
                  </span>
                </div>
                <div className="flex items-center justify-between text-[#858585]">
                  <span>Frete</span>
                  <span className="text-[#F5F5F5]">A combinar pelo WhatsApp</span>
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
                  onClick={() => void handleFinalizeCartWhatsApp()}
                  className="inline-flex min-h-[46px] w-full items-center justify-center gap-2 border border-[#F5F5F5] bg-[#F5F5F5] px-4 py-3 text-xs font-semibold tracking-wide text-[#080808] uppercase transition-colors hover:bg-transparent hover:text-[#F5F5F5]"
                >
                  <span>Finalizar sacola pelo WhatsApp</span>
                  <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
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

      {/* Confirm Single Item Removal */}
      <Modal
        open={Boolean(itemPendingRemoval)}
        onClose={() => setItemPendingRemoval(null)}
        title="Remover produto?"
        description={
          itemPendingRemoval
            ? `Tem certeza de que deseja remover a ${itemPendingRemoval.name} (${itemPendingRemoval.colorName}, tamanho ${itemPendingRemoval.size}) da sua sacola?`
            : undefined
        }
        confirmLabel="Confirmar exclusão"
        cancelLabel="Cancelar"
        variant="danger"
        onConfirm={handleConfirmRemoveItem}
      />

      {/* Confirm Full Cart Clear */}
      <Modal
        open={confirmClearOpen}
        onClose={() => setConfirmClearOpen(false)}
        title="Limpar sacola?"
        description="Tem certeza de que deseja remover todas as camisetas adicionadas à sua sacola?"
        confirmLabel="Confirmar limpeza"
        cancelLabel="Cancelar"
        variant="danger"
        onConfirm={handleConfirmClearCart}
      />
    </>
  );
};
