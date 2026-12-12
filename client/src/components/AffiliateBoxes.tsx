import React, { useState } from 'react';
import { useLang } from '../i18n';
import { Reveal } from './motion';

/* Affiliate boxes — Daraz-style dense cards. Cashback shown as % only,
   never taka. Only real affiliate links are linked; programs still
   pending approval/KYC show as "Coming Soon" with no invented link. */
const BOXES = [
  { name: 'FabriLife', tint: '#f5f3ff,#ddd6fe', name_bn: 'ফ্যাব্রিলাইফ', cat: 'Fashion', cat_bn: 'ফ্যাশন', pct: '5%', pct_bn: null, url: 'https://fabrilife.com', coupon: 'LINKERNX10', color: 'from-violet-600 to-purple-700' },
  { name: 'eB2b', tint: '#fdf2f8,#fbcfe8', name_bn: 'ইবিটুবি', cat: 'Reseller Platform', cat_bn: 'রিসেলার প্ল্যাটফর্ম', pct: null, pct_bn: null, url: 'https://eb2b.ltd/', coupon: null, color: 'from-pink-500 to-rose-600' },
  { name: 'Star Tech', tint: '#f0f9ff,#bae6fd', name_bn: 'স্টার টেক', cat: 'Electronics & Gadgets', cat_bn: 'ইলেকট্রনিক্স ও গ্যাজেট', pct: '5%', pct_bn: null, url: 'https://www.startech.com.bd/affiliate-program', coupon: null, color: 'from-sky-500 to-blue-600' },
  { name: 'EbookSheba', tint: '#fff7ed,#fed7aa', name_bn: 'ইবুকসেবা', cat: 'Ebooks & Audiobooks', cat_bn: 'ইবুক ও অডিওবুক', pct: '10%', pct_bn: null, url: 'https://www.ebooksheba.com/r/GVJNGYYF', coupon: null, color: 'from-orange-500 to-amber-600' },
  { name: 'W3Space', tint: '#f5f3ff,#ddd6fe', name_bn: 'ডব্লিউথ্রিস্পেস', cat: 'Domain & Hosting', cat_bn: 'ডোমেইন ও হোস্টিং', pct: 'Up to 25%', pct_bn: 'সর্বোচ্চ 25%', url: 'https://eportal.w3space.net/aff.php?aff=199', coupon: null, color: 'from-violet-600 to-purple-700' },
  { name: 'Brrikkho', tint: '#fdf2f8,#fbcfe8', name_bn: 'বৃক্ষ', cat: 'Garden & Plants', cat_bn: 'বাগান ও গাছ', pct: '6–12%', pct_bn: null, url: null, coupon: null, color: 'from-pink-500 to-rose-600' },
  { name: 'CareerKor', tint: '#f0f9ff,#bae6fd', name_bn: 'ক্যারিয়ারকর', cat: 'Jobs & Career', cat_bn: 'চাকরি ও ক্যারিয়ার', pct: '35%', pct_bn: null, url: null, coupon: null, color: 'from-sky-500 to-blue-600' },
  { name: 'inLantern', tint: '#fff7ed,#fed7aa', name_bn: 'ইনল্যান্টার্ন', cat: 'Fashion', cat_bn: 'ফ্যাশন', pct: '40%', pct_bn: null, url: null, coupon: null, color: 'from-orange-500 to-amber-600' },
  { name: 'Axxis BD', tint: '#f5f3ff,#ddd6fe', name_bn: 'অ্যাক্সিস বিডি', cat: 'Gadgets', cat_bn: 'গ্যাজেট', pct: '2–6%', pct_bn: null, url: null, coupon: null, color: 'from-violet-600 to-purple-700' },
  { name: 'Shohor', tint: '#fdf2f8,#fbcfe8', name_bn: 'শহর', cat: 'Grocery & Bazaar', cat_bn: 'বাজার ও গ্রোসারি', pct: '2–10%', pct_bn: null, url: null, coupon: null, color: 'from-pink-500 to-rose-600' },
  { name: 'Instructory', tint: '#f0f9ff,#bae6fd', name_bn: 'ইনস্ট্রাক্টরি', cat: 'Online Courses', cat_bn: 'অনলাইন কোর্স', pct: '50%', pct_bn: null, url: null, coupon: null, color: 'from-sky-500 to-blue-600' },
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
        <div className="grid grid-cols-2 gap-2 p-2 sm:grid-cols-4 lg:grid-cols-6">
          {BOXES.map((b, i) => (
            <Reveal key={b.name} delay={i * 70} className="h-full">
              <div className="aff-card group flex h-full min-h-[112px] flex-col items-center justify-center rounded-2xl border border-white/60 p-2.5 text-center shadow-sm" style={{ background: `linear-gradient(150deg, ${b.tint})` }}>
                <span className={`aff-icon grid h-9 w-9 place-items-center rounded-xl bg-gradient-to-br ${b.color} text-base font-extrabold text-white shadow-md transition duration-300 group-hover:scale-110`} style={{ animationDelay: `${i * 0.25}s` }}>
                  {b.name[0]}
                </span>
                <div className="flex min-w-0 flex-col items-center">
                <span className="mt-1.5 text-[12px] leading-tight font-extrabold text-forest-900">{bn ? b.name_bn : b.name}</span>
                <span className="mt-0.5 text-[9px] leading-tight text-slate-500">{bn ? b.cat_bn : b.cat}</span>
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
                    className="mt-1.5 w-full rounded-full bg-[#f85606] px-2 py-1 text-[11px] font-bold text-white transition hover:bg-[#d94a05] active:scale-[.97]">
                    <span className="block pt-0">{bn ? 'কেনাকাটা করুন' : 'Shop Now'}</span>
                  </a>
                ) : (
                  <span className="mt-1.5 w-full cursor-not-allowed rounded-full bg-slate-200 px-2 py-1 text-[11px] font-bold text-slate-500">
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
