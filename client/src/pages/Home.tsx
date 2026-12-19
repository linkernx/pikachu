import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight, BadgePercent, Baby, ChefHat, Cpu, Dumbbell, Flower2,
  Home as HomeIcon, LayoutGrid, Link2, PackageCheck, PhoneCall, Search,
  ShieldCheck, Shirt, ShoppingBag, Snowflake, Store, Truck, Users, Wallet
} from 'lucide-react';
import { useLang } from '../i18n';
import { api } from '../lib/api';
import { SectionHead } from '../components/ui';

interface Shop {
  id: number; slug: string; name: string; niche_bn: string; icon: string;
  profit_share_pct: number; product_count: number;
}

/* Home — SaaS Apple style exactly like Huzaif's reference
   (2026-12-19, 16809_0_payc.jpg screen 1): pale-pink hero card,
   "One Network. More Ways to Earn.", Explore Programs / Join as
   Reseller, Explore Our 10 Shops 2-col cards, maroon actions.
   Real shop data from /api/reseller/shops — nothing invented. */

const NICHE_EN: Record<string, string> = {
  'techpulse-bd': 'Gadgets', 'rannaghor-hub': 'Kitchen', 'ghursaj': 'Home Decor',
  'glownext-bd': 'Skincare', 'deshattire': "Women's Fashion", 'urbanthread-bd': "Men's Fashion",
  'chotemoni': 'Kids & Baby', 'carrycraft': 'Bags & Accessories',
  'fitmove-bd': 'Fitness & Sports', 'sheetbazar-bd': 'Winter Fashion',
};
const SHOP_ICON: Record<string, any> = {
  'techpulse-bd': Cpu, 'rannaghor-hub': ChefHat, 'ghursaj': HomeIcon,
  'glownext-bd': Flower2, 'deshattire': Shirt, 'urbanthread-bd': Shirt,
  'chotemoni': Baby, 'carrycraft': ShoppingBag, 'fitmove-bd': Dumbbell,
  'sheetbazar-bd': Snowflake,
};
const TILE = ['bg-orange-50 text-orange-700', 'bg-amber-50 text-amber-700', 'bg-emerald-50 text-emerald-700',
  'bg-pink-50 text-pink-700', 'bg-orange-50 text-orange-700', 'bg-sky-50 text-sky-700',
  'bg-teal-50 text-teal-700', 'bg-amber-50 text-amber-700', 'bg-indigo-50 text-indigo-700', 'bg-cyan-50 text-cyan-700'];
const nicheEn = (s: Shop) => NICHE_EN[s.slug] || s.niche_bn;

export default function Home() {
  const { lang } = useLang();
  const bn = lang === 'bn';
  const [shops, setShops] = useState<Shop[]>([]);
  const [shopQ, setShopQ] = useState('');
  const [niche, setNiche] = useState('all');

  useEffect(() => {
    api.get('/api/reseller/shops').then(r => setShops(r.shops || [])).catch(() => setShops([]));
  }, []);

  const niches = useMemo(() => ['all', ...Array.from(new Set(shops.map(nicheEn)))], [shops]);
  const visibleShops = shops.filter(s =>
    (niche === 'all' || nicheEn(s) === niche) &&
    (!shopQ.trim() || `${s.name} ${nicheEn(s)} ${s.niche_bn}`.toLowerCase().includes(shopQ.trim().toLowerCase())));
  const totalProducts = shops.reduce((a, x) => a + (x.product_count || 0), 0);
  const share = shops[0]?.profit_share_pct ?? 60;

  const steps = bn ? [
    { title: 'ফ্রি যোগ দিন', desc: 'সহজে অ্যাকাউন্ট খুলুন' },
    { title: 'শপ বেছে নিন', desc: '১০টি শপ থেকে পছন্দ করুন' },
    { title: 'লিংক শেয়ার করুন', desc: 'নিজের লিংক ও কুপন পোস্ট করুন' },
    { title: 'ডেলিভারিতে আয় করুন', desc: 'ডেলিভারি নিশ্চিত হলে টাকা পাবেন' },
  ] : [
    { title: 'Join Free', desc: 'Quick registration' },
    { title: 'Choose Shop', desc: 'Select from 10 shops' },
    { title: 'Share Link', desc: 'Post tracking link & coupon' },
    { title: 'Earn on Delivery', desc: 'Get paid on confirmed delivery' },
  ];

  return (
    <div className="pb-8">
      {/* ---------- premium hero ---------- */}
      <section className="container-app pt-3 sm:pt-7">
        <div className="premium-hero rl-in px-5 pb-6 pt-7 sm:px-10 sm:py-12">
          <span aria-hidden className="premium-orb right-[8%] top-8 h-24 w-24 bg-[#ff7a59]/20 blur-xl" />
          <span aria-hidden className="premium-orb bottom-10 left-[42%] h-16 w-16 bg-[#f2a03d]/20 blur-lg" style={{animationDelay:'-3s'}} />
          <div className="relative z-10 grid items-center gap-7 lg:grid-cols-[1.08fr_.92fr]">
            <div>
              <span className="inline-flex items-center gap-2 rounded-full bg-white/75 px-3 py-1.5 text-[11px] font-extrabold uppercase tracking-[.14em] text-[#f96302] shadow-sm ring-1 ring-white">
                <span className="rl-dot h-2 w-2 rounded-full bg-emerald-500" /> Bangladesh Reseller Network
              </span>
              <h1 className="mt-4 text-[42px] font-black leading-[.98] tracking-[-.045em] text-[#0b1e3a] sm:text-[68px]">
                {bn ? <>এক Network।<br /><span className="premium-grad-text">আয়ের আরো পথ।</span></> : <>One Network.<br /><span className="premium-grad-text">More Ways<br />to Earn.</span></>}
              </h1>
              <p className="mt-4 max-w-xl text-[14.5px] font-medium leading-relaxed text-[#33475f] sm:text-[17px]">
                {bn ? 'পণ্য খুঁজুন, নিজের লিংক শেয়ার করুন, ডেলিভারি হওয়া অর্ডারে কমিশন আয় করুন। কেনাকাটায় % ক্যাশব্যাকও ওয়ালেটে জমবে।'
                    : 'Discover products, share your link, earn commission on delivered orders. Cashback in percent on your shopping too.'}
              </p>
              <div className="mt-6 grid grid-cols-2 gap-2.5 sm:flex sm:flex-wrap">
                <Link to="/register" className="saas-btn premium-shine inline-flex items-center gap-2 rounded-full bg-[#f96302] px-4 py-3.5 text-[13px] sm:px-6 sm:text-[14px] font-extrabold text-white shadow-[0_18px_34px_-16px_rgba(249,99,2,.9)] hover:bg-[#d94f00]">
                  Get started <ArrowRight size={16} />
                </Link>
                <Link to="/reseller" className="saas-btn inline-flex items-center gap-2 rounded-full bg-white/85 px-4 py-3.5 text-[13px] sm:px-6 sm:text-[14px] font-extrabold text-[#0b1e3a] ring-1 ring-white hover:text-[#f96302]">
                  Explore Programs
                </Link>
              </div>
              <dl className="mt-7 grid max-w-md grid-cols-3 divide-x divide-[#f96302]/10">
                {[
                  {v:shops.length||10,l:'Shops',f:(n:number)=>String(Math.round(n))},
                  {v:totalProducts,l:'Products',f:(n:number)=>totalProducts?Math.round(n).toLocaleString(bn?'bn-BD':'en-US'):'—'},
                  {v:share,l:'Net Profit share',f:(n:number)=>`${Math.round(n)}%`},
                ].map((x,i)=>(
                  <div key={x.l} className={i?'pl-4':'pr-4'}>
                    <dd className="text-[24px] font-black tracking-tight text-[#0b1e3a] sm:text-[30px]">{x.f(x.v)}</dd>
                    <dt className="text-[10.5px] font-bold uppercase tracking-wide text-[#5b6b7f]">{x.l}</dt>
                  </div>
                ))}
              </dl>
              <div className="mt-5 flex flex-wrap gap-x-5 gap-y-2 text-[12px] font-bold text-[#33475f]">
                <span className="flex items-center gap-1.5"><Truck size={15} className="text-[#f96302]" />{bn?'সারাদেশে COD ডেলিভারি':'COD delivery nationwide'}</span>
                <span className="flex items-center gap-1.5"><ShieldCheck size={15} className="text-[#f96302]" />{bn?'Delivered হলেই commission':'Commission only on delivery'}</span>
              </div>
            </div>

            {/* floating glass dashboard — real network numbers */}
            <div className="relative mx-auto w-full max-w-[430px]">
              <div className="premium-glass premium-float relative z-10 rounded-[28px] p-5">
                <div className="flex items-center justify-between">
                  <div><p className="text-[11px] font-extrabold uppercase tracking-[.14em] text-[#7a8799]">Reseller Dashboard</p>
                  <p className="mt-1 text-[20px] font-black tracking-tight">Your earning network</p></div>
                  <span className="grid h-11 w-11 place-items-center rounded-2xl bg-[#f96302] text-white shadow-lg"><Wallet size={20}/></span>
                </div>
                <div className="mt-5 flex h-28 items-end gap-2 rounded-3xl bg-gradient-to-b from-[#fff4ec] to-white p-4 ring-1 ring-[#f3d9d7]">
                  {[34,52,44,68,58,84,100].map((h,i)=>(
                    <span key={i} className="premium-bar flex-1 rounded-t-xl bg-gradient-to-t from-[#d94f00] via-[#ff7a1a] to-[#f2a03d]" style={{height:`${h}%`,'--d':`${i*90}ms`} as React.CSSProperties} />
                  ))}
                </div>
                <div className="mt-4 space-y-2.5">
                  {(shops.slice(0,3).length?shops.slice(0,3):[]).map((sh,i)=>{const Icon=SHOP_ICON[sh.slug]||Store;return(
                    <Link key={sh.id} to={`/reseller/${sh.slug}`} className="flex items-center gap-3 rounded-2xl bg-white/80 p-3 ring-1 ring-[#e8edf3] transition hover:-translate-y-0.5 hover:shadow-lg">
                      <span className={`grid h-10 w-10 place-items-center rounded-xl ${TILE[i%TILE.length]}`}><Icon size={18}/></span>
                      <span className="min-w-0 flex-1"><b className="block truncate text-[13.5px]">{sh.name}</b><span className="text-[11px] font-semibold text-[#7a8799]">{sh.product_count.toLocaleString()} items · {nicheEn(sh)}</span></span>
                      <b className="rounded-full bg-[#ffe8d9] px-2.5 py-1 text-[11px] text-[#f96302]">{sh.profit_share_pct}%</b>
                    </Link>)})}
                  {!shops.length && <div className="skeleton h-[150px] rounded-3xl" />}
                </div>
              </div>
              <span className="premium-glass premium-chip-float absolute -left-2 -top-4 z-20 flex items-center gap-2 rounded-full px-3.5 py-2 text-[11.5px] font-extrabold text-[#f96302]"><BadgePercent size={15}/>{share}% Net Profit</span>
              <span className="premium-glass premium-chip-float absolute -bottom-4 right-2 z-20 flex items-center gap-2 rounded-full px-3.5 py-2 text-[11.5px] font-extrabold text-[#0b1e3a]" style={{animationDelay:'-2.4s'}}><PackageCheck size={15} className="text-emerald-600"/>Paid on delivery</span>
            </div>
          </div>
        </div>
        {shops.length>0 && (
          <div aria-hidden className="mt-5 overflow-hidden [mask-image:linear-gradient(90deg,transparent,#000_12%,#000_88%,transparent)]">
            <div className="premium-marquee gap-8 pr-8">
              {[...shops,...shops].map((sh,i)=><span key={i} className="flex shrink-0 items-center gap-2 text-[13px] font-extrabold tracking-tight text-[#7a8799]"><span className="h-1.5 w-1.5 rounded-full bg-[#e4572e]"/>{sh.name}</span>)}
            </div>
          </div>
        )}
      </section>


      {/* ---------- audience paths (network homepage pattern) ---------- */}
      <section className="container-app mt-6 sm:mt-8">
        <div className="grid gap-3 md:grid-cols-3">
          {[
            {icon:Users,to:'/register',t:bn?'Reseller-দের জন্য':'For Resellers',d:bn?'এক account-এ সব shop-এর tracking link ও coupon, delivered order-এ commission।':'One account for every shop link and coupon, commission on delivered orders.',cta:bn?'Join Free':'Join Free'},
            {icon:Store,to:'/reseller',t:bn?'Shop ও Brand-এর জন্য':'For Shops & Brands',d:bn?'আলাদা shop directory, product, order management আর payout হিসাব এক জায়গায়।':'Separate shop directory, products, order management and payout tracking in one place.',cta:bn?'Shop Directory':'Shop Directory'},
            {icon:BadgePercent,to:'/cashback',t:bn?'Customer-দের জন্য':'For Customers',d:bn?'কেনাকাটায় % ক্যাশব্যাক ওয়ালেটে জমবে। ক্যাশব্যাক নেটওয়ার্কের ৪০% অংশের বেশি নয়, রিসেলারের ৬০% কমিশন একই থাকবে।':'Cashback in percent in your wallet, capped at the network 40% share. Reseller commission stays 60%.',cta:bn?'ক্যাশব্যাক দেখুন':'See Cashback'},
          ].map((x,i)=>(
            <Link key={x.t} to={x.to} className="card awin-audience rl-in group block p-5" style={{'--d':`${i*90}ms`} as React.CSSProperties}>
              <span className="grid h-11 w-11 place-items-center rounded-[10px] bg-[#fff4ec] text-[#f96302]"><x.icon size={20}/></span>
              <h3 className="mt-3 text-[16px] font-extrabold tracking-tight text-[#0b1e3a]">{x.t}</h3>
              <p className="mt-1 text-[12.5px] leading-relaxed text-[#5b6b7f]">{x.d}</p>
              <span className="mt-3 flex items-center gap-1 text-[12.5px] font-extrabold text-[#f96302]">{x.cta}<ArrowRight size={13} className="transition-transform duration-300 group-hover:translate-x-1"/></span>
            </Link>
          ))}
        </div>
      </section>

      {/* ---------- explore our 10 shops (reference screen 1) ---------- */}
      <section className="container-app mt-8 sm:mt-12">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="text-[26px] font-black tracking-[-.03em] text-[#0b1e3a] sm:text-[34px]">
              {bn ? 'আমাদের ১০টি শপ দেখুন' : 'Explore Our 10 Shops'}
            </h2>
            <p className="mt-0.5 text-[12.5px] font-medium text-[#5b6b7f]">
              {bn ? 'বিশ্বস্ত নিজস্ব শপ' : 'Trusted Internal Shops'}
            </p>
          </div>
          <div className="relative w-full sm:w-64">
            <Search size={15} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[#7a8799]" />
            <input value={shopQ} onChange={e => setShopQ(e.target.value)}
              placeholder={bn ? 'Shop খুঁজুন…' : 'Search shops…'} aria-label={bn ? 'Shop খুঁজুন' : 'Search shops'}
              className="w-full rounded-full border border-[#e3e8ef] bg-white py-2.5 pl-10 pr-4 text-[13px] font-medium outline-none transition focus:border-[#f96302] focus:ring-4 focus:ring-[#f96302]/10" />
          </div>
        </div>

        <div className="no-scrollbar -mx-4 mt-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:px-0">
          {niches.map(n => (
            <button key={n} onClick={() => setNiche(n)}
              className={`saas-pill shrink-0 rounded-full px-4 py-2 text-[12.5px] font-bold ${
                niche === n ? 'bg-[#f96302] text-white shadow-[0_10px_20px_-12px_rgba(249,99,2,.8)]'
                            : 'border border-[#e3e8ef] bg-white text-[#33475f] hover:border-[#ffc9a8] hover:text-[#f96302]'}`}>
              {n === 'all' ? (bn ? 'সব প্রোগ্রাম' : 'All Programs') : n}
            </button>
          ))}
        </div>

        {!shops.length ? (
          <div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
            {Array.from({ length: 8 }).map((_, i) => <div key={i} className="skeleton h-[118px] rounded-2xl" />)}
          </div>
        ) : !visibleShops.length ? (
          <div className="card mt-4 p-8 text-center text-sm font-semibold text-[#5b6b7f]">
            {bn ? 'এই নামে কোনো shop নেই।' : 'No shop matches that search.'}
          </div>
        ) : (
          <div className="mt-4 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
            {visibleShops.map((s, i) => {
              const Icon = SHOP_ICON[s.slug] || Store;
              return (
                <Link key={s.id} to={`/reseller/${s.slug}`}
                  className="card premium-shop premium-shine rl-in group block p-4" style={{ '--d': `${i * 65}ms` } as React.CSSProperties}>
                  <span className={`grid h-10 w-10 place-items-center rounded-[10px] ${TILE[i % TILE.length]}`}>
                    <Icon size={19} strokeWidth={1.9} />
                  </span>
                  <h3 className="mt-3 truncate text-[14.5px] font-extrabold tracking-tight text-[#0b1e3a]">{s.name}</h3>
                  <p className="truncate text-[11.5px] font-medium text-[#5b6b7f]">{nicheEn(s)}</p>
                  <p className="mt-2 flex flex-wrap items-center gap-1.5">
                    <span className="rounded-md bg-[#ffe8d9] px-1.5 py-0.5 text-[10.5px] font-extrabold text-[#f96302]">
                      Up to {s.profit_share_pct}% of Net Profit
                    </span>
                    <span className="text-[10.5px] font-semibold text-[#7a8799]">
                      {s.product_count.toLocaleString(bn ? 'bn-BD' : 'en-US')} {bn ? 'Items' : 'Items'}
                    </span>
                  </p>
                  <span className="mt-2.5 flex items-center gap-1 text-[12.5px] font-extrabold text-[#f96302]">
                    {bn ? 'শপ দেখুন' : 'View Shop'}
                    <ArrowRight size={13} className="transition-transform duration-300 group-hover:translate-x-1" />
                  </span>
                </Link>
              );
            })}
          </div>
        )}
      </section>

      {/* ---------- how it works (reference screen 3 timeline) ---------- */}
      <section className="container-app mt-10 sm:mt-14">
        <SectionHead title={bn ? 'কীভাবে কাজ করে' : 'How It Works'} link="/reseller" />
        <div className="premium-dark rl-in p-5 sm:p-8">
          <ol className="grid gap-x-8 gap-y-5 sm:grid-cols-2 lg:grid-cols-4">
            {steps.map((s, i) => (
              <li key={s.title} className="premium-step relative rounded-3xl p-5 pl-6">
                <span aria-hidden className="absolute left-0 top-1.5 h-2.5 w-2.5 rounded-full bg-[#f96302] ring-4 ring-[#ffe8d9]" />
                {i < steps.length - 1 && (
                  <span aria-hidden className="absolute left-[4px] top-6 hidden h-[calc(100%-8px)] w-px bg-[#ffd9c2] sm:block lg:hidden" />
                )}
                <p className="relative text-[15px] font-extrabold tracking-tight text-white">{i + 1}. {s.title}</p>
                <p className="relative mt-1 text-[12.5px] leading-relaxed text-white/65">{s.desc}</p>
              </li>
            ))}
          </ol>
          <p className="relative mt-5 flex items-start gap-2 border-t border-white/15 pt-4 text-[12.5px] leading-relaxed text-white/70">
            <PhoneCall size={15} className="mt-0.5 shrink-0 text-[#f2a03d]" />
            {bn
              ? 'Reseller ক্রেতাকে কল করে confirm করবে, তারপর RibhLife order manage করবে। Delivered হলেই commission wallet-এ, bKash-এ payment।'
              : 'The reseller calls the buyer to confirm, then RibhLife manages the order. Commission lands in your wallet on delivery, paid by bKash.'}
          </p>
        </div>

        <div className="mt-4 grid gap-3 md:grid-cols-3">
          <Link to="/cashback" className="card saas-card flex items-center gap-3 p-4">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-[10px] bg-[#fff4ec] text-[#f96302]"><BadgePercent size={19} /></span>
            <span><b className="block text-[13.5px] tracking-tight text-[#0b1e3a]">{bn ? 'ক্যাশব্যাক কীভাবে পাবেন' : 'How Cashback Works'}</b>
            <span className="text-[12px] text-[#5b6b7f]">{bn ? 'Delivery ও return সময় শেষে wallet-এ' : 'Credited after delivery and the return window'}</span></span>
          </Link>
          <Link to="/products" className="card saas-card flex items-center gap-3 p-4">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-[10px] bg-[#fff4ec] text-[#f96302]"><Users size={19} /></span>
            <span><b className="block text-[13.5px] tracking-tight text-[#0b1e3a]">{bn ? 'সব পণ্য' : 'All Products'}</b>
            <span className="text-[12px] text-[#5b6b7f]">{bn ? 'Shop-এর সব product এক জায়গায়' : 'Every shop product in one place'}</span></span>
          </Link>
          <Link to="/usa" className="card saas-card flex items-center gap-3 p-4">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-[10px] bg-[#fff4ec] text-[#f96302]"><LayoutGrid size={19} /></span>
            <span><b className="block text-[13.5px] tracking-tight text-[#0b1e3a]">Ribhly (USA)</b>
            <span className="text-[12px] text-[#5b6b7f]">{bn ? 'USA affiliate finds আলাদা page-এ' : 'USA affiliate finds on their own page'}</span></span>
          </Link>
        </div>

        <div className="mt-8 grid gap-3 md:grid-cols-3">
          {[
            { icon: Wallet, t: bn ? 'দ্রুত payment' : 'Fast payments', d: bn ? 'Delivered order-এর commission wallet-এ, bKash-এ withdraw।' : 'Commission from delivered orders lands in your wallet, withdraw by bKash.' },
            { icon: Users, t: bn ? 'এক account, সব shop' : 'One account, every shop', d: bn ? 'আলাদা আলাদা shop-এর জন্য আলাদা account নয় — এক login-এই সব link ও coupon।' : 'No separate account per shop — every link and coupon in one login.' },
            { icon: ShieldCheck, t: bn ? 'Tracking ও report' : 'Tracking & reports', d: bn ? 'কোন link থেকে click, কোন order delivered, কত commission — সব dashboard-এ দেখা যাবে।' : 'Clicks, delivered orders and commission — all visible in your dashboard.' },
          ].map((b, i) => (
            <div key={b.t} className="card saas-card rl-in p-5" style={{ '--d': `${i * 80}ms` } as React.CSSProperties}>
              <span className="grid h-11 w-11 place-items-center rounded-[12px] bg-[#fff4ec] text-[#f96302]"><b.icon size={20} /></span>
              <p className="mt-3 text-[14px] font-extrabold tracking-tight text-[#0b1e3a]">{b.t}</p>
              <p className="mt-1 text-[12.5px] leading-relaxed text-[#5b6b7f]">{b.d}</p>
            </div>
          ))}
        </div>

        <div className="mt-10">
          <SectionHead title={bn ? 'সাধারণ প্রশ্ন' : 'Frequently Asked Questions'} link="/help" />
          <div className="space-y-2.5">
            {(bn ? [
              ['Reseller হতে টাকা লাগবে?', 'না। RibhLife account খুলে bKash number দিলেই reseller account তৈরি, নিজের coupon code পেয়ে যাবেন।'],
              ['Commission কখন পাবো?', 'Order delivered হলেই commission confirmed হবে। Return বা cancel হলে commission বাদ যাবে।'],
              ['ক্রেতা coupon ব্যবহার না করলে?', 'Tracking link দিয়ে order এলেও commission আপনার নামেই জমবে। Link আর coupon — দুটোই আপনার পরিচয় বহন করে।'],
              ['Order কে manage করবে?', 'আপনি ক্রেতাকে কল করে confirm করবেন, তারপর RibhLife system-এ confirm করে supplier-এর কাছে order দেবে।'],
            ] : [
              ['Does it cost anything to become a reseller?', 'No. Open a RibhLife account, add your bKash number, and you get your own coupon code.'],
              ['When do I get commission?', 'Commission is confirmed when the order is delivered. Returned or cancelled orders earn nothing.'],
              ['What if the buyer does not use my coupon?', 'Orders through your tracking link still credit you — both the link and the coupon carry your identity.'],
              ['Who manages the order?', 'You call the buyer to confirm, then RibhLife confirms in the system and places the order with the supplier.'],
            ]).map(([q, a]) => (
              <details key={q} className="card px-5 py-4">
                <summary className="text-[13.5px] font-extrabold tracking-tight text-[#0b1e3a]">{q}</summary>
                <p className="mt-1.5 text-[12.5px] leading-relaxed text-[#5b6b7f]">{a}</p>
              </details>
            ))}
          </div>
        </div>

        <div className="saas-hero mt-8 flex flex-wrap items-center justify-between gap-4 px-5 py-6 sm:px-8">
          <div className="relative z-10 flex items-center gap-3">
            <span className="grid h-11 w-11 shrink-0 place-items-center rounded-[12px] bg-white text-[#f96302] shadow-sm">
              <PackageCheck size={22} />
            </span>
            <p className="text-[15px] font-extrabold leading-snug tracking-tight text-[#0b1e3a]">
              {bn ? 'আজই reseller হোন — নিজের link, নিজের commission।' : 'Become a reseller today — your link, your commission.'}
              <span className="block text-[12px] font-semibold text-[#5b6b7f]">
                <Link2 size={12} className="mr-1 inline" />
                {bn ? 'এক account-এ ১০টা shop-এর link ও coupon।' : 'Links and coupons for all 10 shops in one account.'}
              </span>
            </p>
          </div>
          <Link to="/register"
            className="saas-btn relative z-10 inline-flex items-center gap-1.5 rounded-[10px] bg-[#f96302] px-6 py-3 text-[13.5px] font-extrabold text-white hover:bg-[#d94f00]">
            {bn ? 'ফ্রি যোগ দিন' : 'Join Free'} <ArrowRight size={15} />
          </Link>
        </div>
      </section>
    </div>
  );
}
