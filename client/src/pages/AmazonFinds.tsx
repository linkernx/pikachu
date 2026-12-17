import React from 'react';
import { ExternalLink, Sparkles } from 'lucide-react';

/* Amazon Finds (Huzaif 2026-12-17): Pinterest pins land here, and the
   Amazon Associates link lives on this page we own. Generic wording only —
   no copied Amazon price or photo (prices change; Amazon policy). */
export default function AmazonFinds() {
  return (
    <div className="container-app py-8">
      <p className="text-[11px] font-extrabold uppercase tracking-widest text-brand-600">RibhLife Picks</p>
      <h1 className="mt-1 text-2xl font-extrabold text-forest-900 sm:text-3xl">Amazon Finds</h1>
      <p className="mt-2 max-w-2xl text-[14px] leading-relaxed text-slate-600">
        Useful finds for home and kitchen in the USA, hand-picked by RibhLife.
        Tap a pick to see the current details on Amazon.
      </p>
      <p className="mt-3 max-w-2xl rounded-xl bg-amber-50 px-4 py-3 text-[12.5px] font-semibold text-amber-800">
        As an Amazon Associate I earn from qualifying purchases.
      </p>

      <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <article className="rounded-2xl border border-slate-100 bg-white p-5 shadow-card">
          <Sparkles size={22} className="text-brand-600" />
          <h2 className="mt-2 text-[16px] font-extrabold text-forest-900">Kitchen Gadget Pick</h2>
          <p className="mt-1 text-[13px] leading-relaxed text-slate-600">
            A handy kitchen gadget that makes everyday cooking and prep easier —
            a smart little upgrade for a small kitchen.
          </p>
          <a
            href="https://a.co/d/01hBabPV"
            target="_blank"
            rel="nofollow sponsored noopener noreferrer"
            className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-forest-900 px-5 py-2.5 text-sm font-bold text-white"
          >
            View on Amazon <ExternalLink size={14} />
          </a>
        </article>
      </div>

      <p className="mt-6 text-[12px] leading-relaxed text-slate-500">
        Prices and availability on Amazon can change at any time — always check
        the Amazon page before you buy. #ad
      </p>
    </div>
  );
}
