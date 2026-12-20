import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { AlertTriangle } from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';
import { APPLE_EASE } from './motion';
import { useLang } from '../i18n';

/*
 * In-app confirmation dialog that replaces window.confirm().
 * window.confirm() is blocked inside sandboxed iframes and some embedded
 * webviews, which made destructive buttons look "broken" (audit item 3).
 */

interface ConfirmOptions {
  title?: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  danger?: boolean;
}

type ConfirmFn = (opts: ConfirmOptions) => Promise<boolean>;

const ConfirmCtx = createContext<ConfirmFn>(async () => false);

export function useConfirm() {
  return useContext(ConfirmCtx);
}

export function ConfirmProvider({ children }: { children: React.ReactNode }) {
  const { lang } = useLang();
  const [opts, setOpts] = useState<ConfirmOptions | null>(null);
  const resolver = useRef<((v: boolean) => void) | null>(null);

  const confirm = useCallback<ConfirmFn>((o) => {
    setOpts(o);
    return new Promise<boolean>((resolve) => { resolver.current = resolve; });
  }, []);

  const close = (result: boolean) => {
    setOpts(null);
    resolver.current?.(result);
    resolver.current = null;
  };

  useEffect(() => {
    if (!opts) return;
    const h = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close(false);
      if (e.key === 'Enter') close(true);
    };
    document.addEventListener('keydown', h);
    return () => document.removeEventListener('keydown', h);
  }, [opts]);

  const danger = opts?.danger !== false;

  return (
    <ConfirmCtx.Provider value={confirm}>
      {children}
      <AnimatePresence>
      {opts && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4" role="alertdialog" aria-modal="true">
          <motion.div className="absolute inset-0 bg-[#07272a]/55 backdrop-blur-[2px]" onClick={() => close(false)}
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            transition={{ duration: 0.25, ease: APPLE_EASE }} />
          <motion.div className="relative w-full max-w-sm rounded-2xl border border-[#d9e3df] bg-white p-6 shadow-[0_28px_60px_-28px_rgba(53,17,94,.55)]"
            initial={{ opacity: 0, scale: 0.9, y: 48 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.94, y: 32 }}
            transition={{ duration: 0.32, ease: APPLE_EASE }}>
            <div className="flex items-start gap-3">
              <span className={`mt-0.5 grid h-9 w-9 shrink-0 place-items-center rounded-full ${danger ? 'bg-red-50 text-red-600' : 'bg-[#eef4f3] text-[#0b3436]'}`}>
                <AlertTriangle size={17} />
              </span>
              <div className="min-w-0">
                <h3 className="text-[14px] font-extrabold text-lilac-900">
                  {opts.title || (lang === 'bn' ? 'নিশ্চিত করুন' : 'Please confirm')}
                </h3>
                <p className="mt-1 text-[12.5px] leading-relaxed text-lilac-600">{opts.message}</p>
              </div>
            </div>
            <div className="mt-5 flex gap-2">
              <button onClick={() => close(false)}
                className="flex-1 rounded-[14px] border border-[#d9e3df] bg-white py-3 text-[12.5px] font-bold text-[#52666a] transition hover:bg-[#eef4f3]">
                {opts.cancelLabel || (lang === 'bn' ? 'বাতিল' : 'Cancel')}
              </button>
              <button onClick={() => close(true)} autoFocus
                className={`flex-1 rounded-[14px] py-3 text-[12.5px] font-bold text-white transition ${danger ? 'bg-red-600 hover:bg-red-700' : 'bg-[#0b3436] hover:bg-[#087f72]'}`}>
                {opts.confirmLabel || (lang === 'bn' ? 'নিশ্চিত' : 'Confirm')}
              </button>
            </div>
          </motion.div>
        </div>
      )}
      </AnimatePresence>
    </ConfirmCtx.Provider>
  );
}
