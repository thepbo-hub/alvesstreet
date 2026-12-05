import React, { useEffect, useRef } from 'react';
import gsap from 'gsap';
import {
  AlertTriangle,
  CheckCircle2,
  Info,
  X,
  XCircle,
} from 'lucide-react';
import { prefersReducedMotion } from '../animations/gsapAnimations';

export type ToastType = 'success' | 'info' | 'warning' | 'error';

export interface ToastData {
  id: string;
  type: ToastType;
  title?: string;
  message: string;
  durationMs?: number;
}

interface ToastProps {
  toast: ToastData;
  onDismiss: (id: string) => void;
}

const TYPE_META: Record<
  ToastType,
  {
    label: string;
    Icon: React.ComponentType<{ className?: string; 'aria-hidden'?: boolean }>;
    borderClass: string;
  }
> = {
  success: {
    label: 'Confirmação',
    Icon: CheckCircle2,
    borderClass: 'border-[#F5F5F5]/45',
  },
  info: {
    label: 'Informação',
    Icon: Info,
    borderClass: 'border-[#383838]',
  },
  warning: {
    label: 'Aviso',
    Icon: AlertTriangle,
    borderClass: 'border-[#F5F5F5]/45',
  },
  error: {
    label: 'Erro',
    Icon: XCircle,
    borderClass: 'border-[#F5F5F5]/70',
  },
};

export const Toast: React.FC<ToastProps> = ({ toast, onDismiss }) => {
  const cardRef = useRef<HTMLDivElement | null>(null);
  const meta = TYPE_META[toast.type];
  const IconComponent = meta.Icon;

  useEffect(() => {
    const el = cardRef.current;
    if (!el || prefersReducedMotion()) return;
    gsap.fromTo(
      el,
      { opacity: 0, y: 14 },
      { opacity: 1, y: 0, duration: 0.24, ease: 'power3.out' }
    );
  }, []);

  const handleClose = () => {
    const el = cardRef.current;
    if (!el || prefersReducedMotion()) {
      onDismiss(toast.id);
      return;
    }
    gsap.to(el, {
      opacity: 0,
      y: 10,
      duration: 0.18,
      ease: 'power2.in',
      onComplete: () => onDismiss(toast.id),
    });
  };

  return (
    <div
      ref={cardRef}
      role={toast.type === 'error' ? 'alert' : 'status'}
      aria-live={toast.type === 'error' ? 'assertive' : 'polite'}
      className={`pointer-events-auto flex items-start gap-3 border bg-[#111111]/95 px-4 py-3.5 text-[#F5F5F5] shadow-xl backdrop-blur-sm ${meta.borderClass}`}
    >
      <IconComponent
        className="mt-0.5 h-4 w-4 shrink-0 text-[#F5F5F5]"
        aria-hidden={true}
      />

      <div className="min-w-0 flex-1 text-xs">
        <p className="font-mono-tabular text-[10px] font-medium tracking-wider text-[#858585] uppercase">
          {toast.title || meta.label}
        </p>
        <p className="mt-0.5 leading-relaxed text-[#F5F5F5]">
          {toast.message}
        </p>
      </div>

      <button
        type="button"
        onClick={handleClose}
        aria-label="Fechar notificação"
        className="inline-flex h-7 w-7 shrink-0 items-center justify-center border border-[#202020] bg-[#080808] text-[#858585] transition-colors hover:border-[#858585] hover:text-[#F5F5F5]"
      >
        <X className="h-3.5 w-3.5" aria-hidden="true" />
      </button>
    </div>
  );
};
