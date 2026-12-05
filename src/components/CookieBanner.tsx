import React from 'react';
import { Link } from 'react-router-dom';
import { Shield, X } from 'lucide-react';
import { saveCookieConsent } from '../utils/consent';

interface CookieBannerProps {
  open: boolean;
  onDecided: (status: 'accepted' | 'rejected') => void;
  onDismissWithoutSaving?: () => void;
}

export const CookieBanner: React.FC<CookieBannerProps> = ({
  open,
  onDecided,
  onDismissWithoutSaving,
}) => {
  if (!open) return null;

  const handleAccept = () => {
    saveCookieConsent('accepted');
    onDecided('accepted');
  };

  const handleReject = () => {
    saveCookieConsent('rejected');
    onDecided('rejected');
  };

  return (
    <aside
      aria-label="Aviso de cookies e privacidade"
      className="fixed right-4 bottom-4 left-4 z-50 mx-auto max-w-2xl border border-[#383838] bg-[#111111] p-4 text-xs text-[#F5F5F5] shadow-[0_18px_40px_rgba(0,0,0,0.75)] sm:p-5"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-2.5">
          <Shield className="mt-0.5 h-4 w-4 shrink-0 text-[#F5F5F5]" aria-hidden="true" />
          <div className="space-y-1.5">
            <p className="font-semibold tracking-wide text-[#F5F5F5] uppercase">
              Privacidade e Cookies (LGPD)
            </p>
            <p className="leading-relaxed text-[#858585]">
              Utilizamos apenas armazenamento local essencial para manter sua cor selecionada, sacola e sessão do pedido. Recursos opcionais de medição ou rastreamento permanecem desativados e só são carregados caso você aceite.{' '}
              <Link
                to="/cookies"
                className="font-medium text-[#F5F5F5] underline underline-offset-4"
              >
                Ler Política de Cookies
              </Link>
              .
            </p>
          </div>
        </div>

        {onDismissWithoutSaving && (
          <button
            type="button"
            onClick={onDismissWithoutSaving}
            aria-label="Fechar preferências de cookies"
            className="p-1 text-[#858585] hover:text-[#F5F5F5]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        )}
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-end gap-2.5">
        <button
          type="button"
          onClick={handleReject}
          className="min-h-[40px] border border-[#383838] bg-[#080808] px-4 py-2 text-[11px] font-medium tracking-wide text-[#F5F5F5] uppercase transition-colors hover:border-[#858585]"
        >
          Recusar não essenciais
        </button>
        <button
          type="button"
          onClick={handleAccept}
          className="min-h-[40px] border border-[#F5F5F5] bg-[#F5F5F5] px-4 py-2 text-[11px] font-semibold tracking-wide text-[#080808] uppercase transition-colors hover:bg-transparent hover:text-[#F5F5F5]"
        >
          Aceitar cookies
        </button>
      </div>
    </aside>
  );
};
