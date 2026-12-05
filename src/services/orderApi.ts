import {
  formatCurrencyBRL,
  INITIAL_PRODUCTS,
  type GarmentProduct,
  type SizeCode,
} from '../data/products';

const SESSION_KEY = 'alves_street_session_id_v1';
const STATIC_DRAFT_KEY = 'alves_street_static_draft_v1';
const STORE_WHATSAPP_PHONE = '5521992530940';

export function getOrCreateSessionId(): string {
  try {
    const existing = localStorage.getItem(SESSION_KEY);
    if (existing && /^[a-zA-Z0-9_-]{12,96}$/.test(existing)) {
      return existing;
    }
    const generated =
      typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? crypto.randomUUID()
        : `sess_${Date.now()}_${Math.random().toString(36).slice(2, 12)}`;
    localStorage.setItem(SESSION_KEY, generated);
    return generated;
  } catch {
    return `sess_${Date.now()}_${Math.random().toString(36).slice(2, 12)}`;
  }
}

export type ServerOrderStatus =
  | 'Em personalização'
  | 'Aguardando finalização'
  | 'Enviado para atendimento'
  | 'Confirmado pela loja'
  | 'Cancelado';

export interface StoredFileMeta {
  id: string;
  originalFilename: string;
  mimeType: string;
  byteSize: number;
  sha256: string;
  storageKey: string;
  storageProvider: string;
  retentionExpiresAt: string;
  createdAt: string;
}

export interface ServerPrintTransform {
  xPct: number;
  yPct: number;
  scale: number;
  blendIntensity: number;
}

export interface ServerOrder {
  id: string;
  customerName: string | null;
  productId: string;
  productSlug: string;
  productName: string;
  colorName: string;
  selectedSize: SizeCode | null;
  quantity: number;
  unitPrice: number;
  customizationFee: number;
  shippingFee: number | null;
  totalAmount: number;
  hasCustomization: boolean;
  printConfirmed: boolean;
  lgpdConsent: boolean;
  lgpdConsentAt: string | null;
  status: ServerOrderStatus;
  printTransform: ServerPrintTransform | null;
  whatsappMode: string | null;
  whatsappMessageId: string | null;
  whatsappMediaId: string | null;
  whatsappMessageText: string;
  waLinkUrl: string;
  originalViewUrl: string | null;
  originalDownloadUrl: string | null;
  previewViewUrl: string | null;
  file: StoredFileMeta | null;
  createdAt: string;
  updatedAt: string;
  finalizedAt: string | null;
}

export interface ServerCapabilities {
  whatsappApiConfigured: boolean;
  fallbackLink: string;
  storageProvider: 'local_private' | 'supabase_private';
  retentionDays: number;
  maxUploadBytes: number;
}

export interface WhatsAppDispatchResult {
  sent: boolean;
  mode: 'cloud_api' | 'wa_link_fallback';
  messageText: string;
  waLinkUrl: string;
  mediaId: string | null;
  messageId: string | null;
  errorMessage: string | null;
}

export class ColorLockedConflictError extends Error {
  public readonly activeDraft: ServerOrder;
  constructor(message: string, activeDraft: ServerOrder) {
    super(message);
    this.name = 'ColorLockedConflictError';
    this.activeDraft = activeDraft;
  }
}

function apiHeaders(extra?: Record<string, string>): Record<string, string> {
  return {
    'x-session-id': getOrCreateSessionId(),
    ...extra,
  };
}

function isJsonResponse(res: Response): boolean {
  const ct = res.headers.get('content-type') || '';
  return ct.toLowerCase().includes('application/json');
}

function buildStaticWhatsAppMessage(order: {
  id: string;
  customerName: string | null;
  productName: string;
  colorName: string;
  selectedSize: SizeCode | null;
  quantity: number;
  unitPrice: number;
  shippingFee: number | null;
  totalAmount: number;
  hasCustomization: boolean;
}): string {
  const lines: string[] = [
    'NOVO PEDIDO — LOJA DE ROUPAS',
    '',
    'Olá! Gostaria de finalizar o seguinte pedido:',
    '',
    'IDENTIFICAÇÃO DO PEDIDO:',
    order.id,
  ];

  if (order.customerName && order.customerName.trim()) {
    lines.push('', 'CLIENTE:', order.customerName.trim());
  }

  lines.push(
    '',
    'PRODUTO:',
    order.hasCustomization ? 'Camiseta personalizada' : order.productName,
    '',
    'COR:',
    order.colorName,
    '',
    'TAMANHO:',
    order.selectedSize || 'Não selecionado',
    '',
    'QUANTIDADE:',
    String(order.quantity),
    '',
    'VALOR UNITÁRIO:',
    formatCurrencyBRL(order.unitPrice),
    '',
    'ESTAMPA PERSONALIZADA:',
    order.hasCustomization ? 'Sim' : 'Não',
    '',
    'FRETE:',
    order.shippingFee !== null && order.shippingFee !== undefined
      ? formatCurrencyBRL(order.shippingFee)
      : 'A combinar pelo WhatsApp',
    '',
    'VALOR TOTAL:',
    formatCurrencyBRL(order.totalAmount),
    '',
    'OBSERVAÇÃO:',
    order.hasCustomization
      ? 'Cliente escolheu camiseta com estampa personalizada (combinar detalhes da arte pelo atendimento).'
      : 'Pedido padrão sem estampa adicional.'
  );

  return lines.join('\n');
}

function buildStaticWhatsAppUrl(messageText: string): string {
  return `https://api.whatsapp.com/send?phone=${STORE_WHATSAPP_PHONE}&text=${encodeURIComponent(
    messageText
  )}`;
}

function generateStaticOrderId(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  const hex = Math.floor(Math.random() * 0xffffff)
    .toString(16)
    .toUpperCase()
    .padStart(6, '0');
  return `AS-${y}${m}${day}-${hex}`;
}

function findClientProduct(idOrSlug: string): GarmentProduct | undefined {
  return INITIAL_PRODUCTS.find(
    (p) => p.id === idOrSlug || p.slug === idOrSlug
  );
}

function readStaticDraft(): ServerOrder | null {
  try {
    const raw = localStorage.getItem(STATIC_DRAFT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as ServerOrder;
    return parsed && parsed.id ? parsed : null;
  } catch {
    return null;
  }
}

function writeStaticDraft(draft: ServerOrder | null): void {
  try {
    if (!draft) {
      localStorage.removeItem(STATIC_DRAFT_KEY);
    } else {
      localStorage.setItem(STATIC_DRAFT_KEY, JSON.stringify(draft));
    }
  } catch {
    // Ignore storage quota errors
  }
}

export async function fetchCapabilities(): Promise<ServerCapabilities> {
  try {
    const res = await fetch('/api/config/capabilities', {
      headers: apiHeaders(),
    });
    if (res.ok && isJsonResponse(res)) {
      return res.json();
    }
  } catch {
    // Fall back to static defaults when hosted without Node API
  }
  return {
    whatsappApiConfigured: false,
    fallbackLink: `https://api.whatsapp.com/send?phone=${STORE_WHATSAPP_PHONE}`,
    storageProvider: 'local_private',
    retentionDays: 90,
    maxUploadBytes: 10 * 1024 * 1024,
  };
}

export async function fetchSessionOrders(): Promise<{
  activeDraft: ServerOrder | null;
  orders: ServerOrder[];
}> {
  try {
    const res = await fetch('/api/orders/session', {
      headers: apiHeaders(),
    });
    if (res.ok && isJsonResponse(res)) {
      return res.json();
    }
    if (isJsonResponse(res) && !res.ok) {
      throw new Error('Falha ao recuperar sessão de pedidos.');
    }
  } catch (err) {
    if (err instanceof Error && err.message === 'Falha ao recuperar sessão de pedidos.') {
      throw err;
    }
  }
  const activeDraft = readStaticDraft();
  return {
    activeDraft,
    orders: activeDraft ? [activeDraft] : [],
  };
}

export async function fetchOrderById(orderId: string): Promise<ServerOrder> {
  const res = await fetch(`/api/orders/${encodeURIComponent(orderId)}`, {
    headers: apiHeaders(),
  });
  if (isJsonResponse(res)) {
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || 'Pedido não encontrado.');
    }
    return data.order;
  }
  const local = readStaticDraft();
  if (local && local.id === orderId) return local;
  throw new Error('Pedido não encontrado.');
}

export async function upsertDraftOrder(payload: {
  productId: string;
  selectedSize?: SizeCode | null;
  quantity?: number;
  customerName?: string | null;
  hasCustomization?: boolean;
  printTransform?: ServerPrintTransform | null;
  printConfirmed?: boolean;
  lgpdConsent?: boolean;
  forceNewSelection?: boolean;
}): Promise<ServerOrder> {
  try {
    const res = await fetch('/api/orders/draft', {
      method: 'POST',
      headers: apiHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify(payload),
    });

    if (isJsonResponse(res)) {
      const data = await res.json();
      if (res.status === 409 && data.code === 'COLOR_LOCKED' && data.activeDraft) {
        throw new ColorLockedConflictError(
          data.error || 'Outra cor já está bloqueada nesta sessão.',
          data.activeDraft
        );
      }
      if (!res.ok) {
        throw new Error(
          data.error || 'Não foi possível salvar o rascunho do pedido.'
        );
      }
      return data.order;
    }
  } catch (err) {
    if (
      err instanceof ColorLockedConflictError ||
      (err instanceof Error &&
        (err.message.includes('Outra cor') ||
          err.message.includes('Não foi possível salvar')))
    ) {
      throw err;
    }
  }

  // Static deployment fallback (e.g., Vercel static hosting without Node backend)
  const product = findClientProduct(payload.productId);
  if (!product) {
    throw new Error('Produto ou cor inválida.');
  }

  const existing = readStaticDraft();
  if (
    existing &&
    existing.productId !== product.id &&
    !payload.forceNewSelection
  ) {
    throw new ColorLockedConflictError(
      'Já existe uma configuração ativa para outra cor. Confirme uma nova seleção no catálogo antes de trocar.',
      existing
    );
  }

  const activeSame =
    existing && existing.productId === product.id ? existing : null;
  const now = new Date().toISOString();
  const nextQty =
    payload.quantity !== undefined
      ? Math.max(1, Math.min(20, Math.floor(Number(payload.quantity) || 1)))
      : activeSame?.quantity ?? 1;
  const nextSize =
    payload.selectedSize !== undefined
      ? payload.selectedSize
      : activeSame?.selectedSize ?? null;
  const nextName =
    payload.customerName !== undefined
      ? payload.customerName || null
      : activeSame?.customerName ?? null;
  const hasCustom =
    payload.hasCustomization !== undefined
      ? Boolean(payload.hasCustomization)
      : activeSame?.hasCustomization ?? false;
  const nextLgpd =
    payload.lgpdConsent !== undefined
      ? Boolean(payload.lgpdConsent)
      : activeSame?.lgpdConsent ?? false;
  const totalAmount = Number((product.price * nextQty).toFixed(2));
  const id = activeSame?.id ?? generateStaticOrderId();

  const messageText = buildStaticWhatsAppMessage({
    id,
    customerName: nextName,
    productName: product.name,
    colorName: product.colorName,
    selectedSize: nextSize,
    quantity: nextQty,
    unitPrice: product.price,
    shippingFee: null,
    totalAmount,
    hasCustomization: hasCustom,
  });

  const draft: ServerOrder = {
    id,
    customerName: nextName,
    productId: product.id,
    productSlug: product.slug,
    productName: product.name,
    colorName: product.colorName,
    selectedSize: nextSize,
    quantity: nextQty,
    unitPrice: product.price,
    customizationFee: 0,
    shippingFee: null,
    totalAmount,
    hasCustomization: hasCustom,
    printConfirmed: hasCustom,
    lgpdConsent: nextLgpd,
    lgpdConsentAt: nextLgpd ? activeSame?.lgpdConsentAt || now : null,
    status: 'Em personalização',
    printTransform: null,
    whatsappMode: null,
    whatsappMessageId: null,
    whatsappMediaId: null,
    whatsappMessageText: messageText,
    waLinkUrl: buildStaticWhatsAppUrl(messageText),
    originalViewUrl: null,
    originalDownloadUrl: null,
    previewViewUrl: null,
    file: null,
    createdAt: activeSame?.createdAt || now,
    updatedAt: now,
    finalizedAt: null,
  };

  writeStaticDraft(draft);
  return draft;
}

export async function uploadOriginalFile(
  orderId: string,
  file: File
): Promise<ServerOrder> {
  const res = await fetch(`/api/orders/${encodeURIComponent(orderId)}/upload`, {
    method: 'POST',
    headers: apiHeaders({
      'Content-Type': file.type || 'application/octet-stream',
      'x-file-name': encodeURIComponent(file.name),
    }),
    body: file,
  });

  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error || 'Falha ao enviar o arquivo para armazenamento.');
  }
  return data.order;
}

export async function savePreviewImage(
  orderId: string,
  previewDataUrl: string
): Promise<ServerOrder> {
  const res = await fetch(`/api/orders/${encodeURIComponent(orderId)}/preview`, {
    method: 'POST',
    headers: apiHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify({ previewDataUrl }),
  });

  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error || 'Falha ao salvar pré-visualização.');
  }
  return data.order;
}

export async function deleteOrderFile(orderId: string): Promise<ServerOrder> {
  const res = await fetch(`/api/orders/${encodeURIComponent(orderId)}/file`, {
    method: 'DELETE',
    headers: apiHeaders(),
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error || 'Falha ao remover arquivo armazenado.');
  }
  return data.order;
}

export async function finalizeOrder(
  orderId: string,
  payload: {
    attemptId: string;
    customerName?: string;
    selectedSize: SizeCode;
    quantity: number;
    hasCustomization?: boolean;
    printConfirmed: boolean;
    lgpdConsent: boolean;
    previewDataUrl?: string;
    printTransform?: ServerPrintTransform;
  }
): Promise<{
  deduplicated: boolean;
  order: ServerOrder;
  whatsappDispatch: WhatsAppDispatchResult;
}> {
  try {
    const res = await fetch(
      `/api/orders/${encodeURIComponent(orderId)}/finalize`,
      {
        method: 'POST',
        headers: apiHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify(payload),
      }
    );
    if (isJsonResponse(res)) {
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Falha ao finalizar pedido.');
      }
      return data;
    }
  } catch (err) {
    if (
      err instanceof Error &&
      err.message !== 'Failed to fetch' &&
      !err.message.includes('JSON')
    ) {
      throw err;
    }
  }

  // Static deployment fallback (e.g., Vercel static hosting without Node backend)
  const draft = readStaticDraft();
  if (!draft || draft.id !== orderId) {
    throw new Error('Pedido não encontrado para finalização.');
  }

  const product = findClientProduct(draft.productId);
  if (!product) {
    throw new Error('Produto inválido.');
  }

  const qty = Math.max(1, Math.min(20, Math.floor(Number(payload.quantity) || 1)));
  const hasCustom =
    payload.hasCustomization !== undefined
      ? Boolean(payload.hasCustomization)
      : draft.hasCustomization;
  const totalAmount = Number((product.price * qty).toFixed(2));
  const now = new Date().toISOString();
  const customerName =
    payload.customerName !== undefined
      ? payload.customerName.trim() || null
      : draft.customerName;

  const messageText = buildStaticWhatsAppMessage({
    id: draft.id,
    customerName,
    productName: product.name,
    colorName: product.colorName,
    selectedSize: payload.selectedSize,
    quantity: qty,
    unitPrice: product.price,
    shippingFee: null,
    totalAmount,
    hasCustomization: hasCustom,
  });
  const waLinkUrl = buildStaticWhatsAppUrl(messageText);

  const finalizedOrder: ServerOrder = {
    ...draft,
    customerName,
    selectedSize: payload.selectedSize,
    quantity: qty,
    unitPrice: product.price,
    totalAmount,
    hasCustomization: hasCustom,
    printConfirmed: hasCustom,
    lgpdConsent: true,
    lgpdConsentAt: draft.lgpdConsentAt || now,
    status: 'Aguardando finalização',
    whatsappMode: 'wa_link_fallback',
    whatsappMessageText: messageText,
    waLinkUrl,
    updatedAt: now,
    finalizedAt: now,
  };

  // Clear saved draft immediately once finalized
  writeStaticDraft(null);

  return {
    deduplicated: false,
    order: finalizedOrder,
    whatsappDispatch: {
      sent: false,
      mode: 'wa_link_fallback',
      messageText,
      waLinkUrl,
      mediaId: null,
      messageId: null,
      errorMessage: null,
    },
  };
}

export async function discardDraftOrder(orderId: string): Promise<void> {
  try {
    const res = await fetch(`/api/orders/${encodeURIComponent(orderId)}`, {
      method: 'DELETE',
      headers: apiHeaders(),
    });
    if (isJsonResponse(res)) {
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Não foi possível descartar o pedido.');
      }
      return;
    }
  } catch (err) {
    if (
      err instanceof Error &&
      err.message.includes('Não foi possível descartar')
    ) {
      throw err;
    }
  }
  writeStaticDraft(null);
}
