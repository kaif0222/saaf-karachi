import { useEffect } from "react";
import { Icon } from "./Icon";

export interface ToastMessage {
  id: number;
  text: string;
  tone?: "info" | "success" | "error";
}

interface ToastProps {
  toast: ToastMessage | null;
  onDismiss: () => void;
}

export function Toast({ toast, onDismiss }: ToastProps) {
  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(onDismiss, 3400);
    return () => clearTimeout(timer);
  }, [toast, onDismiss]);

  if (!toast) return null;

  const toneClasses =
    toast.tone === "error"
      ? "bg-open-red-dark text-on-open-red-dark"
      : toast.tone === "success"
        ? "bg-primary text-on-primary"
        : "bg-navy text-on-navy";

  const iconName =
    toast.tone === "error" ? "error" : toast.tone === "success" ? "check_circle" : "info";

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-20 md:bottom-6 left-1/2 -translate-x-1/2 z-50 px-4 w-full max-w-md pointer-events-none"
    >
      <div
        className={`pointer-events-auto flex items-center gap-2.5 px-4 py-3 rounded-2xl shadow-lg ${toneClasses}`}
      >
        <Icon name={iconName} className="text-[20px] shrink-0" />
        <p className="font-body text-body-md flex-1">{toast.text}</p>
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dismiss notification"
          className="p-1 opacity-80 hover:opacity-100 rounded-full"
        >
          <Icon name="close" className="text-[18px]" />
        </button>
      </div>
    </div>
  );
}
