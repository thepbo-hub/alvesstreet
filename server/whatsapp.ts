import { formatCurrencyBRL } from './catalog.ts';
import type { OrderRow } from './db.ts';

export interface WhatsAppConfigStatus {
  configured: boolean;
  apiVersion: string;
  fallbackLink: string;
  directPhone: string;
}

const DEFAULT_STORE_WHATSAPP_PHONE = '5521992530940';

export function getWhatsAppConfigStatus(): WhatsAppConfigStatus {
  const token = process.env.WHATSAPP_ACCESS_TOKEN?.trim();
  const phoneId = process.env.WHATSAPP_PHONE_NUMBER_ID?.trim();
  const recipient = process.env.WHATSAPP_RECIPIENT_NUMBER?.trim();
  const apiVersion = process.env.WHATSAPP_API_VERSION?.trim() || 'v21.0';
  const fallbackLink =
    process.env.WHATSAPP_FALLBACK_LINK?.trim() || 'https://wa.link/iyy808';
  const directPhone =
    (recipient ? recipient.replace(/[^\d]/g, '') : '') ||
    DEFAULT_STORE_WHATSAPP_PHONE;

  return {
    configured: Boolean(token && phoneId && recipient),
    apiVersion,
    fallbackLink,
    directPhone,
  };
}

export function buildWhatsAppDirectUrl(messageText: string): string {
  const { directPhone } = getWhatsAppConfigStatus();
  return `https://api.whatsapp.com/send?phone=${encodeURIComponent(
    directPhone
  )}&text=${encodeURIComponent(messageText)}`;
}

export function buildWhatsAppOrderMessage(
  order: OrderRow,
  _isAutomaticMediaAttached: boolean
): string {
  const hasCustom = Boolean(order.has_customization);
  const lines: string[] = [
    'NOVO PEDIDO — LOJA DE ROUPAS',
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
  mode: 'cloud_api' | 'wa_link_fallback';
  messageText: string;
  waLinkUrl: string;
  mediaId: string | null;
  messageId: string | null;
  apiResponse: Record<string, unknown> | null;
  errorMessage: string | null;
}

export async function dispatchOrderToWhatsApp(params: {
  order: OrderRow;
  originalFileBuffer: Buffer | null;
  originalMimeType: string | null;
  originalFileName: string | null;
}): Promise<WhatsAppDispatchResult> {
  const status = getWhatsAppConfigStatus();

  if (!status.configured) {
    const fallbackMessage = buildWhatsAppOrderMessage(params.order, false);
    const waLinkUrl = buildWhatsAppDirectUrl(fallbackMessage);

    return {
      sent: false,
      mode: 'wa_link_fallback',
      messageText: fallbackMessage,
      waLinkUrl,
      mediaId: null,
      messageId: null,
      apiResponse: null,
      errorMessage: null,
    };
  }

  const token = process.env.WHATSAPP_ACCESS_TOKEN!.trim();
  const phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID!.trim();
  const recipient = process.env.WHATSAPP_RECIPIENT_NUMBER!.trim().replace(/[^\d]/g, '');
  const apiVersion = status.apiVersion;

  const hasMedia = Boolean(
    params.order.has_customization &&
      params.originalFileBuffer &&
      params.originalMimeType
  );
  const messageText = buildWhatsAppOrderMessage(params.order, hasMedia);

  try {
    let mediaId: string | null = null;

    if (hasMedia && params.originalFileBuffer && params.originalMimeType) {
      const form = new FormData();
      form.append('messaging_product', 'whatsapp');
      form.append('type', params.originalMimeType);
      form.append(
        'file',
        new Blob([new Uint8Array(params.originalFileBuffer)], {
          type: params.originalMimeType,
        }),
        params.originalFileName || 'estampa-original.png'
      );

      const mediaRes = await fetch(
        `https://graph.facebook.com/${apiVersion}/${encodeURIComponent(
          phoneNumberId
        )}/media`,
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${token}`,
          },
          body: form,
        }
      );

      const mediaJson = (await mediaRes.json()) as Record<string, unknown>;
      if (!mediaRes.ok || typeof mediaJson.id !== 'string') {
        const waFallbackMsg = buildWhatsAppOrderMessage(params.order, false);
        return {
          sent: false,
          mode: 'cloud_api',
          messageText: waFallbackMsg,
          waLinkUrl: buildWhatsAppDirectUrl(waFallbackMsg),
          mediaId: null,
          messageId: null,
          apiResponse: mediaJson,
          errorMessage: 'Falha ao enviar a imagem para a mídia do WhatsApp Business API.',
        };
      }
      mediaId = mediaJson.id;
    }

    // WhatsApp image captions have a 1024-char limit. If media is present and message fits, send as caption;
    // otherwise send image + immediate follow-up text message.
    if (mediaId) {
      const fitsCaption = messageText.length <= 1024;
      const msgRes = await fetch(
        `https://graph.facebook.com/${apiVersion}/${encodeURIComponent(
          phoneNumberId
        )}/messages`,
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            messaging_product: 'whatsapp',
            recipient_type: 'individual',
            to: recipient,
            type: 'image',
            image: {
              id: mediaId,
              caption: fitsCaption
                ? messageText
                : `Pedido ${params.order.id} — Estampa original`,
            },
          }),
        }
      );

      const msgJson = (await msgRes.json()) as {
        messages?: Array<{ id?: string }>;
        [key: string]: unknown;
      };

      const messageId = msgJson.messages?.[0]?.id ?? null;
      if (!msgRes.ok || !messageId) {
        const waFallbackMsg = buildWhatsAppOrderMessage(params.order, false);
        return {
          sent: false,
          mode: 'cloud_api',
          messageText: waFallbackMsg,
          waLinkUrl: buildWhatsAppDirectUrl(waFallbackMsg),
          mediaId,
          messageId: null,
          apiResponse: msgJson,
          errorMessage: 'WhatsApp Business API recusou o envio da mensagem com mídia.',
        };
      }

      if (!fitsCaption) {
        await fetch(
          `https://graph.facebook.com/${apiVersion}/${encodeURIComponent(
            phoneNumberId
          )}/messages`,
          {
            method: 'POST',
            headers: {
              Authorization: `Bearer ${token}`,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({
              messaging_product: 'whatsapp',
              recipient_type: 'individual',
              to: recipient,
              type: 'text',
              text: { preview_url: false, body: messageText },
            }),
          }
        );
      }

      return {
        sent: true,
        mode: 'cloud_api',
        messageText,
        waLinkUrl: buildWhatsAppDirectUrl(messageText),
        mediaId,
        messageId,
        apiResponse: msgJson,
        errorMessage: null,
      };
    }

    // Standard order without custom artwork -> text message
    const textRes = await fetch(
      `https://graph.facebook.com/${apiVersion}/${encodeURIComponent(
        phoneNumberId
      )}/messages`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          messaging_product: 'whatsapp',
          recipient_type: 'individual',
          to: recipient,
          type: 'text',
          text: { preview_url: false, body: messageText },
        }),
      }
    );

    const textJson = (await textRes.json()) as {
      messages?: Array<{ id?: string }>;
      [key: string]: unknown;
    };
    const messageId = textJson.messages?.[0]?.id ?? null;
    if (!textRes.ok || !messageId) {
      const waFallbackMsg = buildWhatsAppOrderMessage(params.order, false);
      return {
        sent: false,
        mode: 'cloud_api',
        messageText: waFallbackMsg,
        waLinkUrl: buildWhatsAppDirectUrl(waFallbackMsg),
        mediaId: null,
        messageId: null,
        apiResponse: textJson,
        errorMessage: 'WhatsApp Business API não confirmou o recebimento do pedido.',
      };
    }

    return {
      sent: true,
      mode: 'cloud_api',
      messageText,
      waLinkUrl: buildWhatsAppDirectUrl(messageText),
      mediaId: null,
      messageId,
      apiResponse: textJson,
      errorMessage: null,
    };
  } catch {
    const waFallbackMsg = buildWhatsAppOrderMessage(params.order, false);
    return {
      sent: false,
      mode: 'cloud_api',
      messageText: waFallbackMsg,
      waLinkUrl: buildWhatsAppDirectUrl(waFallbackMsg),
      mediaId: null,
      messageId: null,
      apiResponse: null,
      errorMessage: 'Erro de comunicação com a WhatsApp Business API.',
    };
  }
}
