import { formatCurrencyBRL } from './catalog.ts';
import type { OrderRow } from './db.ts';
import { resolveSafeWhatsAppLink } from './env.ts';

export interface WhatsAppConfigStatus {
  mode: 'personal_link';
  fallbackLink: string;
}

let cachedResolvedTarget: { sourceLink: string; targetUrl: string; cachedAt: number } | null =
  null;
const TARGET_CACHE_TTL_MS = 1000 * 60 * 30; // 30 minutes

export function getWhatsAppConfigStatus(): WhatsAppConfigStatus {
  const fallbackLink = resolveSafeWhatsAppLink(
    process.env.WHATSAPP_FALLBACK_LINK
  );

  return {
    mode: 'personal_link',
    fallbackLink,
  };
}

export async function resolveWhatsAppTargetBaseUrl(): Promise<string> {
  const { fallbackLink } = getWhatsAppConfigStatus();
  const now = Date.now();

  if (
    cachedResolvedTarget &&
    cachedResolvedTarget.sourceLink === fallbackLink &&
    now - cachedResolvedTarget.cachedAt < TARGET_CACHE_TTL_MS
  ) {
    return cachedResolvedTarget.targetUrl;
  }

  try {
    const parsed = new URL(fallbackLink);
    if (
      parsed.hostname.includes('api.whatsapp.com') ||
      parsed.hostname.includes('wa.me')
    ) {
      cachedResolvedTarget = {
        sourceLink: fallbackLink,
        targetUrl: fallbackLink,
        cachedAt: now,
      };
      return fallbackLink;
    }

    const res = await fetch(fallbackLink, {
      method: 'HEAD',
      redirect: 'manual',
    });
    const location = res.headers.get('location');
    if (location) {
      const resolved = new URL(location, fallbackLink);
      if (
        (resolved.protocol === 'https:' || resolved.protocol === 'http:') &&
        (resolved.hostname.includes('whatsapp.com') ||
          resolved.hostname.includes('wa.me'))
      ) {
        const targetUrl = resolved.toString();
        cachedResolvedTarget = {
          sourceLink: fallbackLink,
          targetUrl,
          cachedAt: now,
        };
        return targetUrl;
      }
    }
  } catch {
    // Fall back safely to configured WHATSAPP_FALLBACK_LINK
  }

  return fallbackLink;
}

export async function buildWhatsAppDirectUrl(
  messageText?: string
): Promise<string> {
  const baseUrl = await resolveWhatsAppTargetBaseUrl();
  if (!messageText || !messageText.trim()) {
    return baseUrl;
  }

  try {
    const parsed = new URL(baseUrl);
    if (
      parsed.hostname.includes('whatsapp.com') ||
      parsed.hostname.includes('wa.me')
    ) {
      parsed.searchParams.set('text', messageText);
      return parsed.toString();
    }
  } catch {
    // Keep baseUrl if URL parsing fails
  }

  return baseUrl;
}

export function buildWhatsAppOrderMessage(order: OrderRow): string {
  const hasCustom = Boolean(order.has_customization);
  const lines: string[] = [
    'NOVO PEDIDO — ALVE’S STREET',
    '',
    'Olá! Gostaria de finalizar o seguinte pedido:',
    '',
    'IDENTIFICAÇÃO DO PEDIDO:',
    order.id,
  ];

  if (order.customer_name && order.customer_name.trim()) {
    lines.push('', 'CLIENTE:', order.customer_name.trim());
  }

  lines.push(
    '',
    'PRODUTO:',
    hasCustom ? 'Camiseta personalizada' : order.product_name,
    '',
    'COR:',
    order.color_name,
    '',
    'TAMANHO:',
    order.selected_size || 'Não selecionado',
    '',
    'QUANTIDADE:',
    String(order.quantity),
    '',
    'VALOR UNITÁRIO:',
    formatCurrencyBRL(order.unit_price),
    '',
    'ESTAMPA PERSONALIZADA:',
    hasCustom ? 'Sim' : 'Não',
    '',
    'FRETE:',
    order.shipping_fee !== null && order.shipping_fee !== undefined
      ? formatCurrencyBRL(order.shipping_fee)
      : 'A combinar pelo WhatsApp',
    '',
    'VALOR TOTAL:',
    formatCurrencyBRL(order.total_amount),
    '',
    'OBSERVAÇÃO:',
    hasCustom
      ? 'Cliente escolheu camiseta com estampa personalizada (combinar detalhes da arte pelo atendimento).'
      : 'Pedido padrão sem estampa adicional.'
  );

  return lines.join('\n');
}

export interface WhatsAppDispatchResult {
  sent: boolean;
  mode: 'personal_link';
  messageText: string;
  waLinkUrl: string;
  errorMessage: string | null;
}

export async function dispatchOrderToWhatsApp(params: {
  order: OrderRow;
}): Promise<WhatsAppDispatchResult> {
  const messageText = buildWhatsAppOrderMessage(params.order);
  const waLinkUrl = await buildWhatsAppDirectUrl(messageText);

  return {
    sent: false,
    mode: 'personal_link',
    messageText,
    waLinkUrl,
    errorMessage: null,
  };
}
