import { formatCurrencyBRL } from './catalog.ts';
import type { OrderRow } from './db.ts';
import { resolveSafeWhatsAppLink } from './env.ts';

export interface WhatsAppConfigStatus {
  mode: 'personal_link';
  fallbackLink: string;
}

export function getWhatsAppConfigStatus(): WhatsAppConfigStatus {
  const fallbackLink = resolveSafeWhatsAppLink(
    process.env.WHATSAPP_FALLBACK_LINK
  );

  return {
    mode: 'personal_link',
    fallbackLink,
  };
}

export function buildWhatsAppDirectUrl(): string {
  return getWhatsAppConfigStatus().fallbackLink;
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
  const { fallbackLink } = getWhatsAppConfigStatus();
  const messageText = buildWhatsAppOrderMessage(params.order);

  return {
    sent: false,
    mode: 'personal_link',
    messageText,
    waLinkUrl: fallbackLink,
    errorMessage: null,
  };
}
