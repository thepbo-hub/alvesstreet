import React, { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';

const LAST_UPDATED = '04 de dezembro de 2026';

const CompanyIdentificationBlock: React.FC = () => (
  <div className="border border-[#202020] bg-[#111111] p-4 text-xs leading-relaxed text-[#858585]">
    <p className="font-semibold tracking-wide text-[#F5F5F5] uppercase">
      Identificação do Controlador / Responsável pelo Site
    </p>
    <ul className="mt-2 space-y-1">
      <li>
        <strong className="text-[#F5F5F5]">Nome da empresa / Razão social:</strong>{' '}
        [PREENCHER: Nome Empresarial ou Nome Fantasia]
      </li>
      <li>
        <strong className="text-[#F5F5F5]">CNPJ ou CPF:</strong>{' '}
        [PREENCHER: 00.000.000/0001-00 ou CPF do responsável]
      </li>
      <li>
        <strong className="text-[#F5F5F5]">E-mail de contato e Encarregado (LGPD):</strong>{' '}
        [PREENCHER: contato@suaempresa.com.br]
      </li>
    </ul>
  </div>
);

const LegalLayout: React.FC<{
  title: string;
  eyebrow: string;
  children: React.ReactNode;
}> = ({ title, eyebrow, children }) => {
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  }, [title]);

  return (
    <div className="min-h-screen bg-[#080808] text-[#F5F5F5]">
      <div className="mx-auto max-w-3xl px-5 py-10 sm:px-8 lg:py-16">
        <Link
          to="/"
          className="inline-flex items-center gap-2 text-xs font-medium tracking-wide text-[#858585] uppercase transition-colors hover:text-[#F5F5F5]"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Voltar ao início</span>
        </Link>

        <header className="mt-6 border-b border-[#202020] pb-6">
          <p className="font-mono-tabular text-xs tracking-widest text-[#858585] uppercase">
            {eyebrow} · Atualizado em {LAST_UPDATED}
          </p>
          <h1 className="font-display mt-2 text-4xl font-bold tracking-tight text-[#F5F5F5] sm:text-5xl">
            {title}
          </h1>
        </header>

        <div className="mt-8 space-y-6 text-sm leading-relaxed text-[#858585]">
          <CompanyIdentificationBlock />
          {children}
        </div>
      </div>
    </div>
  );
};

export const PrivacyPolicyPage: React.FC = () => (
  <LegalLayout eyebrow="LGPD · Lei nº 13.709/2018" title="Política de Privacidade">
    <section className="space-y-2">
      <h2 className="font-display text-2xl font-bold text-[#F5F5F5]">
        1. Quais dados coletamos e por quê
      </h2>
      <p>
        Coletamos apenas os dados estritamente necessários para configurar, produzir e encaminhar seu pedido personalizado pelo WhatsApp da loja:
      </p>
      <ul className="list-disc space-y-1 pl-5">
        <li>Cor, tamanho, quantidade e escolha de estampa personalizada (Sim ou Não) informados por você.</li>
        <li>Nome (informado de forma opcional) para identificação do pedido no atendimento.</li>
        <li>Identificador técnico de sessão gerado no navegador para recuperar seu pedido e manter a escolha da cor sem perda acidental.</li>
      </ul>
    </section>

    <section className="space-y-2">
      <h2 className="font-display text-2xl font-bold text-[#F5F5F5]">
        2. Armazenamento e exclusão de pedidos
      </h2>
      <p>
        Os dados do pedido são vinculados ao código único do atendimento para recuperação de rascunhos e histórico da sessão. Você pode cancelar e excluir definitivamente qualquer pedido a qualquer momento no botão correspondente ou pelo painel &ldquo;Pedidos&rdquo;.
      </p>
    </section>

    <section className="space-y-2">
      <h2 className="font-display text-2xl font-bold text-[#F5F5F5]">
        3. Serviços de terceiros utilizados no site
      </h2>
      <ul className="list-disc space-y-1 pl-5">
        <li>
          <strong className="text-[#F5F5F5]">Hospedagem e entrega da aplicação (Vercel / servidor Node.js):</strong>{' '}
          processamento das requisições HTTP e entrega dos arquivos do site com criptografia HTTPS.
        </li>
        <li>
          <strong className="text-[#F5F5F5]">WhatsApp / Meta (WhatsApp Web e WhatsApp Business Cloud API, quando habilitada):</strong>{' '}
          encaminhamento dos dados do pedido e atendimento comercial direto ao cliente.
        </li>
        <li>
          <strong className="text-[#F5F5F5]">Postimg (i.postimg.cc):</strong>{' '}
          utilizado apenas como repositório alternativo (fallback) de imagens editoriais do catálogo caso os arquivos locais não estejam acessíveis.
        </li>
        <li>
          <strong className="text-[#F5F5F5]">Fontes tipográficas:</strong>{' '}
          hospedadas localmente no próprio pacote do site, sem envio de endereço IP ao Google Fonts.
        </li>
      </ul>
    </section>

    <section className="space-y-2">
      <h2 className="font-display text-2xl font-bold text-[#F5F5F5]">
        4. Canal para direitos do titular (Art. 18 da LGPD)
      </h2>
      <p>
        A qualquer momento você pode solicitar confirmação de tratamento, acesso, correção, revogação de consentimento ou eliminação imediata dos dados do pedido pelos canais abaixo:
      </p>
      <ul className="list-disc space-y-1 pl-5">
        <li>
          Diretamente no botão <strong className="text-[#F5F5F5]">&ldquo;Descartar seleção&rdquo;</strong> (antes da finalização), no botão <strong className="text-[#F5F5F5]">&ldquo;Cancelar e excluir pedido&rdquo;</strong> no resumo ou no painel <strong className="text-[#F5F5F5]">&ldquo;Pedidos&rdquo;</strong>.
        </li>
        <li>
          Por e-mail ao responsável pelo tratamento:{' '}
          <strong className="text-[#F5F5F5]">[PREENCHER: contato@suaempresa.com.br]</strong>.
        </li>
      </ul>
    </section>
  </LegalLayout>
);

export const TermsPage: React.FC = () => (
  <LegalLayout eyebrow="Regras da Loja" title="Termos de Uso">
    <section className="space-y-2">
      <h2 className="font-display text-2xl font-bold text-[#F5F5F5]">
        1. Funcionamento da configuração
      </h2>
      <p>
        Este site permite selecionar a cor da camiseta no catálogo (branca, marrom ou preta), definir tamanho e quantidade, indicar se deseja estampa personalizada (Sim ou Não) e encaminhar o pedido com os dados estruturados para o WhatsApp oficial da loja.
      </p>
    </section>

    <section className="space-y-2">
      <h2 className="font-display text-2xl font-bold text-[#F5F5F5]">
        2. Combinação da estampa personalizada
      </h2>
      <p>
        Quando o cliente opta por estampa personalizada, o alinhamento de arte, posicionamento e demais detalhes técnicos são combinados diretamente no atendimento oficial pelo WhatsApp, devendo o cliente possuir direitos ou autorização de uso sobre eventual arte solicitada.
      </p>
    </section>

    <section className="space-y-2">
      <h2 className="font-display text-2xl font-bold text-[#F5F5F5]">
        3. Caráter informativo de preços, prazos e status
      </h2>
      <p>
        Os valores exibidos, disponibilidade de produção, prazos estimados, horários de atendimento e status do pedido possuem caráter informativo. A confirmação definitiva do pedido, valor de frete e prazo final de entrega ocorre no atendimento oficial pelo WhatsApp.
      </p>
    </section>

    <section className="space-y-2">
      <h2 className="font-display text-2xl font-bold text-[#F5F5F5]">
        4. Variação visual de tela
      </h2>
      <p>
        As fotos da peça em Malha PV Premium servem como referência visual do modelo e da cor. Pequenas variações de tonalidade podem ocorrer conforme calibração do monitor e iluminação.
      </p>
    </section>
  </LegalLayout>
);

export const CookiesPolicyPage: React.FC = () => (
  <LegalLayout eyebrow="Transparência" title="Política de Cookies e Armazenamento">
    <section className="space-y-2">
      <h2 className="font-display text-2xl font-bold text-[#F5F5F5]">
        1. Uso estritamente funcional
      </h2>
      <p>
        Não carregamos scripts de publicidade, pixels de terceiros ou ferramentas de rastreamento sem o seu consentimento prévio. Qualquer recurso opcional de análise só poderá ser ativado após você clicar em &ldquo;Aceitar cookies&rdquo;.
      </p>
    </section>

    <section className="space-y-3">
      <h2 className="font-display text-2xl font-bold text-[#F5F5F5]">
        2. Chaves de armazenamento usadas no navegador
      </h2>
      <div className="overflow-x-auto border border-[#202020]">
        <table className="w-full border-collapse text-left text-xs">
          <thead>
            <tr className="border-b border-[#202020] bg-[#111111] text-[#F5F5F5]">
              <th className="p-3 font-semibold">Identificador</th>
              <th className="p-3 font-semibold">Categoria</th>
              <th className="p-3 font-semibold">Finalidade</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#202020]">
            <tr>
              <td className="font-mono-tabular p-3 text-[#F5F5F5]">
                alves_street_session_id_v1
              </td>
              <td className="p-3">Essencial</td>
              <td className="p-3">
                Associa seu rascunho de pedido e arquivos salvos à sua sessão no navegador.
              </td>
            </tr>
            <tr>
              <td className="font-mono-tabular p-3 text-[#F5F5F5]">
                alves_street_locked_meta_v1
              </td>
              <td className="p-3">Essencial</td>
              <td className="p-3">
                Mantém a cor selecionada travada caso a página seja atualizada.
              </td>
            </tr>
            <tr>
              <td className="font-mono-tabular p-3 text-[#F5F5F5]">
                alves_street_cart_v1
              </td>
              <td className="p-3">Essencial</td>
              <td className="p-3">
                Preserva os itens salvos na sacola local entre visitas.
              </td>
            </tr>
            <tr>
              <td className="font-mono-tabular p-3 text-[#F5F5F5]">
                alves_street_cookie_consent_v1
              </td>
              <td className="p-3">Essencial</td>
              <td className="p-3">
                Registra sua escolha de aceitar ou recusar cookies não essenciais.
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>
  </LegalLayout>
);
