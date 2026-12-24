import { createContext, useCallback, useContext, useRef, useState, type ReactNode } from "react";
import { Icon } from "../components/Icon";

interface ConfirmOptions {
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  tone?: "default" | "danger" | "heat";
  icon?: string;
}

const DialogContext = createContext<(o: ConfirmOptions) => Promise<boolean>>(async () => false);

/** In-app confirmation sheet (replaces the browser's window.confirm). */
export function DialogProvider({ children }: { children: ReactNode }) {
  const [opts, setOpts] = useState<ConfirmOptions | null>(null);
  const resolver = useRef<(v: boolean) => void>(() => {});

  const confirm = useCallback((o: ConfirmOptions) => {
    setOpts(o);
    return new Promise<boolean>((resolve) => {
      resolver.current = resolve;
    });
  }, []);

  const close = (v: boolean) => {
    setOpts(null);
    resolver.current(v);
  };

  const toneBtn =
    opts?.tone === "danger" ? "bg-open-red-dark text-white" : opts?.tone === "heat" ? "bg-heat-orange text-navy" : "bg-primary text-on-primary";
  const toneIcon =
    opts?.tone === "danger" ? "bg-open-red-soft text-open-red-dark" : opts?.tone === "heat" ? "bg-heat-soft text-on-heat-soft" : "bg-primary-container text-primary";

  return (
    <DialogContext.Provider value={confirm}>
      {children}
      {opts && (
        <div className="fixed inset-0 z-[2000] flex items-end md:items-center justify-center bg-navy/40 backdrop-blur-[2px] p-0 md:p-6" role="dialog" aria-modal="true" aria-labelledby="dlg-title" onClick={() => close(false)}>
          <div className="w-full md:max-w-md bg-surface rounded-t-3xl md:rounded-3xl p-6 pb-8 shadow-2xl animate-[slideUp_.2s_ease-out]" onClick={(e) => e.stopPropagation()}>
            <div className="mx-auto mb-4 h-1.5 w-10 rounded-full bg-outline-variant md:hidden" />
            <div className={`w-12 h-12 rounded-2xl flex items-center justify-center mb-3 ${toneIcon}`}>
              <Icon name={opts.icon || "help"} className="text-[26px]" />
            </div>
            <h2 id="dlg-title" className="font-headline font-semibold text-headline-md text-navy mb-1">{opts.title}</h2>
            <p className="font-body text-body-lg text-on-surface-variant mb-6">{opts.message}</p>
            <div className="flex flex-col-reverse md:flex-row gap-2 md:justify-end">
              <button type="button" onClick={() => close(false)} className="min-h-[48px] px-5 rounded-2xl border border-outline-variant font-label font-semibold text-label-lg text-navy hover:bg-surface-variant">
                {opts.cancelLabel || "Cancel"}
              </button>
              <button type="button" autoFocus onClick={() => close(true)} className={`min-h-[48px] px-5 rounded-2xl font-label font-semibold text-label-lg ${toneBtn}`}>
                {opts.confirmLabel || "Continue"}
              </button>
            </div>
          </div>
        </div>
      )}
    </DialogContext.Provider>
  );
}

export const useConfirm = () => useContext(DialogContext);
