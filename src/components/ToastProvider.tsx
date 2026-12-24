import React, { createContext, useCallback, useContext, useMemo, useRef, useState } from 'react';
import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';

export type ToastVariant = 'success' | 'error' | 'info';

interface ToastItem {
  id: number;
  message: string;
  variant: ToastVariant;
}

interface ToastContextValue {
  showToast: (message: string, variant?: ToastVariant) => void;
  success: (message: string) => void;
  error: (message: string) => void;
  info: (message: string) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

export function useToast(): ToastContextValue {
  const ctx = useContext(ToastContext);
  if (!ctx) {
    return {
      showToast: () => {},
      success: () => {},
      error: () => {},
      info: () => {},
    };
  }
  return ctx;
}

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const idRef = useRef(1);

  const dismiss = useCallback((id: number) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const showToast = useCallback(
    (message: string, variant: ToastVariant = 'info') => {
      const id = idRef.current++;
      setToasts((prev) => [...prev.slice(-3), { id, message, variant }]);
      window.setTimeout(() => {
        dismiss(id);
      }, 3800);
    },
    [dismiss]
  );

  const value = useMemo<ToastContextValue>(
    () => ({
      showToast,
      success: (msg: string) => showToast(msg, 'success'),
      error: (msg: string) => showToast(msg, 'error'),
      info: (msg: string) => showToast(msg, 'info'),
    }),
    [showToast]
  );

  return (
    <ToastContext.Provider value={value}>
      {children}

      {/* Toast Viewport */}
      <div
        aria-live="polite"
        aria-atomic="false"
        className="print:hidden fixed bottom-4 right-4 z-[80] flex flex-col gap-2.5 w-[min(360px,calc(100vw-2rem))] pointer-events-none"
      >
        {toasts.map((t) => {
          const styles =
            t.variant === 'success'
              ? {
                  border: 'border-emerald-200',
                  icon: <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />,
                  label: 'Done',
                  labelColor: 'text-emerald-800',
                }
              : t.variant === 'error'
                ? {
                    border: 'border-red-200',
                    icon: <AlertCircle className="w-4 h-4 text-red-700 shrink-0 mt-0.5" />,
                    label: 'Action failed',
                    labelColor: 'text-red-800',
                  }
                : {
                    border: 'border-amber-200',
                    icon: <Info className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />,
                    label: 'Notice',
                    labelColor: 'text-amber-800',
                  };

          return (
            <div
              key={t.id}
              role={t.variant === 'error' ? 'alert' : 'status'}
              className={`toast-enter pointer-events-auto flex items-start gap-2.5 rounded-xl bg-white border ${styles.border} px-3.5 py-3 shadow-lg`}
            >
              {styles.icon}
              <div className="flex-1 min-w-0">
                <p className={`text-[11px] font-semibold ${styles.labelColor}`}>{styles.label}</p>
                <p className="text-xs text-slate-800 leading-snug mt-0.5">{t.message}</p>
              </div>
              <button
                type="button"
                onClick={() => dismiss(t.id)}
                aria-label="Dismiss notification"
                className="p-0.5 text-zinc-400 hover:text-slate-700 rounded cursor-pointer shrink-0"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}
