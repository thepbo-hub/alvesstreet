import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  Check,
  Copy,
  Download,
  ExternalLink,
  Share2,
} from 'lucide-react';
import { formatCurrencyBRL } from '../data/products';
import type { ServerOrder, WhatsAppDispatchResult } from '../services/orderApi';
import {
  canShareFilesWithNavigator,
  copyOrderMessageToClipboard,
  loadImageAsFile,
  resolveWhatsAppLink,
  shareOrderViaNative,
  triggerFileDownload,
} from '../utils/whatsappShare';

interface OrderSummaryPanelProps {
  order: ServerOrder;
  dispatch: WhatsAppDispatchResult;
  deduplicated: boolean;
  fallbackLink?: string;
  onStartNewOrder: () => void;
}

export const OrderSummaryPanel: React.FC<OrderSummaryPanelProps> = ({
  order,
  dispatch,
  deduplicated,
  fallbackLink,
  onStartNewOrder,
}) => {
  const safeWaUrl = resolveWhatsAppLink(fallbackLink || dispatch.waLinkUrl);
  const messageText = dispatch.messageText || order.whatsappMessageText || '';

  const garmentFallbackImageUrl = `/assets/products/${order.productSlug.replace(
    'camiseta-',
    'camisa-'
  )}.png`;
  const originalImageUrl =
    order.originalDownloadUrl || order.originalViewUrl || garmentFallbackImageUrl;
  const originalFilename =
    order.file?.originalFilename || `${order.productSlug}.png`;

  const [imageFile, setImageFile] = useState<File | null>(null);
  const [nativeShareFailed, setNativeShareFailed] = useState(false);
  const [copiedMessage, setCopiedMessage] = useState(false);
  const [downloadedImage, setDownloadedImage] = useState(false);

  useEffect(() => {
    let active = true;
    setImageFile(null);
    setNativeShareFailed(false);

    void loadImageAsFile(originalImageUrl, originalFilename).then((loaded) => {
      if (active && loaded) {
        setImageFile(loaded);
      }
    });

    return () => {
      active = false;
    };
  }, [originalImageUrl, originalFilename]);

  const supportsFileShare = useMemo(() => {
    if (nativeShareFailed || !imageFile) return false;
    return canShareFilesWithNavigator([imageFile], messageText);
  }, [imageFile, messageText, nativeShareFailed]);

  const handleNativeShare = async () => {
    if (!imageFile) {
      setNativeShareFailed(true);
      return;
    }

    const result = await shareOrderViaNative({
      title: `Pedido ${order.id} — ALVE'S STREET`,
      text: messageText,
      files: [imageFile],
    });

    if (result === 'unsupported') {
      setNativeShareFailed(true);
    }
  };

  const handleDownloadImage = () => {
    triggerFileDownload(imageFile, originalImageUrl, originalFilename);
    setDownloadedImage(true);
    window.setTimeout(() => setDownloadedImage(false), 2400);
  };

  const handleCopyMessage = async () => {
    const ok = await copyOrderMessageToClipboard(messageText);
    if (ok) {
      setCopiedMessage(true);
      window.setTimeout(() => setCopiedMessage(false), 2400);
    }
  };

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

      {/* Personal WhatsApp Dispatch Guidance */}
      <div className="space-y-2.5 text-xs">
        <div className="flex items-start gap-2.5 border border-[#202020] bg-[#080808] p-3.5">
          {supportsFileShare ? (
            <Share2 className="mt-0.5 h-4 w-4 shrink-0 text-[#F5F5F5]" aria-hidden="true" />
          ) : (
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#F5F5F5]" aria-hidden="true" />
          )}
          <div>
            <p className="font-medium text-[#F5F5F5]">
              {supportsFileShare
                ? 'Envie a mensagem e a imagem diretamente para o WhatsApp da loja'
                : 'Baixe a imagem e anexe manualmente no WhatsApp da loja'}
            </p>
            <p className="mt-0.5 leading-relaxed text-[#858585]">
              {supportsFileShare
                ? 'Os itens do pedido e da sacola foram limpos após a finalização. Use o compartilhamento nativo abaixo para enviar o texto e a foto juntos pelo WhatsApp.'
                : 'Seu navegador não suporta envio direto de arquivos pelo compartilhamento nativo. Baixe a imagem original, copie a mensagem do pedido e anexe a foto manualmente ao abrir o WhatsApp.'}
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

      {/* WhatsApp Share / Manual Download + Personal Link Actions */}
      <div className="space-y-2.5">
        {supportsFileShare ? (
          <>
            <button
              type="button"
              onClick={() => void handleNativeShare()}
              className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 border border-[#F5F5F5] bg-[#F5F5F5] px-5 py-3 text-xs font-semibold tracking-wider text-[#080808] uppercase transition-colors hover:bg-transparent hover:text-[#F5F5F5] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F5F5F5]"
            >
              <Share2 className="h-4 w-4" aria-hidden="true" />
              <span>Compartilhar mensagem e imagem no WhatsApp</span>
            </button>

            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
              <button
                type="button"
                onClick={handleDownloadImage}
                className="inline-flex min-h-[40px] items-center justify-center gap-1.5 border border-[#202020] bg-[#080808] px-3 py-2 text-[11px] font-medium text-[#F5F5F5] transition-colors hover:border-[#858585]"
              >
                {downloadedImage ? (
                  <Check className="h-3.5 w-3.5" aria-hidden="true" />
                ) : (
                  <Download className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                <span>{downloadedImage ? 'Baixada' : 'Baixar imagem'}</span>
              </button>

              <button
                type="button"
                onClick={() => void handleCopyMessage()}
                className="inline-flex min-h-[40px] items-center justify-center gap-1.5 border border-[#202020] bg-[#080808] px-3 py-2 text-[11px] font-medium text-[#F5F5F5] transition-colors hover:border-[#858585]"
              >
                {copiedMessage ? (
                  <Check className="h-3.5 w-3.5" aria-hidden="true" />
                ) : (
                  <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                <span>{copiedMessage ? 'Copiada' : 'Copiar mensagem'}</span>
              </button>

              <a
                href={safeWaUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[40px] items-center justify-center gap-1.5 border border-[#202020] bg-[#080808] px-3 py-2 text-[11px] font-medium text-[#F5F5F5] transition-colors hover:border-[#858585]"
              >
                <span>Abrir WhatsApp</span>
                <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
              </a>
            </div>
          </>
        ) : (
          <>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <button
                type="button"
                onClick={handleDownloadImage}
                className="inline-flex min-h-[44px] items-center justify-center gap-2 border border-[#202020] bg-[#080808] px-4 py-2.5 text-xs font-medium text-[#F5F5F5] transition-colors hover:border-[#858585]"
              >
                {downloadedImage ? (
                  <Check className="h-3.5 w-3.5" aria-hidden="true" />
                ) : (
                  <Download className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                <span>
                  {downloadedImage
                    ? 'Imagem baixada!'
                    : '1. Baixar imagem original'}
                </span>
              </button>

              <button
                type="button"
                onClick={() => void handleCopyMessage()}
                className="inline-flex min-h-[44px] items-center justify-center gap-2 border border-[#202020] bg-[#080808] px-4 py-2.5 text-xs font-medium text-[#F5F5F5] transition-colors hover:border-[#858585]"
              >
                {copiedMessage ? (
                  <Check className="h-3.5 w-3.5" aria-hidden="true" />
                ) : (
                  <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                <span>
                  {copiedMessage
                    ? 'Mensagem copiada!'
                    : '2. Copiar mensagem'}
                </span>
              </button>
            </div>

            <a
              href={safeWaUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 border border-[#F5F5F5] bg-[#F5F5F5] px-5 py-3 text-xs font-semibold tracking-wider text-[#080808] uppercase transition-colors hover:bg-transparent hover:text-[#F5F5F5] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F5F5F5]"
            >
              <span>3. Abrir WhatsApp da loja e anexar imagem</span>
              <ExternalLink className="h-4 w-4" aria-hidden="true" />
            </a>

            <p className="text-[11px] leading-relaxed text-[#858585]">
              Após baixar a imagem e copiar a mensagem, abra o WhatsApp, cole o texto do pedido e anexe o arquivo baixado manualmente.
            </p>
          </>
        )}

        <details className="border border-[#202020] bg-[#080808] text-xs">
          <summary className="cursor-pointer px-3.5 py-2.5 font-medium text-[#858585] hover:text-[#F5F5F5]">
            Ver mensagem preparada do pedido
          </summary>
          <pre className="font-mono-tabular max-h-48 overflow-y-auto border-t border-[#202020] p-3.5 text-[11px] leading-relaxed whitespace-pre-wrap text-[#F5F5F5]/90">
            {messageText}
          </pre>
        </details>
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
