import React, { useEffect, useState } from 'react';
import { Download, X } from 'lucide-react';

/* PWA install prompt: shows only when the browser offers install
   (beforeinstallprompt), dismissible for 14 days, plus an iOS
   add-to-home-screen hint. Never blocks the page. */
const DISMISS_KEY = 'ribhlife-install-dismissed-at';
const DISMISS_DAYS = 14;

export default function InstallPrompt() {
  const [deferred, setDeferred] = useState<any>(null);
  const [showIos, setShowIos] = useState(false);
  const [hidden, setHidden] = useState(true);

  useEffect(() => {
    const standalone = window.matchMedia('(display-mode: standalone)').matches
      || (window.navigator as any).standalone === true;
    if (standalone) return;
    const dismissedAt = Number(localStorage.getItem(DISMISS_KEY) || 0);
    if (Date.now() - dismissedAt < DISMISS_DAYS * 86400000) return;
    const onPrompt = (e: Event) => {
      e.preventDefault();
      setDeferred(e);
      setHidden(false);
    };
    window.addEventListener('beforeinstallprompt', onPrompt);
    const isIos = /iphone|ipad|ipod/i.test(window.navigator.userAgent);
    const isSafari = /safari/i.test(window.navigator.userAgent)
      && !/crios|fxios/i.test(window.navigator.userAgent);
    if (isIos && isSafari) { setShowIos(true); setHidden(false); }
    return () => window.removeEventListener('beforeinstallprompt', onPrompt);
  }, []);

  if (hidden || (!deferred && !showIos)) return null;
  const dismiss = () => {
    localStorage.setItem(DISMISS_KEY, String(Date.now()));
    setHidden(true);
  };
  return (
    <div className="fixed inset-x-3 bottom-3 z-[80] mx-auto flex max-w-[440px] items-center gap-3 rounded-3xl border border-[#dce8e6] bg-white p-4 shadow-[0_18px_44px_-18px_rgba(8,63,58,.45)] sm:inset-x-auto sm:right-5 sm:bottom-5"
      role="dialog" aria-label="RibhLife app install">
      <img src="/favicon-v3-192.png" alt="" className="h-11 w-11 shrink-0 rounded-xl object-contain" />
      <div className="min-w-0 flex-1">
        <p className="text-[13.5px] font-extrabold text-[#0b3436]">RibhLife app install করুন</p>
        <p className="text-[12px] font-semibold leading-snug text-[#5b7377]">
          {showIos
            ? 'Safari-র Share button চেপে “Add to Home Screen” বেছে নিন।'
            : 'Home screen থেকে এক tap-এ RibhLife খুলবে।'}
        </p>
      </div>
      {deferred && (
        <button onClick={async () => {
          deferred.prompt();
          const choice = await deferred.userChoice.catch(() => null);
          if (choice?.outcome !== 'accepted') dismiss();
          else setHidden(true);
          setDeferred(null);
        }} className="flex shrink-0 items-center gap-1 rounded-full bg-[#087f72] px-3.5 py-2.5 text-[12.5px] font-extrabold text-white">
          <Download size={14} /> Install
        </button>)}
      <button onClick={dismiss} aria-label="Install prompt বন্ধ করুন"
        className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-[#f4f7f7] text-[#47665a]">
        <X size={16} />
      </button>
    </div>
  );
}
