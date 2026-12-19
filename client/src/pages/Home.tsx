import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight, BadgePercent, Banknote, LayoutGrid, Link2, PackageCheck,
  PhoneCall, Search, ShieldCheck, Store, Truck, Users, Wallet
} from 'lucide-react';
import { useLang } from '../i18n';
import { useSite } from '../lib/site';
import { api } from '../lib/api';
import { useFetch } from '../lib/useFetch';
import ProductCard, { Product, ProductSkeletonGrid } from '../components/ProductCard';
import { CategoryIcon, SectionHead } from '../components/ui';

interface Shop {
  id: number; slug: string; name: string; niche_bn: string; icon: string;
  profit_share_pct: number; product_count: number;
}
interface Section { key: string; kind: string; items: any[] }

/* Home — Awin-like network UI (Huzaif 2026-12-19: old UI deleted,
   new Awin-like design). Hero + shop directory with filter sidebar +
   real products from /api/home + how the network works.
   Products/admin/USA data untouched — same APIs as before. */
export default function Home() {
  const { t, pick, lang } = useLang();
  const bn = lang === 'bn';
  const site = useSite();
  const { data, loading, error, reload } = useFetch<{ sections: Section[]; maxCashbackPct?: number }>('/api/home');
  const [shops, setShops] = useState<Shop[]>([]);
  const [shopQ, setShopQ] = useState('');
  const [niche, setNiche] = useState('all');
  const [audience, setAudience] = useState<'customer' | 'reseller' | 'brand'>('reseller');

  useEffect(() => {
    api.get('/api/reseller/shops').then(r => setShops(r.shops || [])).catch(() => setShops([]));
  }, []);

  const products = useMemo(() => {
    const seen = new Set<number>();
    const out: Product[] = [];
    for (const sec of data?.sections || []) {
      for (const p of (sec.items || []) as Product[]) {
        if (p && p.id && !seen.has(p.id)) { seen.add(p.id); out.push(p); }
      }
    }
    return out;
  }, [data]);

  const niches = useMemo(() => ['all', ...Array.from(new Set(shops.map(s => s.niche_bn)))], [shops]);
  const visibleShops = shops.filter(s =>
    (niche === 'all' || s.niche_bn === niche) &&
    (!shopQ.trim() || `${s.name} ${s.niche_bn}`.toLowerCase().includes(shopQ.trim().toLowerCase())));
  const maxPct = data?.maxCashbackPct;
  const cats = site?.categories || [];

  const steps = bn ? [
    { icon: Store, title: 'Shop বেছে নিন', desc: '১০টা আলাদা shop থেকে পছন্দের product নিন।' },
    { icon: Link2, title: 'Link / coupon শেয়ার করুন', desc: 'নিজের tracking link আর coupon দিয়ে post করুন।' },
    { icon: PhoneCall, title: 'কল করে confirm করুন', desc: 'ক্রেতাকে কল করে confirm, তারপর আমরা order manage করি।' },
    { icon: Wallet, title: 'Delivered হলে commission', desc: 'Delivery হলেই লাভের ভাগ wallet-এ, bKash-এ payment।' },
  ] : [
    { icon: Store, title: 'Pick a shop', desc: 'Choose products from 10 separate niche shops.' },
    { icon: Link2, title: 'Share link / coupon', desc: 'Post with your own tracking link and coupon code.' },
    { icon: PhoneCall, title: 'Call to confirm', desc: 'You call the buyer to confirm; we manage the order.' },
    { icon: Wallet, title: 'Commission on delivery', desc: 'Your profit share lands in your wallet, paid by bKash.' },
  ];

  return (
    <div className="pb-6">
      {/* ---------- hero ---------- */}
      <section className="bg-[#0b1e3a] text-white">
        <div className="container-app grid items-center gap-8 py-10 sm:py-14 lg:grid-cols-[1.15fr_.85fr]">
          <div className="rise-in">
            <div className="flex flex-wrap gap-1.5" role="tablist" aria-label={bn ? 'আপনি কে?' : 'Who are you?'}>
              {([
                ['customer', bn ? 'ক্রেতা' : 'Customers'],
                ['reseller', bn ? 'Reseller / Publisher' : 'Resellers / Publishers'],
                ['brand', bn ? 'Brand / Shop' : 'Brands / Shops'],
              ] as const).map(([key, label]) => (
                <button key={key} role="tab" aria-selected={audience === key} onClick={() => setAudience(key)}
                  className={`rounded-full px-3.5 py-1.5 text-[12px] font-extrabold transition ${audience === key ? 'bg-[#f96302] text-white' : 'bg-white/10 text-slate-200 hover:bg-white/20'}`}>
                  {label}
                </button>
              ))}
            </div>
            <h1 className="mt-4 text-[30px] font-extrabold leading-[1.12] tracking-tight sm:text-[44px]">
              {bn ? <>কেনাকাটায় ক্যাশব্যাক,<br /><span className="text-[#ff7a29]">বিক্রিতে commission।</span></>
                  : <>Cashback when you shop,<br /><span className="text-[#ff7a29]">commission when you sell.</span></>}
            </h1>
            <p className="mt-3 max-w-xl text-[14px] leading-relaxed text-slate-300 sm:text-[15px]">
              {audience === 'customer'
                ? (bn ? 'RibhLife — Profit in Every Step। কেনাকাটায় % ক্যাশব্যাক wallet-এ জমবে, COD ডেলিভারি সারাদেশে।'
                      : 'RibhLife — Profit in Every Step. Cashback in percent on your shopping, credited to your wallet, COD delivery nationwide.')
                : audience === 'brand'
                ? (bn ? 'আপনার shop RibhLife network-এ বসবে — reseller-রা বিক্রি করবে, order management আমাদের, commission শুধু delivered order-এ।'
                      : 'Your shop joins the RibhLife network — resellers sell for you, we manage orders, commission only on delivered orders.')
                : (bn ? 'RibhLife — Profit in Every Step। এক account-এ ১০টা shop, নিজের tracking link ও coupon, delivered order-এ লাভের ভাগ।'
                      : 'RibhLife — Profit in Every Step. One account, 10 shops, your own tracking link and coupon, profit share on every delivered order.')}
            </p>
            <div className="mt-6 flex flex-wrap gap-2.5">
              <Link to="/reseller" className="btn-cta px-6 py-3 text-[14px]">
                {bn ? 'Shop Directory দেখুন' : 'Browse Shop Directory'} <ArrowRight size={16} />
              </Link>
              <Link to="/store" className="inline-flex items-center gap-1.5 rounded-lg border border-white/30 px-6 py-3 text-[14px] font-bold text-white transition hover:bg-white/10">
                {bn ? 'কেনাকাটা করুন' : 'Shop Products'}
              </Link>
            </div>
            <dl className="mt-7 grid max-w-lg grid-cols-3 divide-x divide-white/15 rounded-xl border border-white/10 bg-white/5 py-3 text-center">
              <div><dt className="stat-label !text-slate-400">{bn ? 'Shop' : 'Shops'}</dt>
                <dd className="text-[20px] font-extrabold">{shops.length || 10}</dd></div>
              <div><dt className="stat-label !text-slate-400">{bn ? 'Product' : 'Products'}</dt>
                <dd className="text-[20px] font-extrabold">{shops.reduce((a, x) => a + (x.product_count || 0), 0).toLocaleString(bn ? 'bn-BD' : 'en-US') || '—'}</dd></div>
              <div><dt className="stat-label !text-slate-400">{bn ? 'লাভের ভাগ' : 'Profit share'}</dt>
                <dd className="text-[20px] font-extrabold text-[#ff7a29]">{shops[0] ? `${shops[0].profit_share_pct}%` : '60%'}</dd></div>
            </dl>
            <div className="mt-5 flex flex-wrap gap-x-6 gap-y-2 text-[12.5px] font-semibold text-slate-300">
              <span className="flex items-center gap-1.5"><Truck size={15} className="text-[#ff7a29]" /> {bn ? 'সারাদেশে COD ডেলিভারি' : 'COD delivery nationwide'}</span>
              <span className="flex items-center gap-1.5"><ShieldCheck size={15} className="text-[#ff7a29]" /> {bn ? 'Delivered হলেই commission' : 'Commission only on delivery'}</span>
              {maxPct ? <span className="flex items-center gap-1.5"><Banknote size={15} className="text-[#ff7a29]" /> {bn ? `${maxPct}% পর্যন্ত ক্যাশব্যাক` : `Up to ${maxPct}% cashback`}</span> : null}
            </div>
          </div>
          <div className="rise-in-late hidden lg:block">
            <div className="rounded-2xl border border-white/10 bg-[#13294f] p-5 shadow-lift">
              <p className="stat-label !text-slate-400">{bn ? 'কীভাবে কাজ করে' : 'How it works'}</p>
              <ol className="mt-4 space-y-4">
                {steps.map((s, i) => (
                  <li key={s.title} className="flex gap-3">
                    <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-[#f96302] text-white"><s.icon size={17} /></span>
                    <span>
                      <b className="block text-[14px]">{i + 1}. {s.title}</b>
                      <span className="text-[12.5px] leading-relaxed text-slate-400">{s.desc}</span>
                    </span>
                  </li>
                ))}
              </ol>
              <Link to="/register" className="btn-cta mt-5 w-full py-3">{bn ? 'Reseller হিসেবে যোগ দিন' : 'Join as a Reseller'}</Link>
            </div>
          </div>
        </div>
      </section>

      {/* ---------- shop directory ---------- */}
      <section className="container-app mt-10">
        <SectionHead
          title={bn ? 'Shop Directory' : 'Shop Directory'}
          sub={bn ? '১০টা আলাদা shop — প্রতিটায় আলাদা product, আলাদা commission' : '10 separate shops — each with its own products and commission'}
          link="/reseller" />
        <div className="grid gap-4 lg:grid-cols-[240px_1fr]">
          <aside className="card h-fit p-4">
            <label className="label" htmlFor="shop-search">{bn ? 'Shop খুঁজুন' : 'Search shops'}</label>
            <div className="relative">
              <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input id="shop-search" value={shopQ} onChange={e => setShopQ(e.target.value)}
                placeholder={bn ? 'নাম লিখুন…' : 'Type a name…'} className="input !pl-9" />
            </div>
            <p className="label mt-4">{bn ? 'ক্যাটাগরি' : 'Category'}</p>
            <div className="flex flex-wrap gap-1.5 lg:flex-col lg:items-stretch">
              {niches.map(n => (
                <button key={n} onClick={() => setNiche(n)}
                  className={`rounded-lg px-3 py-2 text-left text-[13px] font-semibold transition ${
                    niche === n ? 'bg-[#0b1e3a] text-white' : 'bg-slate-50 text-slate-600 hover:bg-orange-50 hover:text-[#c2410c]'}`}>
                  {n === 'all' ? (bn ? 'সব shop' : 'All shops') : n}
                </button>
              ))}
            </div>
          </aside>
          <div>
            {!shops.length ? (
              <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                {Array.from({ length: 6 }).map((_, i) => <div key={i} className="skeleton h-[132px] rounded-xl" />)}
              </div>
            ) : !visibleShops.length ? (
              <div className="card p-8 text-center text-sm font-semibold text-slate-500">
                {bn ? 'এই নামে কোনো shop নেই।' : 'No shop matches that search.'}
              </div>
            ) : (
              <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                {visibleShops.map(s => (
                  <article key={s.id} className="card flex flex-col p-4 transition hover:border-[#ffd0ae] hover:shadow-lift">
                    <div className="flex items-start gap-3">
                      <span className="grid h-11 w-11 shrink-0 place-items-center rounded-lg bg-orange-50 text-[22px]">{s.icon}</span>
                      <div className="min-w-0 flex-1">
                        <h3 className="truncate text-[15px] font-extrabold text-[#0b1e3a]">{s.name}</h3>
                        <p className="truncate text-[12px] font-semibold text-slate-500">{s.niche_bn}</p>
                      </div>
                      <span className="chip shrink-0 bg-[#0b1e3a] text-white">{bn ? 'Internal' : 'Internal'}</span>
                    </div>
                    <dl className="mt-3 grid grid-cols-2 gap-2 border-t border-slate-100 pt-3 text-[12px]">
                      <div>
                        <dt className="stat-label">{bn ? 'লাভের ভাগ' : 'Profit share'}</dt>
                        <dd className="mt-0.5 text-[15px] font-extrabold text-[#c2410c]">{s.profit_share_pct}%</dd>
                      </div>
                      <div>
                        <dt className="stat-label">{bn ? 'Product' : 'Products'}</dt>
                        <dd className="mt-0.5 text-[15px] font-extrabold text-[#0b1e3a]">{s.product_count.toLocaleString(bn ? 'bn-BD' : 'en-US')}</dd>
                      </div>
                    </dl>
                    <ul className="mt-3 space-y-1 border-t border-slate-100 pt-3 text-[11.5px] font-semibold text-slate-500">
                      <li className="flex justify-between"><span>{bn ? 'Tracking' : 'Tracking'}</span><b className="text-slate-700">{bn ? 'Link + coupon' : 'Link + coupon'}</b></li>
                      <li className="flex justify-between"><span>{bn ? 'Validation' : 'Validation'}</span><b className="text-slate-700">{bn ? 'Delivered হলে' : 'On delivery'}</b></li>
                      <li className="flex justify-between"><span>{bn ? 'Payment' : 'Payment'}</span><b className="text-slate-700">bKash</b></li>
                    </ul>
                    <div className="mt-3 flex gap-2">
                      <Link to={`/reseller/${s.slug}`} className="btn-cta flex-1">{bn ? 'Get Links' : 'Get Links'}</Link>
                      <Link to="/reseller" className="btn-ghost flex-1">{bn ? 'Join Program' : 'Join Program'}</Link>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* ---------- categories ---------- */}
      {cats.length > 0 && (
        <section className="container-app mt-10">
          <SectionHead title={bn ? 'ক্যাটাগরি' : 'Categories'} link="/products" />
          <div className="no-scrollbar -mx-3.5 flex gap-2.5 overflow-x-auto px-3.5 pb-1 sm:mx-0 sm:grid sm:grid-cols-4 sm:px-0 lg:grid-cols-6">
            {cats.slice(0, 12).map(c => (
              <Link key={c.slug} to={`/category/${c.slug}`}
                className="card flex w-[132px] shrink-0 items-center gap-2.5 p-3 transition hover:border-[#ffd0ae] sm:w-auto">
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-orange-50 text-[#f96302]"><CategoryIcon slug={c.slug} size={18} /></span>
                <span className="line-2 text-[12.5px] font-bold leading-tight text-slate-700">{pick(c, 'name')}</span>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* ---------- products ---------- */}
      <section className="container-app mt-10">
        <SectionHead
          title={bn ? 'জনপ্রিয় product' : 'Popular Products'}
          sub={bn ? 'কিনলে % ক্যাশব্যাক wallet-এ জমবে' : 'Cashback in percent credited to your wallet'}
          link="/products?sort=popular" />
        {loading && !data ? <ProductSkeletonGrid n={8} />
          : error && !data ? (
            <div className="card mx-auto max-w-md p-6 text-center">
              <p className="text-sm font-bold text-slate-700">{bn ? 'Product লোড করা যায়নি।' : 'Products could not load.'}</p>
              <button onClick={reload} className="btn-cta mt-3">{bn ? 'আবার চেষ্টা করুন' : 'Retry'}</button>
            </div>
          ) : products.length ? (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
              {products.slice(0, 12).map(p => <ProductCard key={p.id} p={p} />)}
            </div>
          ) : null}
        <div className="mt-6 text-center">
          <Link to="/products" className="btn-navy px-8 py-3">{bn ? 'সব product দেখুন' : 'View All Products'} <ArrowRight size={15} /></Link>
        </div>
      </section>

      {/* ---------- how it works (mobile / below fold) ---------- */}
      <section className="container-app mt-12">
        <SectionHead title={bn ? 'Reseller system কীভাবে কাজ করে' : 'How the Reseller System Works'} link="/reseller" />
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {steps.map((s, i) => (
            <div key={s.title} className="card p-5">
              <span className="grid h-11 w-11 place-items-center rounded-lg bg-[#0b1e3a] text-white"><s.icon size={20} /></span>
              <p className="mt-3 text-[14px] font-extrabold text-[#0b1e3a]">{i + 1}. {s.title}</p>
              <p className="mt-1 text-[12.5px] leading-relaxed text-slate-500">{s.desc}</p>
            </div>
          ))}
        </div>
        <div className="mt-4 grid gap-3 md:grid-cols-3">
          <Link to="/cashback" className="card flex items-center gap-3 p-4 transition hover:border-[#ffd0ae]">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-orange-50 text-[#f96302]"><BadgePercent size={19} /></span>
            <span><b className="block text-[13.5px] text-[#0b1e3a]">{bn ? 'ক্যাশব্যাক কীভাবে পাবেন' : 'How Cashback Works'}</b>
            <span className="text-[12px] text-slate-500">{bn ? 'Delivery ও return সময় শেষে wallet-এ' : 'Credited after delivery and the return window'}</span></span>
          </Link>
          <Link to="/partner-deals" className="card flex items-center gap-3 p-4 transition hover:border-[#ffd0ae]">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-orange-50 text-[#f96302]"><Users size={19} /></span>
            <span><b className="block text-[13.5px] text-[#0b1e3a]">{bn ? 'পার্টনার ডিল' : 'Partner Deals'}</b>
            <span className="text-[12px] text-slate-500">{bn ? 'পার্টনার shop-এ কিনলেও ক্যাশব্যাক' : 'Cashback at partner shops too'}</span></span>
          </Link>
          <Link to="/usa" className="card flex items-center gap-3 p-4 transition hover:border-[#ffd0ae]">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-orange-50 text-[#f96302]"><LayoutGrid size={19} /></span>
            <span><b className="block text-[13.5px] text-[#0b1e3a]">Ribhly (USA)</b>
            <span className="text-[12px] text-slate-500">{bn ? 'USA affiliate finds আলাদা page-এ' : 'USA affiliate finds on their own page'}</span></span>
          </Link>
        </div>
        <div className="mt-8 grid gap-3 md:grid-cols-3">
          {[
            { icon: Wallet, t: bn ? 'দ্রুত payment' : 'Fast payments', d: bn ? 'Delivered order-এর commission wallet-এ, bKash-এ withdraw।' : 'Commission from delivered orders lands in your wallet, withdraw by bKash.' },
            { icon: Users, t: bn ? 'এক account, সব shop' : 'One account, every shop', d: bn ? 'আলাদা আলাদা shop-এর জন্য আলাদা account নয় — এক login-এই সব link ও coupon।' : 'No separate account per shop — every link and coupon in one login.' },
            { icon: ShieldCheck, t: bn ? 'Tracking ও report' : 'Tracking & reports', d: bn ? 'কোন link থেকে click, কোন order delivered, কত commission — সব dashboard-এ দেখা যাবে।' : 'Clicks, delivered orders and commission — all visible in your dashboard.' },
          ].map(b => (
            <div key={b.t} className="card p-5">
              <span className="grid h-11 w-11 place-items-center rounded-lg bg-orange-50 text-[#f96302]"><b.icon size={20} /></span>
              <p className="mt-3 text-[14px] font-extrabold text-[#0b1e3a]">{b.t}</p>
              <p className="mt-1 text-[12.5px] leading-relaxed text-slate-500">{b.d}</p>
            </div>
          ))}
        </div>
        <div className="mt-8">
          <SectionHead title={bn ? 'সাধারণ প্রশ্ন' : 'Frequently Asked Questions'} link="/help" />
          <div className="space-y-2">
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
              <details key={q} className="card px-4 py-3">
                <summary className="text-[13.5px] font-extrabold text-[#0b1e3a]">{q}</summary>
                <p className="mt-1.5 text-[12.5px] leading-relaxed text-slate-500">{a}</p>
              </details>
            ))}
          </div>
        </div>
        <div className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-xl bg-[#0b1e3a] p-5 text-white sm:p-6">
          <div className="flex items-center gap-3">
            <PackageCheck size={26} className="shrink-0 text-[#ff7a29]" />
            <p className="text-[14px] font-bold leading-snug">
              {bn ? 'আজই reseller হোন — নিজের link, নিজের commission।' : 'Become a reseller today — your link, your commission.'}
            </p>
          </div>
          <Link to="/register" className="btn-cta px-6 py-3">{bn ? 'যোগ দিন' : 'Join Now'} <ArrowRight size={15} /></Link>
        </div>
      </section>
    </div>
  );
}
