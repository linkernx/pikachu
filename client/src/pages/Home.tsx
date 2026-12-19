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
const TILE = ['bg-rose-50 text-rose-900', 'bg-amber-50 text-amber-700', 'bg-emerald-50 text-emerald-700',
  'bg-pink-50 text-pink-700', 'bg-rose-50 text-rose-900', 'bg-sky-50 text-sky-700',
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
    { title: 'Join Free', desc: 'Quick registration' },
    { title: 'Choose Shop', desc: 'Select from 10 shops' },
    { title: 'Share Link', desc: 'Post tracking link & coupon' },
    { title: 'Earn on Delivery', desc: 'Get paid on confirmed delivery' },
  ] : [
    { title: 'Join Free', desc: 'Quick registration' },
    { title: 'Choose Shop', desc: 'Select from 10 shops' },
    { title: 'Share Link', desc: 'Post tracking link & coupon' },
    { title: 'Earn on Delivery', desc: 'Get paid on confirmed delivery' },
  ];

  return (
    <div className="pb-8">
      {/* ---------- hero (reference screen 1) ---------- */}
      <section className="container-app pt-4 sm:pt-8">
        <div className="saas-hero rl-in px-5 py-7 sm:px-10 sm:py-12">
          <div className="relative z-10 max-w-2xl">
            <h1 className="text-[30px] font-extrabold leading-[1.12] tracking-tight text-[#1d1d1f] sm:text-[48px]">
              {bn ? <>এক Network।<br />আয়ের আরো পথ।</> : <>One Network.<br />More Ways to Earn.</>}
            </h1>
            <p className="mt-3 max-w-xl text-[13.5px] leading-relaxed text-[#424245] sm:text-[15px]">
              {bn
                ? 'Product খুঁজুন, link শেয়ার করুন, commission আয় করুন। কেনাকাটায় % ক্যাশব্যাকও wallet-এ জমবে।'
                : 'Discover products, share links, earn commission. Cashback in percent on your shopping too.'}
            </p>
            <div className="mt-5 flex flex-wrap gap-2.5">
              <Link to="/reseller"
                className="saas-btn inline-flex items-center gap-1.5 rounded-[10px] bg-[#7f1424] px-5 py-3 text-[13.5px] font-extrabold text-white hover:bg-[#64101d]">
                {bn ? 'Explore Programs' : 'Explore Programs'}
              </Link>
              <Link to="/register"
                className="saas-btn inline-flex items-center gap-1.5 rounded-[10px] border border-[#e3c9cc] bg-white/80 px-5 py-3 text-[13.5px] font-extrabold text-[#1d1d1f] hover:border-[#7f1424] hover:text-[#7f1424]">
                {bn ? 'Join as Reseller' : 'Join as Reseller'}
              </Link>
            </div>
            <dl className="mt-6 flex max-w-md items-center gap-6 text-left">
              <div>
                <dd className="text-[19px] font-extrabold tracking-tight text-[#1d1d1f]">{shops.length || 10}</dd>
                <dt className="text-[11px] font-semibold text-[#6e6e73]">{bn ? 'Shops' : 'Shops'}</dt>
              </div>
              <div>
                <dd className="text-[19px] font-extrabold tracking-tight text-[#1d1d1f]">
                  {totalProducts ? totalProducts.toLocaleString(bn ? 'bn-BD' : 'en-US') : '—'}
                </dd>
                <dt className="text-[11px] font-semibold text-[#6e6e73]">{bn ? 'Products' : 'Products'}</dt>
              </div>
              <div>
                <dd className="text-[19px] font-extrabold tracking-tight text-[#7f1424]">{share}%</dd>
                <dt className="text-[11px] font-semibold text-[#6e6e73]">{bn ? 'Net Profit share' : 'Net Profit share'}</dt>
              </div>
            </dl>
            <div className="mt-4 flex flex-wrap gap-x-5 gap-y-1.5 text-[12px] font-semibold text-[#424245]">
              <span className="flex items-center gap-1.5"><Truck size={14} className="text-[#7f1424]" /> {bn ? 'সারাদেশে COD ডেলিভারি' : 'COD delivery nationwide'}</span>
              <span className="flex items-center gap-1.5"><ShieldCheck size={14} className="text-[#7f1424]" /> {bn ? 'Delivered হলেই commission' : 'Commission only on delivery'}</span>
            </div>
          </div>
        </div>
      </section>

      {/* ---------- explore our 10 shops (reference screen 1) ---------- */}
      <section className="container-app mt-8 sm:mt-12">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="text-[20px] font-extrabold tracking-tight text-[#1d1d1f] sm:text-[24px]">
              {bn ? 'Explore Our 10 Shops' : 'Explore Our 10 Shops'}
            </h2>
            <p className="mt-0.5 text-[12.5px] font-medium text-[#6e6e73]">
              {bn ? 'Trusted Internal Shops' : 'Trusted Internal Shops'}
            </p>
          </div>
          <div className="relative w-full sm:w-64">
            <Search size={15} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[#86868b]" />
            <input value={shopQ} onChange={e => setShopQ(e.target.value)}
              placeholder={bn ? 'Shop খুঁজুন…' : 'Search shops…'} aria-label={bn ? 'Shop খুঁজুন' : 'Search shops'}
              className="w-full rounded-full border border-[#ece7e7] bg-white py-2.5 pl-10 pr-4 text-[13px] font-medium outline-none transition focus:border-[#7f1424] focus:ring-4 focus:ring-[#7f1424]/10" />
          </div>
        </div>

        <div className="no-scrollbar -mx-4 mt-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:px-0">
          {niches.map(n => (
            <button key={n} onClick={() => setNiche(n)}
              className={`saas-pill shrink-0 rounded-full px-4 py-2 text-[12.5px] font-bold ${
                niche === n ? 'bg-[#7f1424] text-white shadow-[0_10px_20px_-12px_rgba(127,20,36,.8)]'
                            : 'border border-[#ece7e7] bg-white text-[#424245] hover:border-[#e3c9cc] hover:text-[#7f1424]'}`}>
              {n === 'all' ? (bn ? 'All Programs' : 'All Programs') : n}
            </button>
          ))}
        </div>

        {!shops.length ? (
          <div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
            {Array.from({ length: 8 }).map((_, i) => <div key={i} className="skeleton h-[118px] rounded-2xl" />)}
          </div>
        ) : !visibleShops.length ? (
          <div className="card mt-4 p-8 text-center text-sm font-semibold text-[#6e6e73]">
            {bn ? 'এই নামে কোনো shop নেই।' : 'No shop matches that search.'}
          </div>
        ) : (
          <div className="mt-4 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
            {visibleShops.map((s, i) => {
              const Icon = SHOP_ICON[s.slug] || Store;
              return (
                <Link key={s.id} to={`/reseller/${s.slug}`}
                  className="card saas-card rl-in group block p-4" style={{ '--d': `${i * 65}ms` } as React.CSSProperties}>
                  <span className={`grid h-10 w-10 place-items-center rounded-[10px] ${TILE[i % TILE.length]}`}>
                    <Icon size={19} strokeWidth={1.9} />
                  </span>
                  <h3 className="mt-3 truncate text-[14.5px] font-extrabold tracking-tight text-[#1d1d1f]">{s.name}</h3>
                  <p className="truncate text-[11.5px] font-medium text-[#6e6e73]">{nicheEn(s)}</p>
                  <p className="mt-2 flex flex-wrap items-center gap-1.5">
                    <span className="rounded-md bg-[#f9e3e1] px-1.5 py-0.5 text-[10.5px] font-extrabold text-[#7f1424]">
                      Up to {s.profit_share_pct}% of Net Profit
                    </span>
                    <span className="text-[10.5px] font-semibold text-[#86868b]">
                      {s.product_count.toLocaleString(bn ? 'bn-BD' : 'en-US')} {bn ? 'Items' : 'Items'}
                    </span>
                  </p>
                  <span className="mt-2.5 flex items-center gap-1 text-[12.5px] font-extrabold text-[#7f1424]">
                    {bn ? 'View Shop' : 'View Shop'}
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
        <SectionHead title={bn ? 'How It Works' : 'How It Works'} link="/reseller" />
        <div className="card rl-in p-5 sm:p-7">
          <ol className="grid gap-x-8 gap-y-5 sm:grid-cols-2 lg:grid-cols-4">
            {steps.map((s, i) => (
              <li key={s.title} className="relative pl-6">
                <span aria-hidden className="absolute left-0 top-1.5 h-2.5 w-2.5 rounded-full bg-[#7f1424] ring-4 ring-[#f9e3e1]" />
                {i < steps.length - 1 && (
                  <span aria-hidden className="absolute left-[4px] top-6 hidden h-[calc(100%-8px)] w-px bg-[#f0d7da] sm:block lg:hidden" />
                )}
                <p className="text-[14px] font-extrabold tracking-tight text-[#1d1d1f]">{i + 1}. {s.title}</p>
                <p className="mt-0.5 text-[12.5px] leading-relaxed text-[#6e6e73]">{s.desc}</p>
              </li>
            ))}
          </ol>
          <p className="mt-5 flex items-start gap-2 border-t border-[#f3ecec] pt-4 text-[12.5px] leading-relaxed text-[#6e6e73]">
            <PhoneCall size={15} className="mt-0.5 shrink-0 text-[#7f1424]" />
            {bn
              ? 'Reseller ক্রেতাকে কল করে confirm করবে, তারপর RibhLife order manage করবে। Delivered হলেই commission wallet-এ, bKash-এ payment।'
              : 'The reseller calls the buyer to confirm, then RibhLife manages the order. Commission lands in your wallet on delivery, paid by bKash.'}
          </p>
        </div>

        <div className="mt-4 grid gap-3 md:grid-cols-3">
          <Link to="/cashback" className="card saas-card flex items-center gap-3 p-4">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-[10px] bg-[#fdf3f2] text-[#7f1424]"><BadgePercent size={19} /></span>
            <span><b className="block text-[13.5px] tracking-tight text-[#1d1d1f]">{bn ? 'ক্যাশব্যাক কীভাবে পাবেন' : 'How Cashback Works'}</b>
            <span className="text-[12px] text-[#6e6e73]">{bn ? 'Delivery ও return সময় শেষে wallet-এ' : 'Credited after delivery and the return window'}</span></span>
          </Link>
          <Link to="/products" className="card saas-card flex items-center gap-3 p-4">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-[10px] bg-[#fdf3f2] text-[#7f1424]"><Users size={19} /></span>
            <span><b className="block text-[13.5px] tracking-tight text-[#1d1d1f]">{bn ? 'সব পণ্য' : 'All Products'}</b>
            <span className="text-[12px] text-[#6e6e73]">{bn ? 'Shop-এর সব product এক জায়গায়' : 'Every shop product in one place'}</span></span>
          </Link>
          <Link to="/usa" className="card saas-card flex items-center gap-3 p-4">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-[10px] bg-[#fdf3f2] text-[#7f1424]"><LayoutGrid size={19} /></span>
            <span><b className="block text-[13.5px] tracking-tight text-[#1d1d1f]">Ribhly (USA)</b>
            <span className="text-[12px] text-[#6e6e73]">{bn ? 'USA affiliate finds আলাদা page-এ' : 'USA affiliate finds on their own page'}</span></span>
          </Link>
        </div>

        <div className="mt-8 grid gap-3 md:grid-cols-3">
          {[
            { icon: Wallet, t: bn ? 'দ্রুত payment' : 'Fast payments', d: bn ? 'Delivered order-এর commission wallet-এ, bKash-এ withdraw।' : 'Commission from delivered orders lands in your wallet, withdraw by bKash.' },
            { icon: Users, t: bn ? 'এক account, সব shop' : 'One account, every shop', d: bn ? 'আলাদা আলাদা shop-এর জন্য আলাদা account নয় — এক login-এই সব link ও coupon।' : 'No separate account per shop — every link and coupon in one login.' },
            { icon: ShieldCheck, t: bn ? 'Tracking ও report' : 'Tracking & reports', d: bn ? 'কোন link থেকে click, কোন order delivered, কত commission — সব dashboard-এ দেখা যাবে।' : 'Clicks, delivered orders and commission — all visible in your dashboard.' },
          ].map((b, i) => (
            <div key={b.t} className="card saas-card rl-in p-5" style={{ '--d': `${i * 80}ms` } as React.CSSProperties}>
              <span className="grid h-11 w-11 place-items-center rounded-[12px] bg-[#fdf3f2] text-[#7f1424]"><b.icon size={20} /></span>
              <p className="mt-3 text-[14px] font-extrabold tracking-tight text-[#1d1d1f]">{b.t}</p>
              <p className="mt-1 text-[12.5px] leading-relaxed text-[#6e6e73]">{b.d}</p>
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
                <summary className="text-[13.5px] font-extrabold tracking-tight text-[#1d1d1f]">{q}</summary>
                <p className="mt-1.5 text-[12.5px] leading-relaxed text-[#6e6e73]">{a}</p>
              </details>
            ))}
          </div>
        </div>

        <div className="saas-hero mt-8 flex flex-wrap items-center justify-between gap-4 px-5 py-6 sm:px-8">
          <div className="relative z-10 flex items-center gap-3">
            <span className="grid h-11 w-11 shrink-0 place-items-center rounded-[12px] bg-white text-[#7f1424] shadow-sm">
              <PackageCheck size={22} />
            </span>
            <p className="text-[15px] font-extrabold leading-snug tracking-tight text-[#1d1d1f]">
              {bn ? 'আজই reseller হোন — নিজের link, নিজের commission।' : 'Become a reseller today — your link, your commission.'}
              <span className="block text-[12px] font-semibold text-[#6e6e73]">
                <Link2 size={12} className="mr-1 inline" />
                {bn ? 'এক account-এ ১০টা shop-এর link ও coupon।' : 'Links and coupons for all 10 shops in one account.'}
              </span>
            </p>
          </div>
          <Link to="/register"
            className="saas-btn relative z-10 inline-flex items-center gap-1.5 rounded-[10px] bg-[#7f1424] px-6 py-3 text-[13.5px] font-extrabold text-white hover:bg-[#64101d]">
            {bn ? 'Join Free' : 'Join Free'} <ArrowRight size={15} />
          </Link>
        </div>
      </section>
    </div>
  );
}
