import React, { useState } from 'react';
import { useLang } from '../i18n';
import { Reveal } from './motion';

/* Affiliate boxes — Daraz-style dense cards. Cashback shown as % only,
   never taka. Only real affiliate links are linked; programs still
   pending approval/KYC show as "Coming Soon" with no invented link. */
const BOXES = [
  { name: 'FabriLife', tint: '#f5f3ff,#ede9fe', name_bn: 'ফ্যাব্রিলাইফ', cat: 'Fashion', cat_bn: 'ফ্যাশন', pct: '5%', pct_bn: null, url: 'https://fabrilife.com', coupon: 'LINKERNX10', color: 'from-violet-600 to-purple-700' },
  { name: 'eB2b', tint: '#ecfdf5,#d1fae5', name_bn: 'ইবিটুবি', cat: 'Reseller Platform', cat_bn: 'রিসেলার প্ল্যাটফর্ম', pct: null, pct_bn: null, url: 'https://eb2b.ltd/', coupon: null, color: 'from-emerald-600 to-teal-700' },
  { name: 'Star Tech', tint: '#f0f9ff,#e0f2fe', name_bn: 'স্টার টেক', cat: 'Electronics & Gadgets', cat_bn: 'ইলেকট্রনিক্স ও গ্যাজেট', pct: '5%', pct_bn: null, url: 'https://www.startech.com.bd/affiliate-program', coupon: null, color: 'from-sky-600 to-blue-700' },
  { name: 'EbookSheba', tint: '#fffbeb,#fef3c7', name_bn: 'ইবুকসেবা', cat: 'Ebooks & Audiobooks', cat_bn: 'ইবুক ও অডিওবুক', pct: '10%', pct_bn: null, url: 'https://www.ebooksheba.com/r/GVJNGYYF', coupon: null, color: 'from-amber-500 to-orange-600' },
  { name: 'W3Space', tint: '#eef2ff,#e0e7ff', name_bn: 'ডব্লিউথ্রিস্পেস', cat: 'Domain & Hosting', cat_bn: 'ডোমেইন ও হোস্টিং', pct: 'Up to 25%', pct_bn: 'সর্বোচ্চ 25%', url: 'https://eportal.w3space.net/aff.php?aff=199', coupon: null, color: 'from-indigo-600 to-blue-800' },
  { name: 'Brrikkho', tint: '#f0fdf4,#dcfce7', name_bn: 'বৃক্ষ', cat: 'Garden & Plants', cat_bn: 'বাগান ও গাছ', pct: '6–12%', pct_bn: null, url: null, coupon: null, color: 'from-green-600 to-emerald-800' },
  { name: 'CareerKor', tint: '#ecfeff,#cffafe', name_bn: 'ক্যারিয়ারকর', cat: 'Jobs & Career', cat_bn: 'চাকরি ও ক্যারিয়ার', pct: '35%', pct_bn: null, url: null, coupon: null, color: 'from-cyan-600 to-sky-800' },
  { name: 'inLantern', tint: '#fff1f2,#ffe4e6', name_bn: 'ইনল্যান্টার্ন', cat: 'Fashion', cat_bn: 'ফ্যাশন', pct: '40%', pct_bn: null, url: null, coupon: null, color: 'from-rose-500 to-pink-700' },
  { name: 'Axxis BD', tint: '#f8fafc,#e2e8f0', name_bn: 'অ্যাক্সিস বিডি', cat: 'Gadgets', cat_bn: 'গ্যাজেট', pct: '2–6%', pct_bn: null, url: null, coupon: null, color: 'from-slate-600 to-slate-800' },
  { name: 'Shohor', tint: '#f7fee7,#ecfccb', name_bn: 'শহর', cat: 'Grocery & Bazaar', cat_bn: 'বাজার ও গ্রোসারি', pct: '2–10%', pct_bn: null, url: null, coupon: null, color: 'from-lime-600 to-green-700' },
  { name: 'Instructory', tint: '#fdf4ff,#fae8ff', name_bn: 'ইনস্ট্রাক্টরি', cat: 'Online Courses', cat_bn: 'অনলাইন কোর্স', pct: '50%', pct_bn: null, url: null, coupon: null, color: 'from-fuchsia-600 to-purple-800' },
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
    <section className="container-app mt-2">
      <div className="dz-section overflow-hidden">
        <div className="aff-head flex items-center justify-between gap-2 px-2.5 py-1.5">
          <h2 className="text-[13px] font-extrabold italic tracking-tight sm:text-base">
            {bn ? 'অ্যাফিলিয়েট অফার' : 'Affiliate Offers'}
          </h2>
          <span className="text-[10px] font-bold opacity-90">{bn ? 'ক্যাশব্যাকসহ কেনাকাটা' : 'Shop with cashback'}</span>
        </div>
        <div className="aff-scroll flex snap-x snap-mandatory gap-2 overflow-x-auto p-2 sm:grid sm:grid-cols-4 sm:overflow-visible lg:grid-cols-6">
          {BOXES.map((b, i) => (
            <Reveal key={b.name} delay={i * 70} className="h-full w-[80%] shrink-0 snap-start sm:w-auto">
              <div className="aff-card group flex h-[104px] items-center gap-2.5 rounded-xl border border-white/60 p-2.5 text-left shadow-sm sm:h-full sm:min-h-[118px] sm:flex-col sm:justify-center sm:gap-0 sm:text-center" style={{ background: `linear-gradient(150deg, ${b.tint})` }}>
                <span className={`aff-icon grid h-9 w-9 place-items-center rounded-xl bg-gradient-to-br ${b.color} text-base font-extrabold text-white shadow-md transition duration-300 group-hover:scale-110`} style={{ animationDelay: `${i * 0.25}s` }}>
                  {b.name[0]}
                </span>
                <div className="flex min-w-0 flex-1 flex-col items-start sm:items-center">
                <span className="mt-0 text-[13px] leading-tight font-extrabold text-forest-900 sm:mt-1.5 sm:text-[12px]">{bn ? b.name_bn : b.name}</span>
                <span className="mt-0.5 hidden text-[9px] leading-tight text-slate-500 sm:block">{bn ? b.cat_bn : b.cat}</span>
                <span className="dz-price aff-pct mt-1 text-[12px] font-extrabold leading-none">
                  {b.pct ? `${bn && b.pct_bn ? b.pct_bn : b.pct} ${bn ? 'ক্যাশব্যাক' : 'Cashback'}` : (bn ? 'নিজের দামে লাভ' : 'Set your own price')}
                </span>
                {b.coupon && (
                  <button onClick={() => copy(b.coupon!)} className="mt-1 rounded border border-dashed border-orange-300 bg-orange-50 px-1.5 py-0.5 text-[9px] font-extrabold tracking-wide text-[#f85606]">
                    {copied ? (bn ? 'কপি হয়েছে' : 'Copied') : b.coupon}
                  </button>
                )}
                {b.url ? (
                  <a href={b.url} target="_blank" rel="sponsored noopener noreferrer"
                    className="mt-1.5 rounded bg-[#f85606] sm:w-full px-2 py-1 text-[11px] font-bold text-white transition hover:bg-[#d94a05] active:scale-[.97]">
                    <span className="block pt-0">{bn ? 'কেনাকাটা করুন' : 'Shop Now'}</span>
                  </a>
                ) : (
                  <span className="mt-1.5 cursor-not-allowed rounded bg-slate-200 sm:w-full px-2 py-1 text-[11px] font-bold text-slate-500">
                    {bn ? 'শীঘ্রই আসছে' : 'Coming Soon'}
                  </span>
                )}
                </div>
              </div>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}
