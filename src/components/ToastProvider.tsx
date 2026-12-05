import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react';
import { Toast, type ToastData, type ToastType } from './Toast';

interface NotifyInput {
  type?: ToastType;
  title?: string;
  message: string;
  durationMs?: number;
}

interface ToastContextValue {
  notify: (input: NotifyInput) => string;
  success: (message: string, title?: string) => string;
  info: (message: string, title?: string) => string;
  warning: (message: string, title?: string) => string;
  error: (message: string, title?: string) => string;
  dismiss: (id: string) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

const MAX_VISIBLE_TOASTS = 4;

export const ToastProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const [toasts, setToasts] = useState<ToastData[]>([]);
  const timersRef = useRef<Map<string, number>>(new Map());

  const dismiss = useCallback((id: string) => {
    const timer = timersRef.current.get(id);
    if (timer !== undefined) {
      window.clearTimeout(timer);
      timersRef.current.delete(id);
    }
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const notify = useCallback(
    ({ type = 'info', title, message, durationMs }: NotifyInput): string => {
      const id = `toast_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
      const resolvedDuration =
        durationMs ?? (type === 'error' ? 6000 : 4200);

      setToasts((prev) => {
        const next = [...prev, { id, type, title, message, durationMs: resolvedDuration }];
        return next.slice(-MAX_VISIBLE_TOASTS);
      });

      const timer = window.setTimeout(() => {
        dismiss(id);
      }, resolvedDuration);
      timersRef.current.set(id, timer);

      return id;
    },
    [dismiss]
  );

  useEffect(() => {
    const timers = timersRef.current;
    return () => {
      timers.forEach((timerId) => window.clearTimeout(timerId));
      timers.clear();
    };
  }, []);

  const success = useCallback(
    (message: string, title?: string) =>
      notify({ type: 'success', message, title }),
    [notify]
  );
  const info = useCallback(
    (message: string, title?: string) =>
      notify({ type: 'info', message, title }),
    [notify]
  );
  const warning = useCallback(
    (message: string, title?: string) =>
      notify({ type: 'warning', message, title }),
    [notify]
  );
  const error = useCallback(
    (message: string, title?: string) =>
      notify({ type: 'error', message, title }),
    [notify]
  );

  return (
    <ToastContext.Provider
      value={{ notify, success, info, warning, error, dismiss }}
    >
      {children}
      <div
        aria-label="Notificações"
        className="pointer-events-none fixed right-4 bottom-4 left-4 z-50 flex flex-col gap-2.5 sm:right-6 sm:bottom-6 sm:left-auto sm:w-[360px]"
      >
        {toasts.map((t) => (
          <Toast key={t.id} toast={t} onDismiss={dismiss} />
        ))}
      </div>
    </ToastContext.Provider>
  );
};

export function useToast(): ToastContextValue {
  const ctx = useContext(ToastContext);
  if (!ctx) {
    throw new Error('useToast must be used within ToastProvider');
  }
  return ctx;
}
