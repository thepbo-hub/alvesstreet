import React, { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Check,
  Lock,
  Minus,
  Plus,
  ShoppingBag,
  Trash2,
  X,
} from 'lucide-react';
import { formatCurrencyBRL, type SizeCode } from '../data/products';
import { useStore } from '../context/StoreContext';
import { ProductGallery, type GalleryViewMode } from '../components/ProductGallery';
import { SizeSelector } from '../components/SizeSelector';
import { ProductCustomizer } from '../components/ProductCustomizer';
import { OrderSummaryPanel } from '../components/OrderSummaryPanel';
import { runProductPageEntrance } from '../animations/gsapAnimations';
import { isSafeHttpOrRelativeUrl, sanitizeCustomerNameInput } from '../utils/sanitize';

function createAttemptId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `att_${crypto.randomUUID()}`;
  }
  return `att_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
}

export const ProductPage: React.FC = () => {
  const { slug } = useParams<{ slug: string }>();
  const navigate = useNavigate();

  const {
    products,
    activeDraft,
    lastFinalized,
    clearLastFinalized,
    isHydratingSession,
    isSyncingOrder,
    ensureColorLockedOnEntry,
    requestReturnToCatalogToChangeColor,
    syncDraftFields,
    discardDraftOrder,
    finalizeActiveOrder,
    addToCart,
    setCartOpen,
  } = useStore();

  const product = products.find((p) => p.slug === slug) ?? products[0];

  const pageRef = useRef<HTMLDivElement | null>(null);
  const attemptIdRef = useRef<string>(createAttemptId());

  const [viewMode, setViewMode] = useState<GalleryViewMode>('isolated');
  const [selectedSize, setSelectedSize] = useState<SizeCode | null>(null);
  const [quantity, setQuantity] = useState<number>(1);
  const [customerName, setCustomerName] = useState<string>('');
  const [hasCustomization, setHasCustomization] = useState<boolean>(false);
  const [lgpdConsent, setLgpdConsent] = useState<boolean>(false);

  const [validationError, setValidationError] = useState<string | null>(null);
  const [sizeValidationError, setSizeValidationError] = useState(false);
  const [justAddedToBag, setJustAddedToBag] = useState(false);
  const [sizeGuideOpen, setSizeGuideOpen] = useState(false);
  const [isFinalizing, setIsFinalizing] = useState(false);
  const [confirmDiscardOpen, setConfirmDiscardOpen] = useState(false);

  const showingFinalizedSummary =
    lastFinalized && lastFinalized.order.productSlug === product.slug
      ? lastFinalized
      : null;

  // Enforce strict color lock once session finishes hydrating
  useEffect(() => {
    if (isHydratingSession) return;
    if (showingFinalizedSummary) return;
    void ensureColorLockedOnEntry(product.slug);
  }, [
    isHydratingSession,
    product.slug,
    showingFinalizedSummary,
    ensureColorLockedOnEntry,
  ]);

  // Hydrate local UI state from persisted backend order draft (survives page refresh)
  useEffect(() => {
    if (!activeDraft || activeDraft.productSlug !== product.slug) return;
    if (activeDraft.selectedSize) {
      setSelectedSize(activeDraft.selectedSize);
    }
    setQuantity(activeDraft.quantity || 1);
    setCustomerName(activeDraft.customerName || '');
    setHasCustomization(Boolean(activeDraft.hasCustomization));
    setLgpdConsent(Boolean(activeDraft.lgpdConsent));
  }, [
    activeDraft?.id,
    activeDraft?.productSlug,
    activeDraft?.selectedSize,
    activeDraft?.quantity,
    activeDraft?.customerName,
    activeDraft?.hasCustomization,
    activeDraft?.lgpdConsent,
    product.slug,
  ]);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
    setValidationError(null);
    setSizeValidationError(false);
    setConfirmDiscardOpen(false);
  }, [product.id]);

  useEffect(() => {
    const el = pageRef.current;
    if (!el) return;
    const ctx = runProductPageEntrance(el);
    return () => ctx.revert();
  }, [product.id]);

  const resetAttemptId = () => {
    attemptIdRef.current = createAttemptId();
  };

  const handleSelectSize = (sz: SizeCode) => {
    setSelectedSize(sz);
    setSizeValidationError(false);
    setValidationError(null);
    resetAttemptId();
    void syncDraftFields({ selectedSize: sz });
  };

  const handleQuantityChange = (delta: number) => {
    const nextQty = Math.max(1, Math.min(20, quantity + delta));
    setQuantity(nextQty);
    resetAttemptId();
    void syncDraftFields({ quantity: nextQty });
  };

  const handleCustomerNameBlur = () => {
    resetAttemptId();
    void syncDraftFields({ customerName: sanitizeCustomerNameInput(customerName) });
  };

  const handleToggleLgpd = (checked: boolean) => {
    setLgpdConsent(checked);
    setValidationError(null);
    resetAttemptId();
    void syncDraftFields({ lgpdConsent: checked });
  };

  const handleChangeCustomization = (nextValue: boolean) => {
    setHasCustomization(nextValue);
    setValidationError(null);
    resetAttemptId();
    void syncDraftFields({ hasCustomization: nextValue, printConfirmed: nextValue });
  };

  const handleDiscardUnfinalized = async () => {
    if (!activeDraft || activeDraft.status !== 'Em personalização') return;
    setConfirmDiscardOpen(false);
    await discardDraftOrder(activeDraft.id);
  };

  const handleAddToBag = () => {
    if (!selectedSize || !product.sizeAvailability[selectedSize]) {
      setSizeValidationError(true);
      setValidationError('Selecione um tamanho disponível antes de salvar na sacola.');
      return;
    }

    if (!lgpdConsent) {
      setValidationError(
        'Marque a opção "Estou ciente e autorizo..." antes de salvar na sacola.'
      );
      return;
    }

    setSizeValidationError(false);
    setValidationError(null);

    addToCart({
      productId: product.id,
      slug: product.slug,
      name: product.name,
      colorName: product.colorName,
      size: selectedSize,
      quantity,
      unitPrice: product.price,
      baseImageUrl: product.isolatedImage,
      hasCustomization,
      previewImageUrl: product.isolatedImage,
    });

    setJustAddedToBag(true);
    window.setTimeout(() => setJustAddedToBag(false), 1800);
  };

  const handleFinalizeWhatsApp = async () => {
    if (!selectedSize || !product.sizeAvailability[selectedSize]) {
      setSizeValidationError(true);
      setValidationError('Selecione um tamanho disponível antes de finalizar.');
      return;
    }

    if (!lgpdConsent) {
      setValidationError(
        'Confirme o termo de privacidade (LGPD) para prosseguir.'
      );
      return;
    }

    setValidationError(null);
    setSizeValidationError(false);
    setIsFinalizing(true);

    try {
      const result = await finalizeActiveOrder({
        attemptId: attemptIdRef.current,
        customerName: sanitizeCustomerNameInput(customerName).trim(),
        selectedSize,
        quantity,
        hasCustomization,
        printConfirmed: hasCustomization,
        lgpdConsent: true,
      });

      // Clear local configuration fields after finalization
      setSelectedSize(null);
      setQuantity(1);
      setCustomerName('');
      setHasCustomization(false);
      setLgpdConsent(false);

      // Automatically open WhatsApp conversation with the complete pre-filled message
      if (
        !result.whatsappDispatch.sent &&
        isSafeHttpOrRelativeUrl(result.whatsappDispatch.waLinkUrl)
      ) {
        const autoLink = document.createElement('a');
        autoLink.href = result.whatsappDispatch.waLinkUrl;
        autoLink.target = '_blank';
        autoLink.rel = 'noopener noreferrer';
        autoLink.style.display = 'none';
        document.body.appendChild(autoLink);
        autoLink.click();
        document.body.removeChild(autoLink);
      }
    } catch (err) {
      setValidationError(
        err instanceof Error
          ? err.message
          : 'Não foi possível finalizar o pedido. Tente novamente.'
      );
    } finally {
      setIsFinalizing(false);
    }
  };

  const authoritativeUnitPrice = activeDraft?.unitPrice ?? product.price;
  const authoritativeShippingFee = activeDraft?.shippingFee ?? null;
  const authoritativeTotal = Number(
    (authoritativeUnitPrice * quantity + (authoritativeShippingFee ?? 0)).toFixed(2)
  );

  return (
    <div ref={pageRef} className="min-h-screen bg-[#080808] text-[#F5F5F5]">
      <div className="mx-auto max-w-[1440px] px-5 py-6 sm:px-8 lg:px-12 lg:py-10">
        {/* Top Back Navigation with Color-Lock Confirmation Trigger + Discard Draft */}
        <div
          data-pdp-reveal
          className="mb-6 flex flex-wrap items-center justify-between gap-4"
        >
          <button
            type="button"
            onClick={() => {
              if (showingFinalizedSummary) {
                clearLastFinalized();
                navigate('/');
              } else {
                requestReturnToCatalogToChangeColor();
              }
            }}
            className="inline-flex items-center gap-2 text-xs font-medium tracking-wide text-[#858585] uppercase transition-colors hover:text-[#F5F5F5]"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>
              {showingFinalizedSummary
                ? 'Voltar ao catálogo'
                : 'Trocar cor no catálogo'}
            </span>
          </button>

          {activeDraft &&
            activeDraft.status === 'Em personalização' &&
            !showingFinalizedSummary && (
              <div className="flex flex-wrap items-center gap-3">
                <span className="font-mono-tabular text-xs text-[#858585]">
                  Pedido em configuração:{' '}
                  <strong className="text-[#F5F5F5]">{activeDraft.id}</strong>
                </span>

                {!confirmDiscardOpen ? (
                  <button
                    type="button"
                    disabled={isSyncingOrder}
                    onClick={() => setConfirmDiscardOpen(true)}
                    className="inline-flex items-center gap-1.5 border border-[#202020] bg-[#111111] px-2.5 py-1.5 text-[11px] font-medium text-[#858585] transition-colors hover:border-[#858585] hover:text-[#F5F5F5] disabled:opacity-50"
                  >
                    <Trash2 className="h-3 w-3" aria-hidden="true" />
                    <span>Descartar seleção</span>
                  </button>
                ) : (
                  <div className="flex items-center gap-2 border border-[#F5F5F5]/40 bg-[#111111] px-2.5 py-1 text-[11px]">
                    <span className="text-[#F5F5F5]">Jogar pedido no lixo?</span>
                    <button
                      type="button"
                      onClick={() => void handleDiscardUnfinalized()}
                      className="font-semibold text-[#F5F5F5] underline underline-offset-2"
                    >
                      Sim, descartar
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDiscardOpen(false)}
                      className="text-[#858585] hover:text-[#F5F5F5]"
                    >
                      Cancelar
                    </button>
                  </div>
                )}
              </div>
            )}
        </div>

        {/* Two-Column Editorial Split */}
        <div className="grid grid-cols-1 items-start gap-10 lg:grid-cols-[minmax(0,1.08fr)_minmax(0,0.92fr)] lg:gap-14">
          {/* Left Sticky Gallery with Click-to-Scroll Zoom */}
          <div data-pdp-reveal className="lg:sticky lg:top-[92px]">
            <ProductGallery
              product={product}
              viewMode={viewMode}
              onViewModeChange={setViewMode}
            />
          </div>

          {/* Right Commercial & Custom File Upload Column */}
          <div data-pdp-reveal className="flex flex-col gap-6">
            {showingFinalizedSummary ? (
              <OrderSummaryPanel
                order={showingFinalizedSummary.order}
                dispatch={showingFinalizedSummary.whatsappDispatch}
                deduplicated={showingFinalizedSummary.deduplicated}
                onStartNewOrder={() => {
                  clearLastFinalized();
                  navigate('/');
                }}
              />
            ) : (
              <>
                {/* Guided Progress Strip */}
                <ol
                  aria-label="Etapas da personalização"
                  className="grid grid-cols-2 gap-2 border border-[#202020] bg-[#111111] p-3 text-[11px] sm:grid-cols-4"
                >
                  <li className="flex flex-col gap-0.5 border-r border-[#202020]/60 pr-2">
                    <span className="font-mono-tabular text-[#858585]">01</span>
                    <span className="font-semibold text-[#F5F5F5]">
                      Cor · {product.colorName}
                    </span>
                  </li>
                  <li className="flex flex-col gap-0.5 sm:border-r sm:border-[#202020]/60 sm:pr-2">
                    <span className="font-mono-tabular text-[#858585]">02</span>
                    <span
                      className={
                        selectedSize
                          ? 'font-semibold text-[#F5F5F5]'
                          : 'text-[#858585]'
                      }
                    >
                      {selectedSize ? `Tam. ${selectedSize} · ${quantity}x` : 'Tamanho'}
                    </span>
                  </li>
                  <li className="flex flex-col gap-0.5 border-r border-[#202020]/60 pr-2">
                    <span className="font-mono-tabular text-[#858585]">03</span>
                    <span className="font-semibold text-[#F5F5F5]">
                      Estampa: {hasCustomization ? 'Sim' : 'Não'}
                    </span>
                  </li>
                  <li className="flex flex-col gap-0.5">
                    <span className="font-mono-tabular text-[#858585]">04</span>
                    <span
                      className={
                        selectedSize && lgpdConsent
                          ? 'font-semibold text-[#F5F5F5]'
                          : 'text-[#858585]'
                      }
                    >
                      WhatsApp
                    </span>
                  </li>
                </ol>

                {/* Product Title & Price */}
                <div>
                  <div className="flex flex-wrap items-center gap-2 text-xs text-[#858585]">
                    <span className="font-mono-tabular">{product.indexLabel}</span>
                    <span aria-hidden="true">·</span>
                    <span>{product.colorName}</span>
                    <span aria-hidden="true">·</span>
                    <span>Malha PV Premium</span>
                  </div>

                  <h1 className="font-display mt-2 text-4xl leading-[0.98] font-bold tracking-tight text-balance text-[#F5F5F5] sm:text-5xl">
                    {product.name} — {product.colorName}
                  </h1>

                  <div className="mt-4 flex items-baseline gap-3">
                    <span className="font-mono-tabular text-2xl font-semibold text-[#F5F5F5]">
                      {formatCurrencyBRL(authoritativeUnitPrice)}
                    </span>
                  </div>

                  <p className="mt-4 text-sm leading-relaxed text-[#858585]">
                    {product.description}
                  </p>
                </div>

                {/* 01 Locked Color Block */}
                <div className="border-t border-[#202020] pt-6">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <span
                        className="h-5 w-5 rounded-full border border-white/30"
                        style={{ backgroundColor: product.colorSwatch }}
                        aria-hidden="true"
                      />
                      <div>
                        <p className="text-xs font-semibold tracking-wide text-[#F5F5F5] uppercase">
                          01 · Cor Bloqueada: {product.colorName}
                        </p>
                        <p className="mt-0.5 text-[11px] text-[#858585]">
                          A cor permanece fixa nesta etapa para garantir integridade do pedido.
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={requestReturnToCatalogToChangeColor}
                      className="inline-flex items-center gap-1.5 border border-[#202020] bg-[#111111] px-3 py-1.5 text-[11px] font-medium text-[#858585] transition-colors hover:border-[#858585] hover:text-[#F5F5F5]"
                    >
                      <Lock className="h-3 w-3" aria-hidden="true" />
                      <span>Trocar cor no catálogo</span>
                    </button>
                  </div>
                </div>

                {/* Technical Specifications */}
                <div className="border-t border-[#202020] pt-6">
                  <h2 className="text-xs font-semibold tracking-wide text-[#F5F5F5] uppercase">
                    Especificações da Peça
                  </h2>

                  <dl className="mt-4 divide-y divide-[#202020] border-y border-[#202020] text-xs">
                    <div className="flex flex-col justify-between gap-1 py-3 sm:flex-row sm:items-center">
                      <dt className="text-[#858585]">Tecido</dt>
                      <dd className="text-[#F5F5F5]">{product.specs.fabricComposition}</dd>
                    </div>
                    <div className="flex flex-col justify-between gap-1 py-3 sm:flex-row sm:items-center">
                      <dt className="text-[#858585]">Tratamento</dt>
                      <dd className="text-[#F5F5F5]">{product.specs.fabricTreatment}</dd>
                    </div>
                    <div className="flex flex-col justify-between gap-1 py-3 sm:flex-row sm:items-center">
                      <dt className="text-[#858585]">Tipo de gola</dt>
                      <dd className="text-[#F5F5F5]">{product.specs.collarType}</dd>
                    </div>
                    <div className="flex flex-col justify-between gap-1 py-3 sm:flex-row sm:items-center">
                      <dt className="text-[#858585]">Modelagem</dt>
                      <dd className="text-[#F5F5F5]">{product.specs.fit}</dd>
                    </div>
                    <div className="py-3">
                      <dt className="text-[#858585]">Cuidados de conservação</dt>
                      <dd className="mt-2 space-y-1 text-[#F5F5F5]">
                        {product.specs.washingInstructions.map((line) => (
                          <p key={line}>· {line}</p>
                        ))}
                      </dd>
                    </div>
                  </dl>
                </div>

                {/* 02 Size & Quantity Selector */}
                <SizeSelector
                  selectedSize={selectedSize}
                  availability={product.sizeAvailability}
                  onSelectSize={handleSelectSize}
                  showValidationError={sizeValidationError}
                  onOpenSizeGuide={() => setSizeGuideOpen(true)}
                />

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-[160px_1fr]">
                  <div>
                    <span className="block text-xs font-medium tracking-wide text-[#F5F5F5] uppercase">
                      Quantidade
                    </span>
                    <div className="mt-2 inline-flex h-[44px] w-full items-center justify-between border border-[#202020] bg-[#111111]">
                      <button
                        type="button"
                        onClick={() => handleQuantityChange(-1)}
                        aria-label="Diminuir quantidade"
                        className="flex h-full w-11 items-center justify-center text-[#858585] transition-colors hover:text-[#F5F5F5]"
                      >
                        <Minus className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                      <span className="font-mono-tabular text-sm font-semibold text-[#F5F5F5]">
                        {quantity}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleQuantityChange(1)}
                        aria-label="Aumentar quantidade"
                        className="flex h-full w-11 items-center justify-center text-[#858585] transition-colors hover:text-[#F5F5F5]"
                      >
                        <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </div>

                  <label className="block" htmlFor="pdp-customer-name">
                    <span className="block text-xs font-medium tracking-wide text-[#F5F5F5] uppercase">
                      Seu nome (opcional)
                    </span>
                    <input
                      id="pdp-customer-name"
                      type="text"
                      maxLength={120}
                      value={customerName}
                      onChange={(e) =>
                        setCustomerName(sanitizeCustomerNameInput(e.target.value))
                      }
                      onBlur={handleCustomerNameBlur}
                      placeholder="Nome para identificação no pedido"
                      className="mt-2 h-[44px] w-full border border-[#202020] bg-[#111111] px-3.5 text-xs text-[#F5F5F5] placeholder:text-[#858585]/80 focus:border-[#858585] focus:outline-none"
                    />
                  </label>
                </div>

                {/* 03 Custom Print Sim / Não Option */}
                <ProductCustomizer
                  hasCustomization={hasCustomization}
                  onChangeCustomization={handleChangeCustomization}
                  disabled={isSyncingOrder}
                />

                {/* 04 Order Total Summary & LGPD Consent + WhatsApp Finalization */}
                <div className="space-y-4 border-t border-[#202020] pt-6">
                  <div className="border border-[#202020] bg-[#111111] p-4">
                    <p className="text-xs font-semibold tracking-wide text-[#F5F5F5] uppercase">
                      04 · Resumo e Cálculo do Pedido
                    </p>

                    <dl className="mt-3 space-y-2 text-xs">
                      <div className="flex items-center justify-between text-[#858585]">
                        <dt>
                          Camiseta {product.colorName} ({quantity} ×{' '}
                          {formatCurrencyBRL(authoritativeUnitPrice)})
                        </dt>
                        <dd className="font-mono-tabular text-[#F5F5F5]">
                          {formatCurrencyBRL(authoritativeUnitPrice * quantity)}
                        </dd>
                      </div>
                      <div className="flex items-center justify-between text-[#858585]">
                        <dt>Estampa personalizada</dt>
                        <dd className="text-[#F5F5F5]">
                          {hasCustomization ? 'Sim' : 'Não'}
                        </dd>
                      </div>
                      <div className="flex items-center justify-between text-[#858585]">
                        <dt>Frete</dt>
                        <dd className="text-[#F5F5F5]">
                          {authoritativeShippingFee !== null
                            ? formatCurrencyBRL(authoritativeShippingFee)
                            : 'A combinar pelo WhatsApp'}
                        </dd>
                      </div>
                      <div className="flex items-center justify-between border-t border-[#202020] pt-2.5 text-sm font-semibold text-[#F5F5F5]">
                        <dt>Valor total validado</dt>
                        <dd className="font-mono-tabular">
                          {formatCurrencyBRL(authoritativeTotal)}
                        </dd>
                      </div>
                    </dl>
                  </div>

                  {/* LGPD Consent */}
                  <div
                    className={`space-y-2 border p-3.5 text-xs transition-colors ${
                      lgpdConsent
                        ? 'border-[#383838] bg-[#111111]'
                        : 'border-[#202020] bg-[#0B0B0B]'
                    }`}
                  >
                    <label className="flex cursor-pointer items-start gap-2.5">
                      <input
                        type="checkbox"
                        checked={lgpdConsent}
                        onChange={(e) => handleToggleLgpd(e.target.checked)}
                        className="mt-0.5 h-4 w-4 shrink-0 accent-[#F5F5F5]"
                      />
                      <span className="leading-relaxed text-[#858585]">
                        Estou ciente e autorizo o armazenamento dos dados deste pedido exclusivamente para atendimento e produção via WhatsApp (LGPD).{' '}
                        <strong className="text-[#F5F5F5]">(Obrigatório)</strong>
                      </span>
                    </label>
                    <div className="ml-6 flex flex-wrap items-center gap-x-4 gap-y-1">
                      <Link
                        to="/privacidade"
                        className="text-[11px] font-medium text-[#F5F5F5] underline decoration-[#383838] underline-offset-4 hover:decoration-[#F5F5F5]"
                      >
                        Política de Privacidade
                      </Link>
                      <Link
                        to="/termos"
                        className="text-[11px] font-medium text-[#858585] underline decoration-[#383838] underline-offset-4 hover:text-[#F5F5F5]"
                      >
                        Termos de Uso
                      </Link>
                    </div>
                  </div>

                  {validationError && (
                    <p
                      role="alert"
                      className="border border-[#F5F5F5]/40 bg-[#111111] px-3.5 py-2.5 text-xs text-[#F5F5F5]"
                    >
                      {validationError}
                    </p>
                  )}

                  {/* Primary WhatsApp CTA + Bag Action */}
                  <div className="flex flex-col gap-2.5">
                    <button
                      type="button"
                      disabled={isFinalizing || isSyncingOrder || !lgpdConsent}
                      onClick={handleFinalizeWhatsApp}
                      className="inline-flex min-h-[54px] w-full items-center justify-center gap-2.5 border border-[#F5F5F5] bg-[#F5F5F5] px-6 py-4 text-xs font-bold tracking-wider text-[#080808] uppercase transition-colors hover:bg-transparent hover:text-[#F5F5F5] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F5F5F5] disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-[#F5F5F5] disabled:hover:text-[#080808]"
                    >
                      <span>
                        {isFinalizing
                          ? 'Processando pedido...'
                          : 'FINALIZAR PEDIDO PELO WHATSAPP'}
                      </span>
                    </button>

                    <button
                      type="button"
                      disabled={!lgpdConsent}
                      onClick={handleAddToBag}
                      className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 border border-[#202020] bg-[#111111] px-5 py-2.5 text-xs font-medium tracking-wide text-[#F5F5F5] uppercase transition-colors hover:border-[#858585] disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:border-[#202020]"
                    >
                      {justAddedToBag ? (
                        <>
                          <Check className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Salvo na sacola local</span>
                        </>
                      ) : (
                        <>
                          <ShoppingBag className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Salvar também na sacola</span>
                        </>
                      )}
                    </button>

                    {justAddedToBag && (
                      <button
                        type="button"
                        onClick={() => setCartOpen(true)}
                        className="text-center text-xs text-[#858585] underline underline-offset-4 hover:text-[#F5F5F5]"
                      >
                        Abrir sacola
                      </button>
                    )}

                    <p className="text-[11px] leading-relaxed text-[#858585]">
                      Ao enviar, o pedido segue com a{' '}
                      <Link
                        to="/privacidade"
                        className="text-[#F5F5F5] underline underline-offset-2"
                      >
                        Política de Privacidade
                      </Link>{' '}
                      e{' '}
                      <Link
                        to="/termos"
                        className="text-[#F5F5F5] underline underline-offset-2"
                      >
                        Termos de Uso
                      </Link>
                      . Preços, prazos e status têm caráter informativo e são confirmados no atendimento oficial.
                    </p>
                  </div>
                </div>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Size Chart Modal */}
      {sizeGuideOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="pdp-size-guide-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#080808]/85 p-4"
          onClick={() => setSizeGuideOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg border border-[#202020] bg-[#111111] p-6 text-[#F5F5F5]"
          >
            <div className="flex items-start justify-between border-b border-[#202020] pb-4">
              <div>
                <h2
                  id="pdp-size-guide-title"
                  className="font-display text-2xl font-bold text-[#F5F5F5]"
                >
                  Tabela de Medidas
                </h2>
                <p className="mt-1 text-xs text-[#858585]">
                  Oversized com ombro caído · PP ao XGG.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSizeGuideOpen(false)}
                aria-label="Fechar tabela de medidas"
                className="p-1 text-[#858585] hover:text-[#F5F5F5]"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <div className="mt-4 overflow-x-auto">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-[#202020] text-[#858585]">
                    <th className="py-2.5 pr-4 font-medium">Tam.</th>
                    <th className="py-2.5 pr-4 font-medium">Tórax</th>
                    <th className="py-2.5 pr-4 font-medium">Comp.</th>
                    <th className="py-2.5 pr-4 font-medium">Ombro</th>
                    <th className="py-2.5 font-medium">Manga</th>
                  </tr>
                </thead>
                <tbody className="font-mono-tabular divide-y divide-[#202020]">
                  {product.measurements.map((row) => (
                    <tr key={row.size}>
                      <td className="py-2.5 pr-4 font-semibold text-[#F5F5F5]">
                        {row.size}
                      </td>
                      <td className="py-2.5 pr-4 text-[#858585]">{row.chestCm}</td>
                      <td className="py-2.5 pr-4 text-[#858585]">{row.lengthCm}</td>
                      <td className="py-2.5 pr-4 text-[#858585]">{row.shoulderCm}</td>
                      <td className="py-2.5 text-[#858585]">{row.sleeveCm}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
