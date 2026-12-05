import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react';
import { useNavigate } from 'react-router-dom';
import {
  INITIAL_PRODUCTS,
  type GarmentProduct,
  type SizeCode,
} from '../data/products';
import {
  ColorLockedConflictError,
  deleteOrderFile,
  discardDraftOrder as apiDiscardDraftOrder,
  fetchCapabilities,
  fetchOrderById,
  fetchSessionOrders,
  finalizeOrder,
  savePreviewImage,
  uploadOriginalFile,
  upsertDraftOrder,
  type ServerCapabilities,
  type ServerOrder,
  type WhatsAppDispatchResult,
} from '../services/orderApi';

export interface PrintTransform {
  xPct: number;
  yPct: number;
  scale: number;
  blendIntensity: number;
}

export interface CustomPrintState {
  /** Signed private URL from backend (or transient object URL during initial upload) */
  imageDataUrl: string;
  fileName: string;
  fileId?: string;
  byteSize?: number;
  retentionExpiresAt?: string;
  storageProvider?: string;
  confirmed?: boolean;
  transform: PrintTransform;
}

export interface CartItem {
  lineId: string;
  productId: string;
  slug: string;
  name: string;
  colorName: string;
  size: SizeCode;
  quantity: number;
  unitPrice: number;
  baseImageUrl: string;
  hasCustomization?: boolean;
  customPrintDataUrl?: string;
  previewImageUrl: string;
}

export interface PendingColorSwitch {
  currentSlug: string;
  currentColorName: string;
  currentFileName: string | null;
  targetSlug: string | null;
  targetColorName: string | null;
}

export const DEFAULT_PRINT_TRANSFORM: PrintTransform = {
  xPct: 0,
  yPct: -4,
  scale: 0.68,
  blendIntensity: 0.9,
};

const CART_STORAGE_KEY = 'alves_street_cart_v1';
const LOCKED_SESSION_META_KEY = 'alves_street_locked_meta_v1';

interface StoreContextValue {
  products: GarmentProduct[];
  capabilities: ServerCapabilities | null;

  activeDraft: ServerOrder | null;
  recentOrders: ServerOrder[];
  lastFinalized: {
    order: ServerOrder;
    whatsappDispatch: WhatsAppDispatchResult;
    deduplicated: boolean;
  } | null;
  clearLastFinalized: () => void;
  isHydratingSession: boolean;
  isSyncingOrder: boolean;

  customPrint: CustomPrintState | null;
  setCustomPrint: React.Dispatch<React.SetStateAction<CustomPrintState | null>>;

  /** Locked color & confirmation flow */
  pendingColorSwitch: PendingColorSwitch | null;
  ensureColorLockedOnEntry: (productSlug: string) => Promise<void>;
  requestCatalogColorSelection: (
    productSlug: string,
    openCustomizer?: boolean
  ) => Promise<void>;
  requestReturnToCatalogToChangeColor: () => void;
  cancelColorSwitch: () => void;
  confirmColorSwitch: () => Promise<void>;

  /** Server-backed order & file operations */
  syncDraftFields: (patch: {
    selectedSize?: SizeCode | null;
    quantity?: number;
    customerName?: string | null;
    hasCustomization?: boolean;
    printTransform?: PrintTransform | null;
    printConfirmed?: boolean;
    lgpdConsent?: boolean;
  }) => Promise<ServerOrder | null>;
  uploadPrintFileToOrder: (file: File) => Promise<ServerOrder>;
  deletePrintFileFromOrder: (orderId?: string) => Promise<void>;
  syncPreviewToServer: (previewDataUrl: string) => Promise<void>;
  finalizeActiveOrder: (params: {
    attemptId: string;
    customerName?: string;
    selectedSize: SizeCode;
    quantity: number;
    hasCustomization?: boolean;
    printConfirmed: boolean;
    lgpdConsent: boolean;
    previewDataUrl?: string;
    printTransform?: PrintTransform;
  }) => Promise<{
    order: ServerOrder;
    whatsappDispatch: WhatsAppDispatchResult;
    deduplicated: boolean;
  }>;
  recoverOrderById: (orderId: string) => Promise<ServerOrder>;
  discardDraftOrder: (orderId?: string) => Promise<void>;
  refreshSessionOrders: () => Promise<void>;

  /** Bag / Drawer state preserved */
  cartItems: CartItem[];
  cartOpen: boolean;
  setCartOpen: (open: boolean) => void;
  totalItemsCount: number;
  subtotal: number;
  addToCart: (item: Omit<CartItem, 'lineId'>) => void;
  updateItemQuantity: (lineId: string, delta: number) => void;
  removeCartItem: (lineId: string) => void;
  clearCart: () => void;
}

const StoreContext = createContext<StoreContextValue | null>(null);

function loadStoredCart(): CartItem[] {
  try {
    const raw = localStorage.getItem(CART_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function hydrateCustomPrintFromOrder(order: ServerOrder | null): CustomPrintState | null {
  if (!order || !order.hasCustomization || !order.file || !order.originalViewUrl) {
    return null;
  }
  return {
    imageDataUrl: order.originalViewUrl,
    fileName: order.file.originalFilename,
    fileId: order.file.id,
    byteSize: order.file.byteSize,
    retentionExpiresAt: order.file.retentionExpiresAt,
    storageProvider: order.file.storageProvider,
    confirmed: order.printConfirmed,
    transform: order.printTransform ?? { ...DEFAULT_PRINT_TRANSFORM },
  };
}

export const StoreProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const navigate = useNavigate();

  const [products] = useState<GarmentProduct[]>(INITIAL_PRODUCTS);
  const [capabilities, setCapabilities] = useState<ServerCapabilities | null>(null);

  const [activeDraft, setActiveDraft] = useState<ServerOrder | null>(null);
  const [recentOrders, setRecentOrders] = useState<ServerOrder[]>([]);
  const [lastFinalized, setLastFinalized] = useState<{
    order: ServerOrder;
    whatsappDispatch: WhatsAppDispatchResult;
    deduplicated: boolean;
  } | null>(null);

  const [isHydratingSession, setIsHydratingSession] = useState(true);
  const [isSyncingOrder, setIsSyncingOrder] = useState(false);

  const [customPrint, setCustomPrint] = useState<CustomPrintState | null>(null);
  const [pendingColorSwitch, setPendingColorSwitch] =
    useState<PendingColorSwitch | null>(null);

  const [cartItems, setCartItems] = useState<CartItem[]>(loadStoredCart);
  const [cartOpen, setCartOpen] = useState(false);

  const activeDraftRef = useRef<ServerOrder | null>(null);
  activeDraftRef.current = activeDraft;

  const refreshSessionOrders = useCallback(async () => {
    try {
      const [caps, sessionData] = await Promise.all([
        fetchCapabilities(),
        fetchSessionOrders(),
      ]);
      setCapabilities(caps);
      setActiveDraft(sessionData.activeDraft);
      setRecentOrders(sessionData.orders);
      setCustomPrint(hydrateCustomPrintFromOrder(sessionData.activeDraft));

      try {
        if (sessionData.activeDraft) {
          localStorage.setItem(
            LOCKED_SESSION_META_KEY,
            JSON.stringify({
              orderId: sessionData.activeDraft.id,
              slug: sessionData.activeDraft.productSlug,
            })
          );
        } else {
          localStorage.removeItem(LOCKED_SESSION_META_KEY);
        }
      } catch {
        // Ignore storage errors
      }
    } catch {
      // Non-fatal on offline / initial boot
    } finally {
      setIsHydratingSession(false);
    }
  }, []);

  useEffect(() => {
    refreshSessionOrders();
  }, [refreshSessionOrders]);

  useEffect(() => {
    try {
      localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cartItems));
    } catch {
      // Ignore quota exceeded
    }
  }, [cartItems]);

  const ensureColorLockedOnEntry = useCallback(
    async (productSlug: string) => {
      const current = activeDraftRef.current;
      if (current && current.status === 'Em personalização') {
        // Already locked to this slug -> nothing to override
        if (current.productSlug === productSlug) return;

        // If user navigated via URL to another color while a locked color is active,
        // keep the locked color enforced and redirect cleanly to the locked product!
        navigate(`/produto/${current.productSlug}`, { replace: true });
        return;
      }

      try {
        const order = await upsertDraftOrder({ productId: productSlug });
        setActiveDraft(order);
        setCustomPrint(hydrateCustomPrintFromOrder(order));
        try {
          localStorage.setItem(
            LOCKED_SESSION_META_KEY,
            JSON.stringify({ orderId: order.id, slug: order.productSlug })
          );
        } catch {
          // Ignore storage error
        }
      } catch (err) {
        if (err instanceof ColorLockedConflictError) {
          setActiveDraft(err.activeDraft);
          setCustomPrint(hydrateCustomPrintFromOrder(err.activeDraft));
          navigate(`/produto/${err.activeDraft.productSlug}`, { replace: true });
        }
      }
    },
    [navigate]
  );

  const requestCatalogColorSelection = useCallback(
    async (productSlug: string, openCustomizer = false) => {
      const suffix = openCustomizer ? '?personalizar=1' : '';
      const current = activeDraftRef.current;

      if (current && current.status === 'Em personalização') {
        if (current.productSlug === productSlug) {
          setLastFinalized(null);
          navigate(`/produto/${productSlug}${suffix}`);
          return;
        }

        // Only allow color switch via explicit confirmation warning when another color is active
        const targetProd = products.find((p) => p.slug === productSlug);
        setPendingColorSwitch({
          currentSlug: current.productSlug,
          currentColorName: current.colorName,
          currentFileName: current.file?.originalFilename ?? null,
          targetSlug: productSlug,
          targetColorName: targetProd?.colorName ?? productSlug,
        });
        return;
      }

      setIsSyncingOrder(true);
      try {
        const order = await upsertDraftOrder({ productId: productSlug });
        setActiveDraft(order);
        setLastFinalized(null);
        setCustomPrint(hydrateCustomPrintFromOrder(order));
        navigate(`/produto/${productSlug}${suffix}`);
      } catch (err) {
        if (err instanceof ColorLockedConflictError) {
          const targetProd = products.find((p) => p.slug === productSlug);
          setPendingColorSwitch({
            currentSlug: err.activeDraft.productSlug,
            currentColorName: err.activeDraft.colorName,
            currentFileName: err.activeDraft.file?.originalFilename ?? null,
            targetSlug: productSlug,
            targetColorName: targetProd?.colorName ?? productSlug,
          });
        }
      } finally {
        setIsSyncingOrder(false);
      }
    },
    [navigate, products]
  );

  const requestReturnToCatalogToChangeColor = useCallback(() => {
    const current = activeDraftRef.current;
    if (!current || current.status !== 'Em personalização') {
      navigate('/');
      window.setTimeout(() => {
        document.getElementById('colecao')?.scrollIntoView({ behavior: 'smooth' });
      }, 120);
      return;
    }

    setPendingColorSwitch({
      currentSlug: current.productSlug,
      currentColorName: current.colorName,
      currentFileName: current.file?.originalFilename ?? null,
      targetSlug: null,
      targetColorName: null,
    });
  }, [navigate]);

  const cancelColorSwitch = useCallback(() => {
    setPendingColorSwitch(null);
  }, []);

  const confirmColorSwitch = useCallback(async () => {
    const pending = pendingColorSwitch;
    if (!pending) return;

    if (!pending.targetSlug) {
      // Customer chose to return to the catalog while keeping their awareness
      setPendingColorSwitch(null);
      navigate('/');
      window.setTimeout(() => {
        document.getElementById('colecao')?.scrollIntoView({ behavior: 'smooth' });
      }, 120);
      return;
    }

    setIsSyncingOrder(true);
    try {
      const nextOrder = await upsertDraftOrder({
        productId: pending.targetSlug,
        forceNewSelection: true,
      });
      setActiveDraft(nextOrder);
      setLastFinalized(null);
      setCustomPrint(null);
      setPendingColorSwitch(null);
      await refreshSessionOrders();
      navigate(`/produto/${pending.targetSlug}`);
    } finally {
      setIsSyncingOrder(false);
    }
  }, [pendingColorSwitch, navigate, refreshSessionOrders]);

  const syncDraftFields = useCallback(
    async (patch: {
      selectedSize?: SizeCode | null;
      quantity?: number;
      customerName?: string | null;
      hasCustomization?: boolean;
      printTransform?: PrintTransform | null;
      printConfirmed?: boolean;
      lgpdConsent?: boolean;
    }): Promise<ServerOrder | null> => {
      const current = activeDraftRef.current;
      if (!current || current.status !== 'Em personalização') return null;

      try {
        const updated = await upsertDraftOrder({
          productId: current.productId,
          ...patch,
        });
        setActiveDraft(updated);
        return updated;
      } catch {
        return null;
      }
    },
    []
  );

  const uploadPrintFileToOrder = useCallback(
    async (file: File): Promise<ServerOrder> => {
      const current = activeDraftRef.current;
      if (!current) {
        throw new Error('Selecione uma cor no catálogo antes de enviar uma imagem.');
      }

      setIsSyncingOrder(true);
      try {
        const updatedOrder = await uploadOriginalFile(current.id, file);
        setActiveDraft(updatedOrder);
        setCustomPrint(hydrateCustomPrintFromOrder(updatedOrder));
        await refreshSessionOrders();
        return updatedOrder;
      } finally {
        setIsSyncingOrder(false);
      }
    },
    [refreshSessionOrders]
  );

  const deletePrintFileFromOrder = useCallback(
    async (orderId?: string) => {
      const targetId = orderId || activeDraftRef.current?.id;
      if (!targetId) return;

      setIsSyncingOrder(true);
      try {
        const updatedOrder = await deleteOrderFile(targetId);
        if (activeDraftRef.current?.id === targetId) {
          setActiveDraft(updatedOrder);
          setCustomPrint(null);
        }
        setLastFinalized((prev) =>
          prev && prev.order.id === targetId
            ? { ...prev, order: updatedOrder }
            : prev
        );
        await refreshSessionOrders();
      } finally {
        setIsSyncingOrder(false);
      }
    },
    [refreshSessionOrders]
  );

  const syncPreviewToServer = useCallback(async (previewDataUrl: string) => {
    const current = activeDraftRef.current;
    if (!current || current.status !== 'Em personalização') return;
    try {
      const updated = await savePreviewImage(current.id, previewDataUrl);
      setActiveDraft(updated);
    } catch {
      // Non-blocking preview sync
    }
  }, []);

  const finalizeActiveOrder = useCallback(
    async (params: {
      attemptId: string;
      customerName?: string;
      selectedSize: SizeCode;
      quantity: number;
      hasCustomization?: boolean;
      printConfirmed: boolean;
      lgpdConsent: boolean;
      previewDataUrl?: string;
      printTransform?: PrintTransform;
    }) => {
      const current = activeDraftRef.current;
      if (!current) {
        throw new Error('Nenhum pedido ativo encontrado para finalização.');
      }

      setIsSyncingOrder(true);
      try {
        const result = await finalizeOrder(current.id, params);
        setLastFinalized(result);
        setActiveDraft(null);
        setCustomPrint(null);
        setCartItems([]);
        try {
          localStorage.removeItem(CART_STORAGE_KEY);
          localStorage.removeItem(LOCKED_SESSION_META_KEY);
        } catch {
          // Ignore storage errors
        }
        await refreshSessionOrders();
        return result;
      } finally {
        setIsSyncingOrder(false);
      }
    },
    [refreshSessionOrders]
  );

  const discardDraftOrder = useCallback(
    async (orderId?: string) => {
      const targetId = orderId || activeDraftRef.current?.id;
      if (!targetId) return;

      const wasActiveDraft = activeDraftRef.current?.id === targetId;
      const wasDisplayedFinalized = lastFinalized?.order.id === targetId;

      setIsSyncingOrder(true);
      try {
        await apiDiscardDraftOrder(targetId);
        if (wasActiveDraft) {
          setActiveDraft(null);
          setCustomPrint(null);
          try {
            localStorage.removeItem(LOCKED_SESSION_META_KEY);
          } catch {
            // Ignore storage errors
          }
        }
        if (wasDisplayedFinalized) {
          setLastFinalized(null);
        }
        await refreshSessionOrders();
        if (
          (wasActiveDraft || wasDisplayedFinalized) &&
          window.location.pathname.startsWith('/produto/')
        ) {
          navigate('/');
        }
      } finally {
        setIsSyncingOrder(false);
      }
    },
    [lastFinalized?.order.id, navigate, refreshSessionOrders]
  );

  const recoverOrderById = useCallback(async (orderId: string) => {
    const order = await fetchOrderById(orderId.trim());
    if (order.status === 'Em personalização') {
      setActiveDraft(order);
      setCustomPrint(hydrateCustomPrintFromOrder(order));
      setLastFinalized(null);
    } else {
      setLastFinalized({
        order,
        deduplicated: true,
        whatsappDispatch: {
          sent: order.status === 'Enviado para atendimento',
          mode:
            order.whatsappMode === 'cloud_api' ? 'cloud_api' : 'wa_link_fallback',
          messageText: order.whatsappMessageText,
          waLinkUrl: order.waLinkUrl,
          mediaId: order.whatsappMediaId,
          messageId: order.whatsappMessageId,
          errorMessage: null,
        },
      });
    }
    return order;
  }, []);

  const addToCart = (item: Omit<CartItem, 'lineId'>) => {
    setCartItems((prev) => {
      const matchIdx = prev.findIndex(
        (existing) =>
          existing.productId === item.productId &&
          existing.size === item.size &&
          (existing.customPrintDataUrl || '') === (item.customPrintDataUrl || '') &&
          existing.previewImageUrl === item.previewImageUrl
      );

      if (matchIdx >= 0) {
        const updated = [...prev];
        updated[matchIdx] = {
          ...updated[matchIdx],
          quantity: updated[matchIdx].quantity + item.quantity,
        };
        return updated;
      }

      const lineId = `${item.productId}-${item.size}-${Date.now()}-${Math.random()
        .toString(36)
        .slice(2, 6)}`;
      return [...prev, { ...item, lineId }];
    });
  };

  const updateItemQuantity = (lineId: string, delta: number) => {
    setCartItems((prev) =>
      prev
        .map((item) =>
          item.lineId === lineId
            ? { ...item, quantity: item.quantity + delta }
            : item
        )
        .filter((item) => item.quantity > 0)
    );
  };

  const removeCartItem = (lineId: string) => {
    setCartItems((prev) => prev.filter((item) => item.lineId !== lineId));
  };

  const clearCart = () => {
    setCartItems([]);
    try {
      localStorage.removeItem(CART_STORAGE_KEY);
    } catch {
      // Ignore storage errors
    }
  };

  const totalItemsCount = cartItems.reduce((sum, i) => sum + i.quantity, 0);
  const subtotal = cartItems.reduce(
    (sum, i) => sum + i.unitPrice * i.quantity,
    0
  );

  return (
    <StoreContext.Provider
      value={{
        products,
        capabilities,
        activeDraft,
        recentOrders,
        lastFinalized,
        clearLastFinalized: () => setLastFinalized(null),
        isHydratingSession,
        isSyncingOrder,
        customPrint,
        setCustomPrint,
        pendingColorSwitch,
        ensureColorLockedOnEntry,
        requestCatalogColorSelection,
        requestReturnToCatalogToChangeColor,
        cancelColorSwitch,
        confirmColorSwitch,
        syncDraftFields,
        uploadPrintFileToOrder,
        deletePrintFileFromOrder,
        syncPreviewToServer,
        finalizeActiveOrder,
        recoverOrderById,
        discardDraftOrder,
        refreshSessionOrders,
        cartItems,
        cartOpen,
        setCartOpen,
        totalItemsCount,
        subtotal,
        addToCart,
        updateItemQuantity,
        removeCartItem,
        clearCart,
      }}
    >
      {children}
    </StoreContext.Provider>
  );
};

export function useStore(): StoreContextValue {
  const ctx = useContext(StoreContext);
  if (!ctx) {
    throw new Error('useStore must be used inside StoreProvider');
  }
  return ctx;
}
