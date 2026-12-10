import React from 'react';
import { Check, ExternalLink } from 'lucide-react';
import { formatCurrencyBRL } from '../data/products';
import type { ServerOrder, WhatsAppDispatchResult } from '../services/orderApi';
import { buildAutoMessageWhatsAppUrl } from '../utils/whatsappShare';

interface OrderSummaryPanelProps {
  order: ServerOrder;
  dispatch: WhatsAppDispatchResult;
  deduplicated: boolean;
  directMessageBaseUrl?: string;
  fallbackLink?: string;
  onStartNewOrder: () => void;
}

export const OrderSummaryPanel: React.FC<OrderSummaryPanelProps> = ({
  order,
  dispatch,
  deduplicated,
  directMessageBaseUrl,
  fallbackLink,
  onStartNewOrder,
}) => {
  const messageText = dispatch.messageText || order.whatsappMessageText || '';
  const autoMessageWaUrl = buildAutoMessageWhatsAppUrl(
    dispatch.waLinkUrl || directMessageBaseUrl || fallbackLink,
    messageText
  );

  const garmentFallbackImageUrl = `/assets/products/${order.productSlug.replace(
    'camiseta-',
    'camisa-'
  )}.png`;

  return (
    <div className="space-y-6 border border-[#202020] bg-[#111111] p-5 sm:p-6">
      {/* Header & Order ID */}
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#202020] pb-4">
        <div>
          <span className="font-mono-tabular text-[11px] tracking-widest text-[#858585] uppercase">
            Resumo do Pedido · {deduplicated ? 'Registro existente' : 'Finalizado'}
          </span>
          <h2 className="font-display mt-1 text-3xl font-bold tracking-tight text-[#F5F5F5]">
            {order.id}
          </h2>
          <p className="mt-1 text-xs text-[#858585]">
            {new Date(order.finalizedAt || order.createdAt).toLocaleString('pt-BR')}
          </p>
        </div>

        <span className="border border-[#F5F5F5]/40 bg-[#080808] px-3 py-1.5 text-[11px] font-semibold tracking-wider text-[#F5F5F5] uppercase">
          Concluído
        </span>
      </div>

      {/* Automatic WhatsApp Message Notice */}
      <div className="space-y-2.5 text-xs">
        <div className="flex items-start gap-2.5 border border-[#202020] bg-[#080808] p-3.5">
          <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#F5F5F5]" aria-hidden="true" />
          <div>
            <p className="font-medium text-[#F5F5F5]">
              Mensagem automática preparada para o WhatsApp da loja
            </p>
            <p className="mt-0.5 leading-relaxed text-[#858585]">
              Os itens do pedido e da sacola foram limpos após a finalização. Clique no botão abaixo para abrir o WhatsApp com os dados do seu pedido preenchidos automaticamente.
            </p>
          </div>
        </div>
      </div>

      {/* Visual Summary Card */}
      <div className="grid grid-cols-1 gap-4 border border-[#202020] bg-[#080808] p-4 sm:grid-cols-[120px_1fr]">
        <div className="flex aspect-[3/4] items-center justify-center border border-[#202020] bg-[#111111] p-2">
          <img
            src={garmentFallbackImageUrl}
            alt={`Resumo visual — ${order.productName} ${order.colorName}`}
            className="h-full w-full object-contain"
          />
        </div>

        <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-xs">
          {order.customerName && (
            <div className="col-span-2">
              <dt className="text-[#858585]">Cliente</dt>
              <dd className="font-medium text-[#F5F5F5]">{order.customerName}</dd>
            </div>
          )}
          <div>
            <dt className="text-[#858585]">Peça / Cor</dt>
            <dd className="font-medium text-[#F5F5F5]">
              {order.productName} · {order.colorName}
            </dd>
          </div>
          <div>
            <dt className="text-[#858585]">Tamanho / Qtd.</dt>
            <dd className="font-mono-tabular font-medium text-[#F5F5F5]">
              {order.selectedSize} · {order.quantity} un.
            </dd>
          </div>
          <div>
            <dt className="text-[#858585]">Estampa personalizada</dt>
            <dd className="font-medium text-[#F5F5F5]">
              {order.hasCustomization ? 'Sim' : 'Não'}
            </dd>
          </div>
          <div>
            <dt className="text-[#858585]">Valor total</dt>
            <dd className="font-mono-tabular font-semibold text-[#F5F5F5]">
              {formatCurrencyBRL(order.totalAmount)}
            </dd>
          </div>
        </dl>
      </div>

      {/* Single Primary WhatsApp Checkout Action */}
      <div>
        <a
          href={autoMessageWaUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 border border-[#F5F5F5] bg-[#F5F5F5] px-5 py-3 text-xs font-semibold tracking-wider text-[#080808] uppercase transition-colors hover:bg-transparent hover:text-[#F5F5F5] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F5F5F5]"
        >
          <span>Fechar compra por WhatsApp</span>
          <ExternalLink className="h-4 w-4" aria-hidden="true" />
        </a>
      </div>

      {/* Start New */}
      <div className="border-t border-[#202020] pt-4">
        <button
          type="button"
          onClick={onStartNewOrder}
          className="min-h-[42px] w-full border border-[#202020] bg-transparent px-4 py-2 text-xs font-medium text-[#858585] transition-colors hover:border-[#858585] hover:text-[#F5F5F5]"
        >
          Voltar ao catálogo
        </button>
      </div>
    </div>
  );
};
