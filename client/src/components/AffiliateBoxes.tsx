import React, { useState } from 'react';
import { useLang } from '../i18n';
import { Reveal } from './motion';

/* Affiliate boxes — Daraz-style dense cards. Cashback shown as % only,
   never taka. Links are official program/home pages until affiliate
   tracking codes arrive; no invented affiliate links. */
const BOXES = [
  { name: 'FabriLife', name_bn: 'ফ্যাব্রিলাইফ', cat: 'Fashion', cat_bn: 'ফ্যাশন', pct: 5, url: 'https://fabrilife.com', coupon: 'LINKERNX10', color: 'from-violet-600 to-purple-700' },
  { name: 'eB2b', name_bn: 'ইবিটুবি', cat: 'Reseller Platform', cat_bn: 'রিসেলার প্ল্যাটফর্ম', pct: null, url: 'https://eb2b.ltd/', coupon: null, color: 'from-emerald-600 to-teal-700' },
  { name: 'Star Tech', name_bn: 'স্টার টেক', cat: 'Electronics & Gadgets', cat_bn: 'ইলেকট্রনিক্স ও গ্যাজেট', pct: 5, url: 'https://www.startech.com.bd/affiliate-program', coupon: null, color: 'from-sky-600 to-blue-700' },
  { name: 'EbookSheba', name_bn: 'ইবুকসেবা', cat: 'Ebooks & Audiobooks', cat_bn: 'ইবুক ও অডিওবুক', pct: 10, url: 'https://www.ebooksheba.com/r/GVJNGYYF', coupon: null, color: 'from-amber-500 to-orange-600' },
] as const;

export default function AffiliateBoxes() {
  const { lang } = useLang();
  const bn = lang === 'bn';
  const [copied, setCopied] = useState(false);
  const copy = async (code: string) => {
    try { await navigator.clipboard.writeText(code); } catch { /* ignore */ }
    setCopied(true); setTimeout(() => setCopied(false), 1600);
  };
  return (
    <section className="container-app mt-10">
      <div className="dz-section overflow-hidden">
        <div className="dz-flash-head flex items-center justify-between gap-2 px-3 py-2.5">
          <h2 className="text-[15px] font-extrabold italic tracking-tight sm:text-lg">
            {bn ? 'অ্যাফিলিয়েট অফার' : 'Affiliate Offers'}
          </h2>
          <span className="text-[11px] font-bold opacity-90">{bn ? 'ক্যাশব্যাকসহ কেনাকাটা' : 'Shop with cashback'}</span>
        </div>
        <div className="grid grid-cols-2 gap-2.5 p-3 lg:grid-cols-4">
          {BOXES.map((b, i) => (
            <Reveal key={b.name} delay={i * 70} className="h-full">
              <div className="group flex h-full flex-col items-center rounded-md border border-slate-100 bg-white p-4 text-center transition duration-300 hover:-translate-y-1 hover:shadow-lift">
                <span className={`grid h-14 w-14 place-items-center rounded-2xl bg-gradient-to-br ${b.color} text-xl font-extrabold text-white transition duration-300 group-hover:scale-110`}>
                  {b.name[0]}
                </span>
                <span className="mt-3 text-[15px] font-extrabold text-forest-900">{bn ? b.name_bn : b.name}</span>
                <span className="mt-0.5 text-[11px] text-slate-500">{bn ? b.cat_bn : b.cat}</span>
                <span className="dz-price mt-2 text-[18px] font-extrabold leading-none">
                  {b.pct ? `${b.pct}% ${bn ? 'ক্যাশব্যাক' : 'Cashback'}` : (bn ? 'নিজের দামে লাভ' : 'Set your own price')}
                </span>
                {b.coupon && (
                  <button onClick={() => copy(b.coupon!)} className="mt-2 rounded border border-dashed border-orange-300 bg-orange-50 px-2.5 py-1 text-[11px] font-extrabold tracking-wide text-[#f85606]">
                    {copied ? (bn ? 'কপি হয়েছে' : 'Copied') : b.coupon}
                  </button>
                )}
                <a href={b.url} target="_blank" rel="sponsored noopener noreferrer"
                  className="mt-3 w-full rounded bg-[#f85606] px-4 py-2 text-[13px] font-bold text-white transition hover:bg-[#d94a05] active:scale-[.97]">
                  <span className="block pt-0">{bn ? 'কেনাকাটা করুন' : 'Shop Now'}</span>
                </a>
              </div>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}
