import React, { useEffect, useId, useRef } from 'react';
import gsap from 'gsap';
import { AlertTriangle, X } from 'lucide-react';
import { prefersReducedMotion } from '../animations/gsapAnimations';

export interface ModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  children?: React.ReactNode;
  confirmLabel?: string;
  cancelLabel?: string;
  onConfirm?: () => void | Promise<void>;
  confirmDisabled?: boolean;
  isConfirming?: boolean;
  variant?: 'default' | 'danger';
  closeOnEscape?: boolean;
  closeOnBackdrop?: boolean;
  hideFooter?: boolean;
  maxWidthClass?: string;
}

export const Modal: React.FC<ModalProps> = ({
  open,
  onClose,
  title,
  description,
  children,
  confirmLabel = 'Confirmar',
  cancelLabel = 'Cancelar',
  onConfirm,
  confirmDisabled = false,
  isConfirming = false,
  variant = 'default',
  closeOnEscape = true,
  closeOnBackdrop = true,
  hideFooter = false,
  maxWidthClass = 'max-w-md',
}) => {
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const contentRef = useRef<HTMLDivElement | null>(null);
  const openerRef = useRef<HTMLElement | null>(null);
  const titleId = useId();
  const descId = useId();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open) {
      openerRef.current =
        document.activeElement instanceof HTMLElement
          ? document.activeElement
          : null;

      if (!dialog.open) {
        dialog.showModal();
      }

      const content = contentRef.current;
      if (content) {
        if (prefersReducedMotion()) {
          gsap.set(content, { opacity: 1, y: 0, scale: 1 });
        } else {
          gsap.fromTo(
            content,
            { opacity: 0, y: 12, scale: 0.985 },
            {
              opacity: 1,
              y: 0,
              scale: 1,
              duration: 0.22,
              ease: 'power3.out',
            }
          );
        }
      }
    } else if (dialog.open) {
      dialog.close();
      if (openerRef.current && typeof openerRef.current.focus === 'function') {
        openerRef.current.focus();
      }
    }
  }, [open]);

  useEffect(() => {
    return () => {
      const dialog = dialogRef.current;
      if (dialog && dialog.open) {
        dialog.close();
      }
    };
  }, []);

  const handleCancel = (e: React.SyntheticEvent<HTMLDialogElement>) => {
    if (!closeOnEscape || isConfirming) {
      e.preventDefault();
      return;
    }
    e.preventDefault();
    onClose();
  };

  const handleBackdropClick = (e: React.MouseEvent<HTMLDialogElement>) => {
    if (!closeOnBackdrop || isConfirming) return;
    if (e.target === dialogRef.current) {
      onClose();
    }
  };

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      aria-describedby={description ? descId : undefined}
      onCancel={handleCancel}
      onClick={handleBackdropClick}
      className={`m-auto w-[calc(100%-2rem)] ${maxWidthClass} border border-[#202020] bg-[#111111] p-0 text-[#F5F5F5] shadow-2xl backdrop:bg-[#080808]/85`}
    >
      {open && (
        <div ref={contentRef} className="p-6">
          <div className="flex items-start justify-between gap-4 border-b border-[#202020] pb-4">
            <div className="flex items-center gap-2.5">
              {variant === 'danger' && (
                <AlertTriangle
                  className="h-4 w-4 shrink-0 text-[#F5F5F5]"
                  aria-hidden="true"
                />
              )}
              <h2
                id={titleId}
                className="font-display text-2xl font-bold tracking-tight text-[#F5F5F5]"
              >
                {title}
              </h2>
            </div>
            <button
              type="button"
              disabled={isConfirming}
              onClick={onClose}
              aria-label="Fechar janela"
              className="inline-flex h-8 w-8 shrink-0 items-center justify-center border border-[#202020] bg-[#080808] text-[#858585] transition-colors hover:border-[#858585] hover:text-[#F5F5F5] disabled:opacity-50"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          {description && (
            <p
              id={descId}
              className="mt-4 text-xs leading-relaxed text-[#858585]"
            >
              {description}
            </p>
          )}

          {children && <div className="mt-4">{children}</div>}

          {!hideFooter && onConfirm && (
            <div className="mt-6 flex flex-col gap-2.5 sm:flex-row-reverse">
              <button
                type="button"
                disabled={confirmDisabled || isConfirming}
                onClick={() => void onConfirm()}
                className={`min-h-[44px] flex-1 border px-4 py-2.5 text-xs font-semibold tracking-wide uppercase transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${
                  variant === 'danger'
                    ? 'border-[#F5F5F5] bg-[#F5F5F5] text-[#080808] hover:bg-transparent hover:text-[#F5F5F5]'
                    : 'border-[#F5F5F5] bg-[#F5F5F5] text-[#080808] hover:bg-transparent hover:text-[#F5F5F5]'
                }`}
              >
                {isConfirming ? 'Processando...' : confirmLabel}
              </button>
              <button
                type="button"
                disabled={isConfirming}
                onClick={onClose}
                className="min-h-[44px] flex-1 border border-[#202020] bg-[#080808] px-4 py-2.5 text-xs font-medium text-[#858585] transition-colors hover:border-[#858585] hover:text-[#F5F5F5] disabled:opacity-50"
              >
                {cancelLabel}
              </button>
            </div>
          )}
        </div>
      )}
    </dialog>
  );
};
