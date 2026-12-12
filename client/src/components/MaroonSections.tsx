import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight, BookOpen, CheckCircle2, Gift, HandCoins, Headset, Heart, Home, Laptop,
  LayoutGrid, Percent, ShieldCheck, Shirt, ShoppingBag, ShoppingCart, Sparkles, Store,
  Truck, Trophy, UtensilsCrossed, Wallet
} from 'lucide-react';
import { useLang } from '../i18n';
import { useSite } from '../lib/site';
import { api } from '../lib/api';
import { ImageWithFallback } from './ui';
import type { Product } from './ProductCard';
import { isBookProduct } from '../pages/Books';

/* Hubhuo reference homepage sections (2026-12-13).
   Faceless rule: no girl face/hand anywhere — hero uses faceless
   product photos + a shopping-bag composition only.
   Cashback shown as % only, never taka. Affiliate cards use only
   real links already live on the site. */

const GREEN = '#07402c';

export function MaroonHero() {
  const { lang } = useLang();
  const bn = lang === 'bn';
  return (
    <section className="container-app mt-3">
      <div className="relative overflow-hidden rounded-[22px] shadow-[0_24px_50px_-24px_rgba(7,64,44,.55)] ring-1 ring-emerald-900/10"
        style={{ background: 'linear-gradient(100deg,#fbf8ee 0%,#f3ecd4 38%,#e9eecf 62%,#dfe8c8 100%)' }}>
        {/* soft leaves / glow decor */}
        <span aria-hidden className="pointer-events-none absolute -left-10 -top-16 h-48 w-48 rounded-full bg-amber-200/50 blur-3xl" />
        <span aria-hidden className="pointer-events-none absolute -right-8 top-0 h-56 w-56 rounded-full bg-[#07402c]/15 blur-3xl" />
        <span aria-hidden className="pointer-events-none absolute left-[46%] top-3 hidden text-[54px] leading-none opacity-25 lg:block">🌿</span>

        <div className="relative grid items-center gap-2 md:grid-cols-[1.05fr_.95fr]">
          {/* left copy */}
          <div className="px-5 pb-2 pt-6 sm:px-9 sm:py-9">
            <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-3 py-1 text-[10.5px] font-extrabold text-amber-800 ring-1 ring-amber-200">⭐ {bn ? 'বেশি কেনাকাটা, বেশি ক্যাশব্যাক' : 'More Shopping. More Cashback.'}</span>
            <p className="mt-2 text-[34px] font-black leading-none tracking-tight text-[#0a5a3c] sm:text-[58px]">RibhLife<span aria-hidden className="text-[26px] align-top">🍃</span></p>
            <h1 className="mt-1 text-[29px] font-black leading-[1.04] tracking-tight text-[#0a2e22] sm:text-[52px]">
              {bn ? <>স্মার্ট কেনাকাটা,<br />ভালো জীবন</> : <>Shop Smart,<br />Live Better</>}
              <Heart aria-hidden className="mb-5 ml-2 inline text-[#a9822e]" size={30} strokeWidth={2.4} />
            </h1>
            <p className="mt-2 max-w-md text-[13px] font-medium leading-relaxed text-[#3d5a4c] sm:text-[15px]">
              {bn
                ? 'প্রিমিয়াম পণ্য, দারুণ ডিল আর আসল ক্যাশব্যাক % — সব এক জায়গায়!'
                : 'Premium Products, Amazing Deals and Real Cashback % — All in One Place!'}
            </p>
            <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-3">
              <Link to="/store"
                className="inline-flex items-center gap-2 rounded-full px-6 py-3 text-[13.5px] font-extrabold text-white shadow-[0_14px_28px_-12px_rgba(7,64,44,.8)] transition hover:brightness-125 active:scale-95"
                style={{ background: `linear-gradient(90deg,${GREEN},#0d6b47)` }}>
                {bn ? 'কেনাকাটা শুরু করুন' : 'Start Shopping'} <ArrowRight size={16} />
              </Link>
              <Link to="/partner-deals" className="inline-flex items-center gap-2 rounded-full border-2 border-[#0a5a3c]/50 bg-white/60 px-5 py-[10px] text-[13px] font-extrabold text-[#0a5a3c] transition hover:bg-white active:scale-95">
                {bn ? 'ডিল দেখুন' : 'Explore Deals'} <ArrowRight size={15} />
              </Link>
              {[
                { icon: ShoppingCart, en: 'Shop Direct', bn: 'সরাসরি কিনুন', to: '/store' },
                { icon: Gift, en: 'Get Cashback', bn: 'ক্যাশব্যাক নিন', to: '/cashback' },
                { icon: HandCoins, en: 'Save More', bn: 'বেশি সাশ্রয়', to: '/vouchers' },
              ].map((it, i) => (
                <Link key={it.en} to={it.to} className={`group flex flex-col items-center gap-1 text-center ${i > 0 ? 'border-l border-emerald-900/15 pl-5' : ''}`}>
                  <it.icon size={24} strokeWidth={1.9} className="text-[#0a5a3c] transition group-hover:-translate-y-0.5" />
                  <span className="text-[10.5px] font-bold leading-tight text-[#3d5a4c]">{bn ? it.bn : it.en}</span>
                </Link>
              ))}
            </div>
            <div className="mt-6 hidden items-center gap-1.5 md:flex" aria-hidden>
              <span className="h-2 w-2 rounded-full bg-[#0a5a3c]" />
              <span className="h-2 w-2 rounded-full bg-white/80 ring-1 ring-emerald-900/10" />
              <span className="h-2 w-2 rounded-full bg-white/80 ring-1 ring-emerald-900/10" />
            </div>
          </div>

          {/* right: faceless product composition + bag (no face/hand) */}
          <div className="relative mx-auto h-[205px] w-full max-w-[520px] sm:h-[320px] md:h-[360px]">
            <span aria-hidden className="absolute bottom-6 left-1/2 h-[78%] w-[68%] -translate-x-1/2 rounded-t-[999px] bg-gradient-to-b from-[#a9822e]/25 via-amber-200/60 to-transparent" />
            <img src="/products/ladies-hoodie.jpg" alt={bn ? 'লেডিস হুডি' : 'Ladies hoodie'}
              className="absolute bottom-0 left-[4%] h-[86%] w-[46%] rounded-t-[120px] object-cover shadow-[0_24px_44px_-20px_rgba(7,64,44,.65)] ring-4 ring-white/70" />
            <img src="/products/padding-jacket.jpg" alt={bn ? 'প্যাডিং জ্যাকেট' : 'Padding jacket'}
              className="absolute bottom-0 right-[3%] h-[72%] w-[40%] rounded-t-[110px] object-cover shadow-[0_24px_44px_-20px_rgba(7,64,44,.6)] ring-4 ring-white/70" />
            {/* shopping bag */}
            <div className="absolute bottom-3 left-1/2 w-[34%] -translate-x-1/2 rounded-b-2xl rounded-t-md bg-[#f3ecd4] px-2 pb-4 pt-6 text-center shadow-[0_20px_36px_-16px_rgba(7,64,44,.7)] ring-1 ring-emerald-900/10">
              <span aria-hidden className="absolute -top-4 left-1/2 h-8 w-14 -translate-x-1/2 rounded-t-full border-[5px] border-b-0 border-[#a9822e]" />
              <ShoppingBag aria-hidden className="mx-auto text-[#0a5a3c]" size={22} />
              <p className="mt-1 text-[13px] font-black tracking-tight text-[#07402c] sm:text-[16px]">RibhLife</p>
            </div>
            <span className="absolute right-2 top-2 rounded-[18px] rounded-br-sm bg-[#fff3d6] px-3 py-2 text-center shadow-lg ring-1 ring-amber-200 sm:right-4">
              <span className="block text-[10px] font-extrabold leading-tight text-[#3d5a4c]">{bn ? 'ক্যাশব্যাক' : 'Cashback'}</span>
              <span className="block text-[16px] font-black leading-tight text-[#0a5a3c]">{bn ? 'সর্বোচ্চ %' : 'Up to %'} 🎁</span>
            </span>
            <p className="brand-script absolute right-2 top-[74px] max-w-[140px] text-right text-[17px] leading-[1.15] text-[#07402c] drop-shadow-[0_1px_0_rgba(255,255,255,.8)] sm:right-4 sm:top-[86px] sm:text-[22px]">
              Smart Choice<br />for a Better Life ♡
            </p>
            <span className="absolute left-2 top-3 rounded-full bg-white/90 px-2.5 py-1 text-[10px] font-extrabold text-[#0a5a3c] shadow ring-1 ring-amber-100">
              {bn ? 'ক্যাশব্যাক %' : 'Cashback %'}
            </span>
          </div>
        </div>
      </div>
    </section>
  );
}

const CAT_ICONS = [Shirt, Laptop, Home, Sparkles, BookOpen, Trophy, UtensilsCrossed, Gift];
export function MaroonCategories() {
  const { pick, lang } = useLang();
  const site = useSite();
  const cats = (site?.categories || []).slice(0, 8);
  if (!cats.length) return null;
  return (
    <section className="container-app mt-3">
      <div className="no-scrollbar -mx-3 flex gap-2 overflow-x-auto px-3 pb-1 sm:mx-0 sm:grid sm:grid-cols-9 sm:px-0">
        {cats.map((c: any, i: number) => {
          const Icon = CAT_ICONS[i % CAT_ICONS.length];
          return (
            <Link key={c.slug} to={`/category/${c.slug}`}
              className="group flex w-[82px] shrink-0 flex-col items-center gap-1.5 rounded-2xl bg-[#eef6f0] px-2 py-3.5 ring-1 ring-amber-100 transition duration-300 hover:-translate-y-1 hover:bg-[#e6f0e4] hover:shadow-[0_14px_28px_-16px_rgba(7,64,44,.55)] sm:w-auto">
              <Icon size={26} strokeWidth={1.7} className="text-[#0a5a3c] transition group-hover:scale-110" />
              <span className="line-2 text-center text-[10px] font-bold leading-tight text-[#3d5a4c]">{pick(c, 'name')}</span>
            </Link>
          );
        })}
        <Link to="/products"
          className="group flex w-[82px] shrink-0 flex-col items-center gap-1.5 rounded-2xl bg-[#eef6f0] px-2 py-3.5 ring-1 ring-amber-100 transition duration-300 hover:-translate-y-1 hover:bg-[#e6f0e4] sm:w-auto">
          <LayoutGrid size={26} strokeWidth={1.7} className="text-[#0a5a3c] transition group-hover:scale-110" />
          <span className="text-center text-[10px] font-bold leading-tight text-[#3d5a4c]">{lang === 'bn' ? 'সব দেখুন' : 'View All'} →</span>
        </Link>
      </div>
    </section>
  );
}

function PanelHead({ dark, icon: Icon, title, sub, link, viewAll }: any) {
  return (
    <div className="flex items-center gap-2.5 px-4 py-3" style={{ background: dark }}>
      <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-white/15 text-white ring-1 ring-inset ring-white/25"><Icon size={18} /></span>
      <div className="min-w-0 flex-1">
        <h2 className="truncate text-[16px] font-extrabold leading-tight text-white sm:text-[19px]">{title}</h2>
        <p className="truncate text-[10.5px] font-medium text-white/75">{sub}</p>
      </div>
      <Link to={link} className="shrink-0 rounded-full bg-[#f3ecd4] px-3 py-1.5 text-[11px] font-extrabold text-[#07402c] transition hover:bg-white active:scale-95">
        {viewAll} →
      </Link>
    </div>
  );
}

const AFF_TOP = [
  { name: 'FabriLife', logo: '/logos/fabrilife.png', pct: '5%', url: 'https://fabrilife.com', coupon: 'LINKERNX10' },
  { name: 'eB2b', logo: '/logos/eb2b.png', pct: null, url: 'https://eb2b.ltd/', coupon: null },
  { name: 'EbookSheba', logo: '/logos/ebooksheba.png', pct: '10%', url: 'https://www.ebooksheba.com/r/GVJNGYYF', coupon: null },
] as const;

export function OurAndAffiliate({ products }: { products: Product[] }) {
  const { lang, pick } = useLang();
  const bn = lang === 'bn';
  const money = (n: number) => '৳' + Number(n).toLocaleString(bn ? 'bn-BD' : 'en-US');
  const items = products.slice(0, 3);
  return (
    <section className="container-app mt-4">
      <div className="grid gap-3 lg:grid-cols-2">
        {/* Our Products — green panel */}
        <div className="overflow-hidden rounded-[20px] bg-white shadow-[0_18px_40px_-22px_rgba(7,64,44,.55)] ring-1 ring-emerald-900/10">
          <PanelHead dark={`linear-gradient(90deg,${GREEN},#0d6b47)`} icon={Store}
            title={bn ? 'আমাদের স্টোর' : 'Our Store'}
            sub={bn ? 'RibhLife-এর প্রিমিয়াম মানের পণ্য' : 'Premium quality products from RibhLife'}
            link="/store" viewAll={bn ? 'সব দেখুন' : 'View All'} />
          <div className="grid grid-cols-3 gap-2 p-2.5 sm:gap-3 sm:p-3">
            {items.map(p => {
              const off = p.old_price && p.old_price > p.price ? Math.round((1 - p.price / p.old_price) * 100) : 0;
              return (
                <Link key={p.id} to={`/product/${p.slug}`} className="group flex flex-col overflow-hidden rounded-2xl bg-white ring-1 ring-amber-100 transition duration-300 hover:-translate-y-1 hover:shadow-[0_16px_32px_-18px_rgba(7,64,44,.6)]">
                  <span className="relative block aspect-square overflow-hidden bg-emerald-50">
                    <ImageWithFallback src={p.images?.[0]} alt={pick(p, 'name')} className="h-full w-full object-cover transition duration-500 group-hover:scale-105" />
                    {off > 0 && <span className="absolute left-1.5 top-1.5 rounded-md bg-[#b8912f] px-1.5 py-0.5 text-[9.5px] font-extrabold text-white">-{off}%</span>}
                    <Heart aria-hidden size={15} className="absolute right-1.5 top-1.5 text-[#0a5a3c]/70" />
                  </span>
                  <span className="flex flex-1 flex-col p-2">
                    <span className="line-2 min-h-[30px] text-[11px] font-bold leading-snug text-[#0a2e22]">{pick(p, 'name')}</span>
                    <span className="mt-1 flex flex-wrap items-baseline gap-x-1.5">
                      <b className="text-[13px] font-black text-[#0a5a3c]">{money(p.price)}</b>
                      {p.old_price && p.old_price > p.price && <s className="text-[10px] font-semibold text-slate-400">{money(p.old_price)}</s>}
                    </span>
                    <span className="mt-auto pt-2">
                      <span className="flex items-center justify-center gap-1 rounded-lg py-1.5 text-[10.5px] font-extrabold text-white" style={{ background: `linear-gradient(90deg,${GREEN},#0d6b47)` }}>
                        <ShoppingCart size={12} /> {bn ? 'কার্টে যোগ করুন' : 'Add to Cart'}
                      </span>
                    </span>
                  </span>
                </Link>
              );
            })}
            {!items.length && <p className="col-span-3 py-8 text-center text-[12px] font-semibold text-slate-400">{bn ? 'লোড হচ্ছে…' : 'Loading…'}</p>}
          </div>
        </div>

        {/* Affiliate Deals — deep green panel like reference */}
        <div className="overflow-hidden rounded-[20px] bg-white shadow-[0_18px_40px_-22px_rgba(2,44,34,.55)] ring-1 ring-emerald-900/10">
          <PanelHead dark="linear-gradient(90deg,#07402c,#a9822e)" icon={Percent}
            title={bn ? 'অ্যাফিলিয়েট ডিল' : 'Affiliate Deals'}
            sub={bn ? 'পার্টনার স্টোরের সেরা ডিল ও ক্যাশব্যাক %' : 'Best deals from partner stores & cashback %'}
            link="/partner-deals" viewAll={bn ? 'সব দেখুন' : 'View All'} />
          <div className="grid grid-cols-3 gap-2 p-2.5 sm:gap-3 sm:p-3">
            {AFF_TOP.map(b => (
              <div key={b.name} className="flex flex-col items-center rounded-2xl bg-[#f7f3e3] p-2.5 text-center ring-1 ring-amber-100 transition duration-300 hover:-translate-y-1 hover:shadow-[0_16px_32px_-18px_rgba(169,130,46,.55)]">
                <span className="grid h-10 w-full place-items-center overflow-hidden rounded-xl bg-white p-1.5 ring-1 ring-emerald-50">
                  <img src={b.logo} alt={`${b.name} logo`} loading="lazy" className="max-h-full w-auto max-w-full object-contain" />
                </span>
                <b className="mt-2 text-[12px] font-black leading-tight text-[#07402c]">{b.name}</b>
                <span className="mt-1 text-[13px] font-black leading-none text-[#065f46] sm:text-[16px]">
                  {b.pct ? `${bn ? 'সর্বোচ্চ' : 'Up to'} ${b.pct}` : (bn ? 'নিজের দামে' : 'Your Price')}
                </span>
                <span className="mt-0.5 text-[9.5px] font-semibold text-slate-500">{b.pct ? (bn ? 'ক্যাশব্যাক %' : 'Cashback %') : (bn ? 'লাভ আপনার' : 'Profit is yours')}</span>
                {b.coupon && <span className="mt-1.5 rounded-full border border-dashed border-emerald-300 bg-white px-2 py-0.5 text-[9px] font-extrabold tracking-wide text-emerald-700">{b.coupon}</span>}
                <a href={b.url} target="_blank" rel="sponsored noopener noreferrer"
                  className="mt-auto w-full rounded-lg bg-[#a9822e] px-2 py-1.5 text-[10.5px] font-extrabold text-white transition hover:bg-[#07402c] active:scale-95 [margin-top:auto]">
                  <span className="block pt-0">{bn ? `${b.name}-এ কিনুন` : `Shop on ${b.name}`} ↗</span>
                </a>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

export function CashbackBanner({ max = 16 }: { max?: number }) {
  const { lang } = useLang();
  const bn = lang === 'bn';
  const pct = bn ? String(max).replace(/\d/g, d => '০১২৩৪৫৬৭৮৯'[Number(d)]) : String(max);
  const checks = bn
    ? ['কিনুন ও ক্যাশব্যাক নিন', 'রিওয়ার্ড ট্র্যাক করুন', 'সহজে তুলুন']
    : ['Shop & Earn Cashback', 'Track Your Rewards', 'Withdraw Easily'];
  return (
      <div className="relative flex h-full flex-wrap items-center gap-x-5 gap-y-3 overflow-hidden rounded-[20px] px-5 py-5 shadow-[0_18px_40px_-22px_rgba(2,44,34,.6)] ring-1 ring-emerald-900/20 sm:px-6"
        style={{ background: 'linear-gradient(120deg,#04352a,#065f46 60%,#0a7a4b)' }}>
        <span className="relative grid h-16 w-16 shrink-0 place-items-center rounded-2xl text-white shadow-[0_16px_30px_-14px_rgba(7,64,44,.8)]" style={{ background: `linear-gradient(140deg,#0d6b47,${GREEN})` }}>
          <Wallet size={30} strokeWidth={1.8} />
          <span className="absolute -bottom-2 -right-2 grid h-7 w-7 place-items-center rounded-full bg-[#b8912f] text-[13px] font-black text-white ring-2 ring-white">%</span>
          <span aria-hidden className="absolute -left-2 -top-2 text-[16px]">🪙</span>
        </span>
        <div className="min-w-[180px] flex-1">
          <h2 className="text-[22px] font-black leading-tight tracking-tight text-white sm:text-[28px]">
            {bn ? <>প্রতিটি যোগ্য অর্ডারে<br />ক্যাশব্যাক % নিন!</> : <>Get Cashback %<br />on Every Eligible Order!</>}
          </h2>
          <p className="mt-1 text-[11.5px] font-bold text-amber-300">{bn ? `সর্বোচ্চ ${pct}% পর্যন্ত ক্যাশব্যাক` : `Up to ${pct}% cashback`}</p>
        </div>
        <Link to="/cashback" className="inline-flex shrink-0 items-center gap-2 rounded-full bg-gradient-to-r from-amber-300 to-yellow-500 px-5 py-2.5 text-[12.5px] font-extrabold text-[#04352a] shadow transition hover:brightness-110 active:scale-95">
          {bn ? 'আরও জানুন' : 'Learn More'} <ArrowRight size={14} />
        </Link>
        <ul className="shrink-0 space-y-1.5 border-l border-white/15 pl-5">
          {checks.map(c => (
            <li key={c} className="flex items-center gap-1.5 text-[11.5px] font-bold text-emerald-50">
              <CheckCircle2 size={15} className="shrink-0 text-amber-300" /> {c}
            </li>
          ))}
        </ul>
        <span className="absolute right-4 top-4 grid h-16 w-16 place-items-center rounded-full bg-[#fff3d6] text-center shadow-lg ring-4 ring-white/25">
          <span><span className="block text-[9px] font-extrabold leading-none text-[#3d5a4c]">{bn ? 'সর্বোচ্চ' : 'Up to'}</span>
          <span className="block text-[19px] font-black leading-tight text-[#0a5a3c]">{pct}%</span></span>
        </span>
      </div>
  );
}

export function BooksCashback({ max = 16 }: { max?: number }) {
  const { lang, pick } = useLang();
  const bn = lang === 'bn';
  const [books, setBooks] = useState<Product[]>([]);
  useEffect(() => {
    api.get('/api/products?category=books&limit=10')
      .then(d => setBooks(((d.products || d || []) as Product[]).slice(0, 5)))
      .catch(() => setBooks([]));
  }, []);
  return (
    <section className="container-app mt-4">
      <div className="grid gap-3 lg:grid-cols-[1.35fr_1fr]">
        <div className="overflow-hidden rounded-[20px] bg-white shadow-[0_18px_40px_-22px_rgba(7,64,44,.55)] ring-1 ring-emerald-900/10">
          <PanelHead dark={`linear-gradient(90deg,${GREEN},#0d6b47)`} icon={BookOpen}
            title={bn ? 'বইয়ের বিভাগ' : 'Books Section'}
            sub={bn ? 'পড়ুন। শিখুন। বড় হোন।' : 'Read. Learn. Grow.'}
            link="/books" viewAll={bn ? 'সব দেখুন' : 'View All'} />
          <div className="flex gap-3 overflow-x-auto p-3">
            {(books.length ? books : []).map(p => (
              <Link key={p.id} to={`/product/${p.slug}`} className="group w-[104px] shrink-0 sm:w-[128px]">
                <span className="block aspect-[3/4] overflow-hidden rounded-lg bg-emerald-50 ring-1 ring-amber-100">
                  <ImageWithFallback src={p.images?.[0]} alt={pick(p, 'name')} className="h-full w-full object-cover transition duration-500 group-hover:scale-105" />
                </span>
                <span className="line-2 mt-1.5 block text-[10px] font-bold leading-tight text-[#0a2e22]">{pick(p, 'name')}</span>
              </Link>
            ))}
            {books.length > 0 && (
              <Link to="/books" className="flex w-[104px] shrink-0 flex-col items-center justify-center gap-2 rounded-lg bg-[#eef6f0] px-2 text-center ring-1 ring-amber-100 transition hover:bg-[#e6f0e4] sm:w-[128px]">
                <BookOpen size={26} className="text-[#0a5a3c]" />
                <span className="text-[11px] font-extrabold leading-tight text-[#0a5a3c]">{bn ? 'সব বই দেখুন' : 'Browse all books'} →</span>
              </Link>
            )}
            {!books.length && (
              <Link to="/books" className="flex flex-1 items-center justify-center gap-2 py-8 text-[13px] font-extrabold text-[#0a5a3c]">
                <BookOpen size={18} /> {bn ? 'সব বই দেখুন' : 'Browse all books'} →
              </Link>
            )}
          </div>
        </div>

        <CashbackBanner max={max} />
      </div>
    </section>
  );
}

export function NewsletterUmmah() {
  const { lang } = useLang();
  const bn = lang === 'bn';
  return (
    <section className="container-app mt-4">
      <div className="grid gap-3 lg:grid-cols-2">
        <StayUpdated />
        <div className="relative overflow-hidden rounded-[20px] px-6 py-6 shadow-[0_18px_40px_-22px_rgba(7,64,44,.55)] ring-1 ring-amber-100"
          style={{ background: 'linear-gradient(120deg,#fbf6e3,#f3ecd4 60%,#e6efdf)' }}>
          <span aria-hidden className="absolute -bottom-4 left-2 text-[92px] leading-none opacity-90">🕌</span>
          <span aria-hidden className="absolute left-[38%] top-3 text-[20px]">🌙</span>
          <div className="relative ml-auto max-w-[240px] text-right">
            <h2 className="text-[22px] font-black leading-tight tracking-tight text-[#0a2e22] sm:text-[26px]">
              {bn ? <>একসাথে গড়ি<br />ভালো উম্মাহ</> : <>Let&rsquo;s Build<br />a Better Ummah<br />Together</>}
              <Heart aria-hidden className="mb-1 ml-1.5 inline text-[#b8912f]" size={20} fill="currentColor" />
            </h2>
            <Link to="/register" className="mt-4 inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-[12px] font-extrabold text-white shadow transition hover:brightness-125 active:scale-95"
              style={{ background: `linear-gradient(90deg,${GREEN},#0d6b47)` }}>
              {bn ? 'RibhLife কমিউনিটিতে যোগ দিন' : 'Join RibhLife Community'} <ArrowRight size={14} />
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}

function StayUpdated() {
  const { lang } = useLang();
  const bn = lang === 'bn';
  const [email, setEmail] = useState('');
  const [done, setDone] = useState(false);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    try { await api.post('/api/newsletter', { email }); } catch { /* still confirm */ }
    setDone(true);
  };
  return (
    <div className="relative overflow-hidden rounded-[20px] px-6 py-6 shadow-[0_18px_40px_-22px_rgba(7,64,44,.6)] ring-1 ring-emerald-900/20"
      style={{ background: 'linear-gradient(120deg,#04281c,#07402c 60%,#0a5a3c)' }}>
      <h2 className="flex items-center gap-2 text-[19px] font-black text-white">✈️ {bn ? 'RibhLife-এর আপডেট পান' : 'Stay Updated with RibhLife'}</h2>
      <p className="mt-1 max-w-sm text-[12px] font-medium leading-relaxed text-amber-100/85">
        {bn ? 'সর্বশেষ ডিল, ক্যাশব্যাক অফার আর কেনাকাটার টিপস ইনবক্সে পান।' : 'Get the latest deals, cashback offers and shopping tips in your inbox.'}
      </p>
      {done ? (
        <p className="mt-4 rounded-full bg-white px-4 py-2.5 text-[12.5px] font-extrabold text-[#0a5a3c]">✓ {bn ? 'সাবস্ক্রাইব হয়েছে!' : 'Subscribed!'}</p>
      ) : (
        <form onSubmit={submit} className="mt-4 flex max-w-md overflow-hidden rounded-full bg-white p-1 shadow">
          <input type="email" required value={email} onChange={e => setEmail(e.target.value)}
            placeholder={bn ? 'ইমেইল ঠিকানা দিন' : 'Enter your email address'} aria-label="Email"
            className="min-w-0 flex-1 bg-transparent px-4 text-[12.5px] font-medium text-slate-700 outline-none placeholder:text-slate-400" />
          <button className="shrink-0 rounded-full px-5 py-2.5 text-[12.5px] font-extrabold text-white transition hover:brightness-125 active:scale-95"
            style={{ background: 'linear-gradient(90deg,#07402c,#0d6b47)' }}>
            {bn ? 'সাবস্ক্রাইব' : 'Subscribe'} →
          </button>
        </form>
      )}
    </div>
  );
}

export function MaroonTrust() {
  const { lang } = useLang();
  const bn = lang === 'bn';
  const items = [
    { icon: ShieldCheck, en: '100% Secure & Trusted', bn: '১০০% নিরাপদ ও বিশ্বস্ত' },
    { icon: Truck, en: 'Fast & Reliable Delivery', bn: 'দ্রুত ও নির্ভরযোগ্য ডেলিভারি' },
    { icon: Headset, en: 'Dedicated Support', bn: 'নিবেদিত সাপোর্ট' },
    { icon: Heart, en: 'A Better Shopping Experience', bn: 'ভালো কেনাকাটার অভিজ্ঞতা' },
    { icon: Gift, en: 'Exclusive Offers & Rewards', bn: 'এক্সক্লুসিভ অফার ও রিওয়ার্ড' },
  ];
  return (
    <section className="container-app mt-4">
      <div className="grid grid-cols-2 divide-amber-100 rounded-[18px] bg-white py-3 shadow-[0_14px_32px_-20px_rgba(7,64,44,.5)] ring-1 ring-emerald-900/5 sm:grid-cols-5 sm:divide-x">
        {items.map(it => (
          <span key={it.en} className="flex items-center justify-center gap-2 px-2 py-1.5 text-center">
            <it.icon size={22} strokeWidth={1.8} className="shrink-0 text-[#0a5a3c]" />
            <span className="text-left text-[10.5px] font-bold leading-tight text-[#3d5a4c]">{bn ? it.bn : it.en}</span>
          </span>
        ))}
      </div>
    </section>
  );
}

export function BooksAndUmmah({ max = 16 }: { max?: number }) {
  return (<><BooksCashback max={max} /><NewsletterUmmah /></>);
}
