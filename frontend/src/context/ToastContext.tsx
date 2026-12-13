import React, { createContext, useCallback, useContext, useState } from 'react';
import { CheckCircle2, AlertCircle, Info, X } from 'lucide-react';

export type ToastTone = 'info' | 'success' | 'error';

interface ToastItem {
  id: number;
  message: string;
  tone: ToastTone;
}

interface ToastContextValue {
  showToast: (message: string, tone?: ToastTone) => void;
  callOrCopyNumber: (number: string, label: string) => void;
  emailOrCopy: (email: string) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

export const ToastProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const showToast = useCallback((message: string, tone: ToastTone = 'info') => {
    const id = Date.now() + Math.floor(Math.random() * 1000);
    setToasts((prev) => [...prev.slice(-2), { id, message, tone }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4000);
  }, []);

  const callOrCopyNumber = useCallback(
    (number: string, label: string) => {
      if (navigator.clipboard?.writeText) {
        navigator.clipboard.writeText(number).catch(() => {});
      }
      try {
        window.open(`tel:${number.replace(/[^\d+]/g, '')}`, '_self');
        showToast(`${label} (${number}) copied — dial if not prompted.`, 'info');
      } catch {
        showToast(`${label} (${number}) copied to clipboard.`, 'info');
      }
    },
    [showToast],
  );

  const emailOrCopy = useCallback(
    (email: string) => {
      if (navigator.clipboard?.writeText) {
        navigator.clipboard.writeText(email).catch(() => {});
      }
      try {
        window.open(`mailto:${email}?subject=CareFlow%20Support%20Request`, '_self');
        showToast(`Email ${email} copied to clipboard.`, 'info');
      } catch {
        showToast(`Email ${email} copied to clipboard.`, 'info');
      }
    },
    [showToast],
  );

  return (
    <ToastContext.Provider value={{ showToast, callOrCopyNumber, emailOrCopy }}>
      {children}
      <div className="pointer-events-none fixed bottom-5 left-1/2 z-[120] flex w-full max-w-md -translate-x-1/2 flex-col gap-2 px-4">
        {toasts.map((t) => (
          <div
            key={t.id}
            role="status"
            className={`pointer-events-auto flex items-center gap-2.5 rounded-xl px-4 py-3 text-sm font-medium text-white shadow-lg transition-all ${
              t.tone === 'success'
                ? 'bg-[#16A34A]'
                : t.tone === 'error'
                  ? 'bg-[#DC2626]'
                  : 'bg-[#1E293B]'
            }`}
          >
            {t.tone === 'success' && <CheckCircle2 className="h-4 w-4 shrink-0" />}
            {t.tone === 'error' && <AlertCircle className="h-4 w-4 shrink-0" />}
            {t.tone === 'info' && <Info className="h-4 w-4 shrink-0" />}
            <span className="flex-1">{t.message}</span>
            <button
              type="button"
              onClick={() => setToasts((prev) => prev.filter((item) => item.id !== t.id))}
              className="rounded p-0.5 text-white/80 hover:bg-white/15 hover:text-white"
              aria-label="Dismiss notification"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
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
