import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight, Check, Copy, HandCoins, Handshake, Plus, Share2, ShoppingBag,
  Star, Store, TrendingUp, Wallet
} from 'lucide-react';
import { useLang } from '../i18n';
import { api } from '../lib/api';
import { useAuth, useCart, useToast } from '../lib/store';
import { ImageWithFallback } from './ui';
import type { Product } from './ProductCard';

/* Reference design (2026-12-13, Huzaif: "Puro design emon, ager sob bad"):
   clean white page, dark-green hero panel, 3 feature cards, featured
   products as horizontal cards, partner stores rail, mint refer box.
   Own RibhLife green + gold. Cashback % only, never taka. Faceless:
   product photos / icons only, no face/hand anywhere. Affiliate cards
   use only real approved links; pending = "coming soon", no fake link. */

const GREEN = '#07402c';
const GOLD = '#c9a24b';

export function MaroonHero() {
  const { lang } = useLang();
  const bn = lang === 'bn';
  return (
    <section className="container-app mt-3">
      <div className="relative overflow-hidden rounded-2xl px-5 py-6 text-white sm:px-8 sm:py-9"
        style={{ background: 'linear-gradient(115deg,#04281c 0%,#07402c 55%,#0d6b47 100%)' }}>
        {/* decorative chart / coins, faceless */}
        <div aria-hidden className="pointer-events-none absolute -right-8 -top-10 h-44 w-44 rounded-full bg-emerald-300/10" />
        <div aria-hidden className="pointer-events-none absolute bottom-0 right-24 hidden items-end gap-1.5 opacity-70 sm:flex">
          {[26, 40, 34, 56, 72].map((h, i) => (
            <span key={i} className="w-3 rounded-t" style={{ height: h, background: i === 4 ? GOLD : 'rgba(255,255,255,.28)' }} />
          ))}
        </div>
        <TrendingUp aria-hidden className="absolute right-6 top-6 hidden text-[#e7cf8a] sm:block" size={30} />
        <div className="relative max-w-xl">
          <h1 className="text-[22px] font-extrabold leading-tight tracking-tight sm:text-[32px]">
            {bn ? <>স্মার্ট কেনাকাটা, ক্যাশব্যাক %<br />আর একসাথে এগিয়ে চলা</>
                : <>Shop Smart, Earn Cashback %<br />&amp; Grow Together</>}
          </h1>
          <p className="mt-2 max-w-md text-[12.5px] leading-relaxed text-emerald-50/85 sm:text-sm">
            {bn ? 'বাংলাদেশের ই-কমার্স, অ্যাফিলিয়েট রিওয়ার্ড আর রেফারেল প্ল্যাটফর্ম। কেনাকাটা করুন, ক্যাশব্যাক % পান।'
                : 'E-commerce, affiliate rewards, and referral platform in Bangladesh. Shop and earn cashback %.'}
          </p>
          <div className="mt-4 flex flex-wrap gap-2.5">
            <Link to="/store" className="rounded-lg px-4 py-2.5 text-[13px] font-extrabold text-[#04281c] transition hover:brightness-110 active:scale-95"
              style={{ background: `linear-gradient(90deg,${GOLD},#e7cf8a)` }}>
              {bn ? 'আমাদের স্টোরে কিনুন' : 'Shop Our Store'}
            </Link>
            <Link to="/partner-deals" className="rounded-lg bg-white px-4 py-2.5 text-[13px] font-extrabold text-[#07402c] transition hover:bg-emerald-50 active:scale-95">
              {bn ? 'পার্টনার ডিল' : 'Partner Deals'}
            </Link>
          </div>
        </div>
        <ShoppingBag aria-hidden className="absolute bottom-5 right-6 text-white/25" size={54} strokeWidth={1.4} />
      </div>
    </section>
  );
}

/* 3 feature cards under the hero, like the reference */
export function MaroonCategories() {
  const { lang } = useLang();
  const bn = lang === 'bn';
  const cards = [
    { to: '/store', icon: Store, t: bn ? 'সরাসরি স্টোর' : 'Direct Store',
      d: bn ? 'সরাসরি কেনাকাটায় ক্যাশব্যাক % পান' : 'Earn cashback % on direct purchases' },
    { to: '/partner-deals', icon: Handshake, t: bn ? 'পার্টনার ব্র্যান্ড' : 'Partner Brands',
      d: bn ? 'পার্টনার স্টোরে ক্যাশব্যাক %' : 'Cashback % across partner stores' },
    { to: '/referral', icon: Share2, t: bn ? 'রেফার করে আয়' : 'Refer & Earn',
      d: bn ? 'বন্ধুদের কেনাকাটায় রিওয়ার্ড' : "Rewards on friends' spending" },
  ];
  return (
    <section className="container-app mt-3">
      <div className="no-scrollbar -mx-3 flex gap-2.5 overflow-x-auto px-3 pb-1 sm:mx-0 sm:grid sm:grid-cols-3 sm:px-0">
        {cards.map(c => (
          <Link key={c.to} to={c.to}
            className="flex w-[68%] shrink-0 items-start gap-2.5 rounded-xl border border-slate-100 bg-white p-3.5 transition hover:border-emerald-200 hover:shadow-[0_12px_28px_-18px_rgba(7,64,44,.45)] sm:w-auto">
            <c.icon size={22} strokeWidth={1.8} className="mt-0.5 shrink-0 text-[#0a5a3c]" />
            <span className="min-w-0">
              <b className="block text-[13px] font-extrabold text-slate-900">{c.t}</b>
              <span className="mt-0.5 block text-[11px] leading-snug text-slate-500">{c.d}</span>
            </span>
          </Link>
        ))}
      </div>
    </section>
  );
}

function SectionTitle({ title, link, bn }: { title: string; link: string; bn: boolean }) {
  return (
    <div className="mb-3 flex items-center justify-between gap-3">
      <h2 className="text-[16px] font-extrabold tracking-tight text-slate-900 sm:text-[19px]">{title}</h2>
      <Link to={link} className="shrink-0 text-[12px] font-bold text-[#0a5a3c] hover:underline">
        {bn ? 'সব দেখুন' : 'See All'}
      </Link>
    </div>
  );
}

/* All opened affiliate programs. url only where a REAL approved link
   exists; pending programs have url:null and show "coming soon". */
const AFF_TOP = [
  { name: 'FabriLife', logo: '/logos/fabrilife.png', pct: '5%', url: 'https://fabrilife.com/r/LINKERNX10', coupon: 'LINKERNX10' },
  { name: 'eB2b', logo: '/logos/eb2b.png', pct: null, url: 'https://eb2b.ltd/', coupon: null },
  { name: 'EbookSheba', logo: '/logos/ebooksheba.png', pct: '10%', url: 'https://www.ebooksheba.com/r/GVJNGYYF', coupon: null },
  { name: 'W3Space', logo: '/logos/w3space.png', pct: '25%', url: 'https://eportal.w3space.net/aff.php?aff=199', coupon: null },
  { name: 'Brrikkho', logo: '/logos/brrikkho.png', pct: '6–12%', url: null, coupon: null },
  { name: 'CareerKor', logo: '/logos/careerkor.png', pct: '35%', url: null, coupon: null },
  { name: 'inLantern', logo: '/logos/inlantern.png', pct: '40%', url: null, coupon: null },
  { name: 'Axxis', logo: '/logos/axxis.png', pct: '2–6%', url: null, coupon: null },
  { name: 'Shohor', logo: '/logos/shohor.png', pct: '2–10%', url: null, coupon: null },
  { name: 'Instructory', logo: '/logos/instructory.png', pct: '50%', url: null, coupon: null },
] as const;

export function OurAndAffiliate({ products }: { products: Product[] }) {
  const { lang, pick } = useLang();
  const bn = lang === 'bn';
  const cart = useCart();
  const { push } = useToast();
  const money = (n: number) => '৳' + Number(n).toLocaleString(bn ? 'bn-BD' : 'en-US');
  const items = products.slice(0, 4);

  const add = (p: Product) => {
    cart.add({
      productId: p.id, slug: p.slug, name_en: p.name_en, name_bn: p.name_bn,
      price: p.price, image: p.images?.[0] || '', stock: p.stock || 0,
      cashback: p.cashback || 0,
      variant: Object.fromEntries((p.variants || []).map(v => [v.name, v.options[0]])),
    });
    push(bn ? 'কার্টে যোগ হয়েছে' : 'Added to cart');
  };

  return (
    <>
      {/* Featured products — horizontal cards like the reference */}
      <section className="container-app mt-6">
        <SectionTitle bn={bn} link="/store"
          title={bn ? 'আমাদের স্টোরের সেরা পণ্য' : 'Featured Products from Our Store'} />
        <div className="grid grid-cols-1 gap-2.5 min-[480px]:grid-cols-2 lg:grid-cols-4">
          {items.map(p => {
            const pct = p.cashback && p.price > 0 ? Math.round((p.cashback / p.price) * 100) : 0;
            return (
              <div key={p.id} className="flex gap-3 rounded-xl border border-slate-100 bg-white p-3 transition hover:border-emerald-200 hover:shadow-[0_14px_30px_-20px_rgba(7,64,44,.5)]">
                <Link to={`/product/${p.slug}`} className="block h-[76px] w-[76px] shrink-0 overflow-hidden rounded-lg bg-slate-50">
                  <ImageWithFallback src={p.images?.[0]} alt={pick(p, 'name')} className="h-full w-full object-cover" />
                </Link>
                <div className="flex min-w-0 flex-1 flex-col">
                  <Link to={`/product/${p.slug}`} className="line-2 text-[13px] font-bold leading-snug text-slate-900 hover:text-[#0a5a3c]">
                    {pick(p, 'name')}
                  </Link>
                  <b className="mt-0.5 text-[14px] font-extrabold text-slate-900">{money(p.price)}</b>
                  {pct > 0 && (
                    <span className="text-[11px] font-bold text-[#0a5a3c]">
                      {bn ? `${pct}% ক্যাশব্যাক পান` : `Earn ${pct}% Cashback`}
                    </span>
                  )}
                  <span className="mt-auto flex items-center justify-between pt-1.5">
                    {(p.sold ?? 0) > 0
                      ? <span className="flex items-center gap-1 text-[11px] font-bold text-slate-600">
                          <Star size={12} className="fill-[#c9a24b] text-[#c9a24b]" />{p.rating?.toFixed(1)}
                        </span>
                      : <span />}
                    <button type="button" onClick={() => add(p)}
                      className="flex items-center gap-0.5 rounded-md border border-slate-200 px-2.5 py-1 text-[11.5px] font-extrabold text-slate-700 transition hover:border-[#0a5a3c] hover:text-[#0a5a3c] active:scale-95">
                      <Plus size={12} /> {bn ? 'যোগ' : 'Add'}
                    </button>
                  </span>
                </div>
              </div>
            );
          })}
          {!items.length && <p className="col-span-full py-8 text-center text-[12px] font-semibold text-slate-400">{bn ? 'লোড হচ্ছে…' : 'Loading…'}</p>}
        </div>
      </section>

      {/* Top affiliate & partner stores — rail like the reference */}
      <section className="container-app mt-7">
        <SectionTitle bn={bn} link="/partner-deals"
          title={bn ? 'সেরা অ্যাফিলিয়েট ও পার্টনার স্টোর' : 'Top Affiliate & Partner Stores'} />
        <div className="no-scrollbar -mx-3 flex gap-2.5 overflow-x-auto px-3 pb-1 sm:mx-0 sm:grid sm:grid-cols-3 sm:px-0 lg:grid-cols-5">
          {AFF_TOP.map(b => (
            <div key={b.name} className="flex w-[62%] shrink-0 flex-col rounded-xl border border-slate-100 bg-white p-3.5 transition hover:border-emerald-200 hover:shadow-[0_14px_30px_-20px_rgba(7,64,44,.5)] sm:w-auto">
              <span className="flex h-9 items-center">
                <img src={b.logo} alt={`${b.name} logo`} loading="lazy" className="max-h-9 w-auto max-w-[110px] object-contain" />
              </span>
              <b className="mt-2 truncate text-[13.5px] font-extrabold text-slate-900">{b.name}</b>
              <span className="mt-0.5 text-[11.5px] font-bold text-[#0a5a3c]">
                {b.pct ? (bn ? `সর্বোচ্চ ${b.pct} ক্যাশব্যাক` : `Up to ${b.pct} Cashback`)
                       : (bn ? 'নিজের দামে কিনুন' : 'Shop at your price')}
              </span>
              {b.coupon && (
                <span className="mt-1.5 w-fit rounded border border-dashed border-emerald-300 bg-emerald-50 px-1.5 py-px text-[10px] font-extrabold tracking-wide text-[#0a5a3c]">{b.coupon}</span>
              )}
              <span className="min-h-3 flex-1" />
              {b.url ? (
                <a href={b.url} target="_blank" rel="sponsored noopener noreferrer"
                  className="block rounded-lg border border-slate-200 py-2 text-center text-[12px] font-extrabold text-slate-800 transition hover:border-[#0a5a3c] hover:text-[#0a5a3c] active:scale-95">
                  {bn ? 'কিনুন ও আয় করুন' : 'Shop & Earn'}
                </a>
              ) : (
                <span className="block rounded-lg bg-slate-50 py-2 text-center text-[12px] font-extrabold text-slate-400 ring-1 ring-slate-100">
                  {bn ? 'শীঘ্রই আসছে' : 'Coming soon'}
                </span>
              )}
            </div>
          ))}
        </div>
      </section>
    </>
  );
}

/* Mint refer box like the reference — real referral link when signed in,
   no invented earnings amount, cashback/referral shown without taka. */
export function ReferBox() {
  const { lang } = useLang();
  const bn = lang === 'bn';
  const { user } = useAuth();
  const [copied, setCopied] = useState(false);
  const code = (user as any)?.referral_code || (user as any)?.id;
  const link = code ? `ribhlife.com/ref/${code}` : 'ribhlife.com/referral';
  const copy = async () => {
    try { await navigator.clipboard.writeText(`https://${link}`); } catch { /* ignore */ }
    setCopied(true); setTimeout(() => setCopied(false), 1600);
  };
  return (
    <section className="container-app mt-7">
      <div className="rounded-2xl border border-emerald-100 bg-[#eef8f1] p-4 sm:p-5">
        <h2 className="flex items-center gap-2 text-[15px] font-extrabold text-slate-900 sm:text-[17px]">
          <Wallet size={19} className="text-[#0a5a3c]" />
          {bn ? 'রেফার করে ক্যাশব্যাক আয় করুন' : 'Refer & Earn Cashback'}
        </h2>
        <div className="mt-3 flex items-center gap-2 rounded-lg border border-emerald-100 bg-white px-3 py-2.5">
          <span className="min-w-0 flex-1 truncate text-[12.5px] font-medium text-slate-600">
            {bn ? 'আপনার রেফারেল লিংক:' : 'Your Referral Link:'} <b className="text-slate-800">{link}</b>
          </span>
          <button type="button" onClick={copy}
            className="flex shrink-0 items-center gap-1 rounded-md border border-slate-200 px-2.5 py-1.5 text-[11.5px] font-extrabold text-slate-700 transition hover:border-[#0a5a3c] hover:text-[#0a5a3c] active:scale-95">
            {copied ? <Check size={13} /> : <Copy size={13} />} {copied ? (bn ? 'কপি হয়েছে' : 'Copied') : (bn ? 'কপি' : 'Copy')}
          </button>
        </div>
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
          <p className="text-[12.5px] font-bold text-slate-700">
            {bn ? 'বন্ধুরা কিনলেই রিওয়ার্ড আপনার ওয়ালেটে' : 'Rewards land in your wallet when friends shop'}
          </p>
          <Link to="/dashboard/wallet"
            className="rounded-lg border border-emerald-200 bg-white px-3 py-2 text-[12px] font-extrabold text-slate-800 transition hover:border-[#0a5a3c] hover:text-[#0a5a3c]">
            {bn ? 'বিকাশে তুলুন' : 'Withdraw via bKash'}
          </Link>
        </div>
      </div>
    </section>
  );
}

export function EmailUpdate() {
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
    <section className="container-app mt-7">
      <div className="rounded-2xl border border-slate-100 bg-white p-5 sm:flex sm:items-center sm:justify-between sm:gap-6">
        <div>
          <h2 className="text-[16px] font-extrabold text-slate-900">{bn ? 'RibhLife-এর আপডেট পান' : 'Stay Updated with RibhLife'}</h2>
          <p className="mt-1 text-[12.5px] text-slate-500">
            {bn ? 'সর্বশেষ ডিল আর ক্যাশব্যাক % অফার ইনবক্সে পান।' : 'Get the latest deals and cashback % offers in your inbox.'}
          </p>
        </div>
        {done ? (
          <p className="mt-3 rounded-lg bg-emerald-50 px-4 py-2.5 text-[12.5px] font-extrabold text-[#0a5a3c] sm:mt-0">✓ {bn ? 'সাবস্ক্রাইব হয়েছে!' : 'Subscribed!'}</p>
        ) : (
          <form onSubmit={submit} className="mt-3 flex w-full max-w-md gap-2 sm:mt-0">
            <input type="email" required value={email} onChange={e => setEmail(e.target.value)}
              placeholder={bn ? 'ইমেইল ঠিকানা দিন' : 'Enter your email address'} aria-label="Email"
              className="min-w-0 flex-1 rounded-lg border border-slate-200 px-3.5 py-2.5 text-[13px] outline-none placeholder:text-slate-400 focus:border-[#0a5a3c]" />
            <button className="flex shrink-0 items-center gap-1 rounded-lg px-4 py-2.5 text-[13px] font-extrabold text-white transition hover:brightness-125 active:scale-95"
              style={{ background: GREEN }}>
              {bn ? 'সাবস্ক্রাইব' : 'Subscribe'} <ArrowRight size={14} />
            </button>
          </form>
        )}
      </div>
    </section>
  );
}

export function MaroonTrust() {
  const { lang } = useLang();
  const bn = lang === 'bn';
  const items = bn
    ? ['ক্যাশ অন ডেলিভারি', 'সহজ রিটার্ন', 'নিরাপদ পেমেন্ট', 'ক্যাশব্যাক % ওয়ালেটে']
    : ['Cash on Delivery', 'Easy Returns', 'Safe Payment', 'Cashback % in Wallet'];
  return (
    <section className="container-app mt-7">
      <div className="grid grid-cols-2 gap-2.5 rounded-2xl border border-slate-100 bg-white p-4 sm:grid-cols-4">
        {items.map(label => (
          <span key={label} className="flex items-center gap-2 text-[12px] font-bold text-slate-700">
            <HandCoins size={17} className="shrink-0 text-[#a9822e]" /> {label}
          </span>
        ))}
      </div>
    </section>
  );
}
