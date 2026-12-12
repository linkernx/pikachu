import React, { useState } from 'react';
import { ChevronDown, Gift, Sparkles } from 'lucide-react';
import { useLang } from '../i18n';
import { Reveal } from './motion';

/* Affiliate boxes — premium Partner Deal panel below the banner.
   Cashback shown as % only, never taka. Only real affiliate links are
   linked; programs still pending approval/KYC show as "Coming Soon"
   with no invented link. */
const BOXES = [
  { name: 'FabriLife', logo: '/logos/fabrilife.png', tint: '#f5f3ff,#ede9fe', name_bn: 'ফ্যাব্রিলাইফ', cat: 'Fashion', cat_bn: 'ফ্যাশন', pct: '5%', pct_bn: null, url: 'https://fabrilife.com', coupon: 'LINKERNX10', color: 'from-violet-600 to-purple-700' },
  { name: 'eB2b', logo: '/logos/eb2b.png', tint: '#fdf2f8,#fce7f3', name_bn: 'ইবিটুবি', cat: 'Reseller Platform', cat_bn: 'রিসেলার প্ল্যাটফর্ম', pct: null, pct_bn: null, url: 'https://eb2b.ltd/', coupon: null, color: 'from-pink-500 to-rose-600' },
  { name: 'Star Tech', logo: '/logos/startech.png', tint: '#f0f9ff,#e0f2fe', name_bn: 'স্টার টেক', cat: 'Electronics & Gadgets', cat_bn: 'ইলেকট্রনিক্স ও গ্যাজেট', pct: '5%', pct_bn: null, url: 'https://www.startech.com.bd/affiliate-program', coupon: null, color: 'from-sky-500 to-blue-600' },
  { name: 'EbookSheba', logo: '/logos/ebooksheba.png', tint: '#fff7ed,#ffedd5', name_bn: 'ইবুকসেবা', cat: 'Ebooks & Audiobooks', cat_bn: 'ইবুক ও অডিওবুক', pct: '10%', pct_bn: null, url: 'https://www.ebooksheba.com/r/GVJNGYYF', coupon: null, color: 'from-orange-500 to-amber-600' },
  { name: 'W3Space', logo: '/logos/w3space.png', tint: '#f5f3ff,#ede9fe', name_bn: 'ডব্লিউথ্রিস্পেস', cat: 'Domain & Hosting', cat_bn: 'ডোমেইন ও হোস্টিং', pct: 'Up to 25%', pct_bn: 'সর্বোচ্চ 25%', url: 'https://eportal.w3space.net/aff.php?aff=199', coupon: null, color: 'from-violet-600 to-purple-700' },
  { name: 'Brrikkho', logo: '/logos/brrikkho.png', tint: '#ecfdf5,#d1fae5', name_bn: 'বৃক্ষ', cat: 'Garden & Plants', cat_bn: 'বাগান ও গাছ', pct: '6–12%', pct_bn: null, url: null, coupon: null, color: 'from-emerald-500 to-green-600' },
  { name: 'CareerKor', logo: '/logos/careerkor.png', tint: '#f0f9ff,#e0f2fe', name_bn: 'ক্যারিয়ারকর', cat: 'Jobs & Career', cat_bn: 'চাকরি ও ক্যারিয়ার', pct: '35%', pct_bn: null, url: null, coupon: null, color: 'from-sky-500 to-blue-600' },
  { name: 'inLantern', logo: '/logos/inlantern.png', tint: '#fff7ed,#ffedd5', name_bn: 'ইনল্যান্টার্ন', cat: 'Fashion', cat_bn: 'ফ্যাশন', pct: '40%', pct_bn: null, url: null, coupon: null, color: 'from-orange-500 to-amber-600' },
  { name: 'Axxis BD', logo: '/logos/axxis.png', tint: '#f5f3ff,#ede9fe', name_bn: 'অ্যাক্সিস বিডি', cat: 'Gadgets', cat_bn: 'গ্যাজেট', pct: '2–6%', pct_bn: null, url: null, coupon: null, color: 'from-violet-600 to-purple-700' },
  { name: 'Shohor', logo: '/logos/shohor.png', tint: '#fdf2f8,#fce7f3', name_bn: 'শহর', cat: 'Grocery & Bazaar', cat_bn: 'বাজার ও গ্রোসারি', pct: '2–10%', pct_bn: null, url: null, coupon: null, color: 'from-pink-500 to-rose-600' },
  { name: 'Instructory', logo: '/logos/instructory.png', tint: '#f0f9ff,#e0f2fe', name_bn: 'ইনস্ট্রাক্টরি', cat: 'Online Courses', cat_bn: 'অনলাইন কোর্স', pct: '50%', pct_bn: null, url: null, coupon: null, color: 'from-sky-500 to-blue-600' },
] as const;

export default function AffiliateBoxes() {
  const { lang } = useLang();
  const bn = lang === 'bn';
  const [copied, setCopied] = useState(false);
  const [open, setOpen] = useState(false);
  const copy = async (code: string) => {
    try { await navigator.clipboard.writeText(code); } catch { /* ignore */ }
    setCopied(true); setTimeout(() => setCopied(false), 1600);
  };
  return (
    <section className="container-app mt-3">
      <div className="aff-panel overflow-hidden rounded-[24px] bg-white shadow-[0_18px_44px_-18px_rgba(2,44,34,.45)] ring-1 ring-emerald-900/10">
        <button type="button" onClick={() => setOpen(o => !o)} aria-expanded={open}
          className="aff-head group relative flex w-full items-center gap-2.5 overflow-hidden px-3.5 py-2.5 text-left transition active:scale-[.995] sm:px-5 sm:py-3">
          {/* decorative premium orbs + gold hairline */}
          <span aria-hidden className="aff-orb pointer-events-none absolute -right-10 -top-14 h-36 w-36 rounded-full bg-amber-300/25 blur-2xl" />
          <span aria-hidden className="aff-orb2 pointer-events-none absolute -bottom-16 left-1/3 h-32 w-32 rounded-full bg-teal-300/20 blur-2xl" />
          <span aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-amber-200/80 to-transparent" />
          <span className="aff-icon relative grid h-10 w-10 shrink-0 place-items-center rounded-full bg-gradient-to-br from-amber-200 via-amber-400 to-yellow-600 text-forest-950 shadow-[0_10px_24px_-8px_rgba(245,158,11,.9)] ring-2 ring-white/50">
            <Gift size={19} strokeWidth={2.2} />
          </span>
          <span className="relative min-w-0 flex-1">
            <span className="flex flex-wrap items-center gap-2">
              <span className="text-[17px] font-extrabold leading-tight tracking-tight text-white sm:text-xl">
                {bn ? 'পার্টনার ডিল' : 'Partner Deal'}
              </span>
              <span className="inline-flex items-center gap-1 rounded-full bg-white/12 px-2 py-0.5 text-[9.5px] font-extrabold uppercase tracking-wider text-amber-100 ring-1 ring-inset ring-white/25 backdrop-blur">
                <Sparkles size={10} /> {bn ? '১১টি স্টোর' : '11 Stores'}
              </span>
            </span>
            <span className="mt-0.5 block text-[11.5px] font-medium leading-snug text-emerald-50/85">
              {bn ? 'পার্টনার স্টোরে কিনলেই ক্যাশব্যাক — সব ডিল দেখতে ট্যাপ করুন' : 'Earn cashback at partner stores — tap to view all deals'}
            </span>
            <span className="mt-1.5 flex items-center">
              <span className="flex -space-x-2">
                {BOXES.slice(0, 6).map(b => (
                  <img key={b.name} src={b.logo} alt="" loading="lazy"
                    className="h-6 w-6 rounded-full bg-white object-contain p-[2px] shadow ring-2 ring-emerald-900/60 transition duration-300 group-hover:-translate-y-0.5" />
                ))}
              </span>
              <span className="ml-2 grid h-6 w-6 place-items-center rounded-full bg-white/15 text-[10px] font-extrabold text-white ring-1 ring-inset ring-white/30 backdrop-blur">+5</span>
            </span>
          </span>
          <span className="relative flex shrink-0 flex-col items-end gap-2">
            <span className="aff-pct rounded-full bg-gradient-to-r from-amber-300 to-yellow-500 px-3 py-1 text-[11px] font-extrabold text-forest-950 shadow-[0_8px_20px_-8px_rgba(245,158,11,.95)]">
              {bn ? 'সর্বোচ্চ 50%' : 'Up to 50%'}
            </span>
            <span className={`grid h-8 w-8 place-items-center rounded-full bg-white/12 text-white ring-1 ring-inset ring-white/25 backdrop-blur transition-transform duration-500 ${open ? 'rotate-180' : ''}`}>
              <ChevronDown size={17} strokeWidth={2.6} />
            </span>
          </span>
        </button>

        <div className="grid transition-[grid-template-rows] duration-500 ease-[cubic-bezier(.22,1,.36,1)]" style={{ gridTemplateRows: open ? '1fr' : '0fr' }}>
          <div className="min-h-0 overflow-hidden">
            <div className="grid grid-cols-3 gap-1.5 bg-gradient-to-b from-emerald-50/80 via-white to-white p-2 sm:grid-cols-4 sm:gap-2 sm:p-2.5 lg:grid-cols-6">
              {BOXES.map((b, i) => (
                <Reveal key={b.name} delay={i * 55} className="h-full">
                  <div className="aff-card group flex h-full min-h-[104px] flex-col items-center rounded-[16px] border border-white p-2 text-center shadow-[0_8px_24px_-14px_rgba(2,44,34,.45)] ring-1 ring-slate-900/5"
                    style={{ background: `linear-gradient(165deg, #ffffff 0%, ${b.tint.split(',')[0]} 55%, ${b.tint.split(',')[1]} 130%)` }}>
                    <span className="aff-icon grid h-8 w-8 shrink-0 place-items-center overflow-hidden rounded-full bg-white p-1 shadow-[0_10px_22px_-10px_rgba(2,44,34,.55)] ring-2 ring-white transition duration-300 group-hover:scale-110"
                      style={{ animationDelay: `${i * 0.28}s` }}>
                      <img src={b.logo} alt={`${b.name} logo`} loading="lazy" className="h-full w-full rounded-full object-contain" />
                    </span>
                    <span className="mt-1 w-full truncate text-[11px] font-extrabold leading-tight text-forest-950">{bn ? b.name_bn : b.name}</span>
                    <span className="mt-0 w-full truncate text-[8.5px] font-medium leading-tight text-slate-500">{bn ? b.cat_bn : b.cat}</span>
                    <span className="mt-0.5 rounded-full bg-white/85 px-1.5 py-0.5 text-[9.5px] font-extrabold leading-none text-[#e04e05] shadow-sm ring-1 ring-orange-100">
                      {b.pct ? `${bn && b.pct_bn ? b.pct_bn : b.pct} ${bn ? 'ক্যাশব্যাক' : 'Cashback'}` : (bn ? 'নিজের দামে লাভ' : 'Set your own price')}
                    </span>
                    {b.coupon && (
                      <button onClick={() => copy(b.coupon!)} className="mt-1 rounded-full border border-dashed border-orange-300 bg-orange-50 px-1.5 py-0 text-[8.5px] leading-4 font-extrabold tracking-wide text-[#e04e05] transition active:scale-95">
                        {copied ? (bn ? 'কপি হয়েছে' : 'Copied') : b.coupon}
                      </button>
                    )}
                    <span className="mt-auto w-full pt-1.5">
                      {b.url ? (
                        <a href={b.url} target="_blank" rel="sponsored noopener noreferrer"
                          className={`block w-full rounded-full bg-gradient-to-r ${b.color} px-2 py-1 text-[10px] font-extrabold text-white shadow-[0_10px_20px_-10px_rgba(2,44,34,.8)] transition hover:brightness-110 active:scale-[.97]`}>
                          {bn ? 'কেনাকাটা করুন' : 'Shop Now'}
                        </a>
                      ) : (
                        <span className="block w-full cursor-not-allowed rounded-full bg-slate-100 px-2 py-1 text-[10px] font-bold text-slate-400 ring-1 ring-inset ring-slate-200/70">
                          {bn ? 'শীঘ্রই আসছে' : 'Coming Soon'}
                        </span>
                      )}
                    </span>
                  </div>
                </Reveal>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
