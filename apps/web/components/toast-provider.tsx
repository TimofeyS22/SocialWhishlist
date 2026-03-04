"use client";

import { createContext, useCallback, useContext, useMemo, useState } from "react";

type ToastKind = "success" | "warning" | "info";

interface ToastAction {
  label: string;
  onClick: () => void;
}

interface ToastEntry {
  id: string;
  text: string;
  kind: ToastKind;
  durationMs: number;
  action?: ToastAction;
}

interface ShowToastInput {
  text: string;
  kind?: ToastKind;
  durationMs?: number;
  action?: ToastAction;
}

interface ToastContextValue {
  showToast: (input: ShowToastInput) => string;
  dismissToast: (id: string) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<ToastEntry[]>([]);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((toast) => toast.id !== id));
  }, []);

  const showToast = useCallback((input: ShowToastInput) => {
    const id = crypto.randomUUID();
    const toast: ToastEntry = {
      id,
      text: input.text,
      kind: input.kind ?? "info",
      durationMs: input.durationMs ?? 4200,
      action: input.action
    };
    setToasts((prev) => [...prev, toast]);
    window.setTimeout(() => {
      dismissToast(id);
    }, toast.durationMs);
    return id;
  }, [dismissToast]);

  const value = useMemo(() => ({ showToast, dismissToast }), [showToast, dismissToast]);

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div className="toast-stack" aria-live="polite" aria-atomic="true">
        {toasts.map((toast) => (
          <div key={toast.id} className={`toast toast-enter toast-${toast.kind}`}>
            <div className="flex items-center justify-between gap-3">
              <p className="text-sm font-medium text-gray-800">{toast.text}</p>
              <div className="flex items-center gap-2">
                {toast.action && (
                  <button
                    type="button"
                    className="btn-secondary toast-action-pulse !px-3 !py-1.5 text-xs"
                    onClick={() => {
                      toast.action?.onClick();
                      dismissToast(toast.id);
                    }}
                  >
                    {toast.action.label}
                  </button>
                )}
                <button
                  type="button"
                  className="text-xs text-gray-500 underline"
                  onClick={() => dismissToast(toast.id)}
                >
                  Закрыть
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) {
    throw new Error("useToast must be used within ToastProvider");
  }
  return ctx;
}
