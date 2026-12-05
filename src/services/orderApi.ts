import type { SizeCode } from '../data/products';

const SESSION_KEY = 'alves_street_session_id_v1';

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

export async function fetchCapabilities(): Promise<ServerCapabilities> {
  const res = await fetch('/api/config/capabilities', {
    headers: apiHeaders(),
  });
  if (!res.ok) {
    throw new Error('Falha ao carregar configurações da loja.');
  }
  return res.json();
}

export async function fetchSessionOrders(): Promise<{
  activeDraft: ServerOrder | null;
  orders: ServerOrder[];
}> {
  const res = await fetch('/api/orders/session', {
    headers: apiHeaders(),
  });
  if (!res.ok) {
    throw new Error('Falha ao recuperar sessão de pedidos.');
  }
  return res.json();
}

export async function fetchOrderById(orderId: string): Promise<ServerOrder> {
  const res = await fetch(`/api/orders/${encodeURIComponent(orderId)}`, {
    headers: apiHeaders(),
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error || 'Pedido não encontrado.');
  }
  return data.order;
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
  const res = await fetch('/api/orders/draft', {
    method: 'POST',
    headers: apiHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify(payload),
  });

  const data = await res.json();
  if (res.status === 409 && data.code === 'COLOR_LOCKED' && data.activeDraft) {
    throw new ColorLockedConflictError(
      data.error || 'Outra cor já está bloqueada nesta sessão.',
      data.activeDraft
    );
  }
  if (!res.ok) {
    throw new Error(data.error || 'Não foi possível salvar o rascunho do pedido.');
  }
  return data.order;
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
  const res = await fetch(`/api/orders/${encodeURIComponent(orderId)}/finalize`, {
    method: 'POST',
    headers: apiHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error || 'Falha ao finalizar pedido.');
  }
  return data;
}

export async function discardDraftOrder(orderId: string): Promise<void> {
  const res = await fetch(`/api/orders/${encodeURIComponent(orderId)}`, {
    method: 'DELETE',
    headers: apiHeaders(),
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error || 'Não foi possível descartar o pedido.');
  }
}

