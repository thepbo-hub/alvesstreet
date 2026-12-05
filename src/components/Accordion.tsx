import React, { useId, useState } from 'react';
import { ChevronDown } from 'lucide-react';

export interface AccordionItemData {
  id: string;
  category?: string;
  title: string;
  content: React.ReactNode;
}

interface AccordionProps {
  items: AccordionItemData[];
  defaultOpenId?: string | null;
  allowMultiple?: boolean;
}

export const STORE_FAQ_ITEMS: AccordionItemData[] = [
  {
    id: 'composicao-tecido',
    category: 'Material',
    title: 'Composição e tecido',
    content:
      'Todas as camisetas são produzidas em Malha PV Premium com tratamento antipilling (maior resistência à formação de bolinhas), gola canelada 2.1 estruturada e modelagem oversized com ombro caído.',
  },
  {
    id: 'guia-tamanhos',
    category: 'Modelagem',
    title: 'Guia de tamanhos (PP ao XGG)',
    content:
      'A modelagem possui caimento amplo intencional. Referência aproximada de tórax × comprimento: PP (55 × 70 cm), P (58 × 72 cm), M (61 × 75 cm), G (64 × 78 cm), GG (67 × 81 cm) e XGG (70 × 83 cm). Em caso de dúvida entre dois tamanhos, escolha o menor para caimento mais alinhado ou o maior para proposta mais solta.',
  },
  {
    id: 'cuidados-camiseta',
    category: 'Conservação',
    title: 'Cuidados com a camiseta',
    content:
      'Lavar à mão ou em ciclo suave até 30 °C, preferencialmente do avesso. Não utilizar alvejantes nem secadora rotativa. Secar naturalmente à sombra e evitar passar o ferro diretamente sobre eventual estampa.',
  },
  {
    id: 'personalizacao',
    category: 'Estamparia',
    title: 'Personalização',
    content:
      'Ao selecionar a cor no catálogo, você escolhe na página da peça se deseja estampa personalizada (Sim ou Não). Caso selecione Sim, os detalhes da arte, posição e aplicação são alinhados diretamente com o produtor no atendimento pelo WhatsApp da loja.',
  },
  {
    id: 'entrega-frete',
    category: 'Logística',
    title: 'Entrega e frete',
    content:
      'Os valores de frete, prazo de produção sob encomenda e opções de envio são calculados e confirmados diretamente no atendimento oficial via WhatsApp conforme seu CEP e quantidade de peças.',
  },
  {
    id: 'trocas-devolucoes',
    category: 'Garantia',
    title: 'Trocas e devoluções',
    content:
      'Peças padrão sem personalização contam com direito de arrependimento em até 7 dias corridos após o recebimento, desde que sem uso e com etiquetas intactas. Para peças personalizadas sob encomenda, eventuais trocas aplicam-se em casos de defeito de fabricação ou divergência do pedido confirmado.',
  },
  {
    id: 'perguntas-frequentes',
    category: 'Atendimento',
    title: 'Perguntas frequentes',
    content:
      'Posso alterar a cor depois de entrar na página da camisa? A cor permanece fixa durante a configuração para evitar erros no pedido; para trocar de cor, basta voltar ao catálogo e confirmar a nova seleção. Os valores, disponibilidade e status exibidos no site são informativos e validados no atendimento.',
  },
];

export const Accordion: React.FC<AccordionProps> = ({
  items,
  defaultOpenId = null,
  allowMultiple = false,
}) => {
  const baseId = useId();
  const [openIds, setOpenIds] = useState<string[]>(
    defaultOpenId ? [defaultOpenId] : []
  );

  const toggleItem = (id: string) => {
    setOpenIds((prev) => {
      const exists = prev.includes(id);
      if (exists) {
        return prev.filter((item) => item !== id);
      }
      return allowMultiple ? [...prev, id] : [id];
    });
  };

  return (
    <div className="divide-y divide-[#202020] border-y border-[#202020]">
      {items.map((item, idx) => {
        const isOpen = openIds.includes(item.id);
        const triggerId = `${baseId}-trigger-${item.id}`;
        const panelId = `${baseId}-panel-${item.id}`;

        return (
          <div key={item.id} className="bg-transparent">
            <h3>
              <button
                id={triggerId}
                type="button"
                aria-expanded={isOpen}
                aria-controls={panelId}
                onClick={() => toggleItem(item.id)}
                className="flex min-h-[56px] w-full items-center justify-between gap-4 py-4 text-left transition-colors hover:text-[#F5F5F5] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F5F5F5]"
              >
                <span className="flex min-w-0 items-baseline gap-3">
                  <span className="font-mono-tabular shrink-0 text-[11px] text-[#858585]">
                    {String(idx + 1).padStart(2, '0')}
                  </span>
                  <span className="text-sm font-semibold text-[#F5F5F5]">
                    {item.title}
                  </span>
                  {item.category && (
                    <span className="hidden text-[11px] text-[#858585] sm:inline">
                      · {item.category}
                    </span>
                  )}
                </span>

                <ChevronDown
                  className={`h-4 w-4 shrink-0 text-[#858585] transition-transform duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] ${
                    isOpen ? 'rotate-180 text-[#F5F5F5]' : ''
                  }`}
                  aria-hidden="true"
                />
              </button>
            </h3>

            <div
              id={panelId}
              role="region"
              aria-labelledby={triggerId}
              className="grid transition-[grid-template-rows,opacity] duration-300 ease-[cubic-bezier(0.16,1,0.3,1)]"
              style={{
                gridTemplateRows: isOpen ? '1fr' : '0fr',
                opacity: isOpen ? 1 : 0,
              }}
            >
              <div className="overflow-hidden">
                <div className="pb-5 pl-7 pr-4 text-xs leading-relaxed text-[#858585] sm:text-sm">
                  {item.content}
                </div>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
};
