import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  ArrowRight, Crown, Headset, Leaf, PackageSearch, RotateCcw,
  ShieldCheck, ShoppingBag, TrendingUp, Truck, Users
} from 'lucide-react';
import { useLang } from '../i18n';
import { api } from '../lib/api';
import { useSite } from '../lib/site';
import { APPLE_EASE } from '../components/motion';
import { CategoryIcon, ShopLogo } from '../components/ui';
import ProductCard, { Product, ProductSkeletonGrid } from '../components/ProductCard';

interface Shop {
  id: number; slug: string; name: string; niche_bn: string; icon: string;
  profit_share_pct: number; product_count: number;
}

/* RibhLife home — ChatGPT picture design (Huzaif 2026-12-20:
   "ei picture er moto ui design koro"): teal header, mint hero
   "Shop. Share. Earn.", Shop by Category tiles, Featured Shops,
   Trending Products, reseller banner, trust row, dark-teal footer.
   Real shops/products only; no fake rating, no cashback promise
   (cashback OFF), no girl's face — real product collage instead. */

const NICHE_EN: Record<string, string> = {
  'techpulse-bd': 'Tech & Gadgets', 'rannaghor-hub': 'Kitchen Essentials',
  'ghursaj': 'Home Living', 'glownext-bd': 'Beauty & Care',
  'deshattire': "Women's Fashion", 'urbanthread-bd': "Men's Fashion",
  'chotemoni': 'Kids Collection', 'carrycraft': 'Bags & Accessories',
  'fitmove-bd': 'Fitness & Sports', 'sheetbazar-bd': 'Winter Collection',
};
const nicheEn = (s: Shop) => NICHE_EN[s.slug] || s.niche_bn;

function SectionHead({ title, to, linkLabel }: { title: string; to: string; linkLabel: string }) {
  return (
    <div className="mb-4 flex items-end justify-between gap-4">
      <h2 className="text-[20px] font-black tracking-tight text-[#0b3436] sm:text-[24px]">{title}</h2>
      <Link to={to} className="flex shrink-0 items-center gap-1 text-[13px] font-extrabold text-[#087f72] hover:underline">
        {linkLabel} <ArrowRight size={14} />
      </Link>
    </div>
  );
}

export default function Home() {
  const { lang, pick } = useLang();
  const bn = lang === 'bn';
  const site = useSite();
  const [shops, setShops] = useState<Shop[]>([]);
  const [products, setProducts] = useState<Product[] | null>(null);

  useEffect(() => {
    api.get('/api/reseller/shops').then(r => setShops(r.shops || [])).catch(() => setShops([]));
    api.get<Product[]>('/api/products?type=direct&limit=60')
      .then(r => setProducts((Array.isArray(r) ? r : (r as any).products || [])
        .filter((p: Product) => (p.stock ?? 0) > 0 && p.images?.[0])))
      .catch(() => setProducts([]));
  }, []);

  const categories = (site?.categories || []).filter(c => (c.product_count ?? 1) > 0).slice(0, 10);
  const trending = useMemo(() => {
    if (!products) return [];
    const seen = new Set<string>(); const out: Product[] = [];
    for (const p of products) {
      const k = p.category?.slug || 'x';
      if (seen.has(k) && out.length >= 6) continue;
      seen.add(k); out.push(p);
      if (out.length >= 12) break;
    }
    return out;
  }, [products]);
  const heroImgs = trending.slice(0, 3);
  const totalProducts = shops.reduce((a, x) => a + (x.product_count || 0), 0);
  const share = shops[0]?.profit_share_pct ?? 60;

  return (
    <div className="bg-[#f4f7f7]" data-no-reveal>
      {/* ---------- mint hero: Shop. Share. Earn. ---------- */}
      <section className="relative overflow-hidden bg-gradient-to-br from-[#e8f6f3] via-[#d7efe9] to-[#bfe6dd]">
        <Leaf aria-hidden className="absolute -left-6 top-10 h-36 w-36 rotate-[24deg] text-[#087f72]/10" />
        <Leaf aria-hidden className="absolute bottom-6 left-[42%] hidden h-24 w-24 -rotate-[30deg] text-[#087f72]/10 lg:block" />
        <div className="container-app relative grid items-center gap-10 py-10 sm:py-14 lg:grid-cols-[1.05fr_.95fr] lg:py-16">
          <div>
            <motion.p initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, ease: APPLE_EASE }}
              className="flex items-center gap-2 text-[26px] font-black tracking-tight text-[#0b3436] sm:text-[32px]">
              <span className="grid h-9 w-9 place-items-center rounded-xl bg-[#087f72] text-white"><Leaf size={19} /></span>
              RibhLife
            </motion.p>
            <motion.h1 initial={{ opacity: 0, y: 26 }} animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.75, delay: 0.08, ease: APPLE_EASE }}
              className="mt-3 text-[40px] font-black leading-[1.05] tracking-[-.03em] text-[#0b3436] sm:text-[56px]">
              {bn ? <>কিনুন। শেয়ার করুন।<br /><span className="text-[#e8890c]">আয় করুন।</span></>
                  : <>Shop. Share. <span className="text-[#e8890c]">Earn.</span></>}
            </motion.h1>
            <motion.p initial={{ opacity: 0, y: 22 }} animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.7, delay: 0.18, ease: APPLE_EASE }}
              className="mt-4 max-w-md text-[15px] font-medium leading-relaxed text-[#33565a] sm:text-[17px]">
              {bn
                ? '১০টি আলাদা শপের পণ্য কিনুন, বন্ধুদের সঙ্গে শেয়ার করুন আর ডেলিভারি হওয়া অর্ডারে কমিশন আয় করুন।'
                : 'Discover products from 10 separate shops, share with friends and earn commission on delivered orders.'}
            </motion.p>
            <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.7, delay: 0.28, ease: APPLE_EASE }}
              className="mt-7 flex flex-wrap gap-3">
              <Link to="/products"
                className="inline-flex items-center gap-2 rounded-full bg-[#087f72] px-7 py-3.5 text-[15px] font-extrabold text-white shadow-lg shadow-[#087f72]/30 transition hover:bg-[#075e59] active:scale-[.97]">
                {bn ? 'কেনাকাটা করুন' : 'Shop Now'} <ArrowRight size={17} />
              </Link>
              <Link to="/register"
                className="inline-flex items-center gap-2 rounded-full border-2 border-[#087f72]/40 bg-white/70 px-7 py-3.5 text-[15px] font-extrabold text-[#075e59] transition hover:border-[#087f72] active:scale-[.97]">
                {bn ? 'রিসেলার হোন' : 'Become a Reseller'}
              </Link>
            </motion.div>
            <div className="mt-7 flex flex-wrap gap-x-6 gap-y-2 text-[13px] font-bold text-[#33565a]">
              <span className="flex items-center gap-1.5"><Truck size={16} className="text-[#087f72]" />{bn ? 'সারাদেশে ক্যাশ অন ডেলিভারি' : 'Cash on Delivery nationwide'}</span>
              <span className="flex items-center gap-1.5"><ShieldCheck size={16} className="text-[#087f72]" />{bn ? 'ডেলিভারিতেই কমিশন' : 'Commission only on delivery'}</span>
            </div>
          </div>

          {/* right: premium card + real product collage (faceless) */}
          <motion.div initial={{ opacity: 0, y: 36 }} animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.85, delay: 0.2, ease: APPLE_EASE }}
            className="relative mx-auto w-full max-w-[480px] pb-10">
            <div className="grid grid-cols-3 gap-3">
              {(heroImgs.length ? heroImgs : [null, null, null]).map((p, i) => (
                <div key={p?.id ?? i}
                  className={`overflow-hidden rounded-3xl bg-white shadow-xl shadow-[#075e59]/15 ring-1 ring-black/5 ${i === 1 ? 'mt-8' : ''}`}>
                  {p
                    ? <Link to={`/product/${p.slug}`} aria-label={pick(p, 'name')}>
                        <img src={p.images[0]} alt={pick(p, 'name')} className="aspect-[3/4] w-full object-contain p-2" loading="lazy" />
                      </Link>
                    : <div className="skeleton aspect-[3/4] w-full" />}
                </div>
              ))}
            </div>
            <div className="absolute bottom-0 left-1/2 flex w-[94%] -translate-x-1/2 items-center gap-3 rounded-2xl bg-[#0b3436] px-5 py-4 text-white shadow-2xl shadow-[#0b3436]/40 sm:left-auto sm:right-0 sm:w-auto sm:translate-x-0">
              <Crown size={26} className="shrink-0 text-[#f4c542]" />
              <div>
                <p className="text-[14px] font-black leading-tight">Premium Shopping Experience</p>
                <p className="mt-0.5 text-[12px] font-semibold text-white/70">
                  {shops.length || 10} {bn ? 'শপ' : 'shops'}
                  {totalProducts > 0 && <> · {totalProducts.toLocaleString()} {bn ? 'পণ্য' : 'products'}</>}
                  {' '}· {bn ? `নিট লাভের ${share}% পর্যন্ত` : `up to ${share}% of net profit`}
                </p>
              </div>
              <ShoppingBag size={22} className="ml-2 shrink-0 text-[#7fd1c4]" />
            </div>
          </motion.div>
        </div>
      </section>

      {/* ---------- Shop by Category ---------- */}
      <section className="container-app py-9 sm:py-12">
        <SectionHead title={bn ? 'ক্যাটাগরি অনুযায়ী কিনুন' : 'Shop by Category'} to="/products" linkLabel={bn ? 'সব দেখুন' : 'View All'} />
        <div className="grid grid-cols-5 gap-2.5 sm:gap-3 lg:grid-cols-10">
          {(categories.length ? categories : shops.map(s => ({
            slug: '', name_en: nicheEn(s), name_bn: s.niche_bn, product_count: s.product_count,
          }))).slice(0, 10).map((c, i) => (
            <Link key={`${c.slug}-${i}`} to={c.slug ? `/category/${c.slug}` : '/products'}
              className="group flex flex-col items-center gap-2 rounded-2xl border border-[#dce8e6] bg-white px-1.5 py-4 text-center shadow-sm transition hover:-translate-y-0.5 hover:border-[#087f72]/50 hover:shadow-md">
              <span className="grid h-12 w-12 place-items-center rounded-2xl bg-[#e8f6f3] text-[#087f72] transition group-hover:bg-[#087f72] group-hover:text-white sm:h-14 sm:w-14">
                <CategoryIcon slug={c.slug} size={24} />
              </span>
              <span className="line-2 text-[11px] font-bold leading-tight text-[#0b3436] sm:text-[12px]">{pick(c, 'name')}</span>
            </Link>
          ))}
        </div>
      </section>

      {/* ---------- Featured Shops ---------- */}
      <section className="container-app pb-9 sm:pb-12">
        <SectionHead title={bn ? 'আমাদের শপসমূহ' : 'Featured Shops'} to="/reseller" linkLabel={bn ? 'শপ দেখুন' : 'Explore Shops'} />
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-5">
          {shops.map(sh => (
            <Link key={sh.id} to={`/shop/${sh.slug}`}
              className="group overflow-hidden rounded-3xl border border-[#dce8e6] bg-white shadow-sm transition hover:-translate-y-1 hover:shadow-xl hover:shadow-[#075e59]/10">
              <div className="flex items-center justify-between bg-gradient-to-br from-[#087f72] to-[#0b3436] px-4 py-4">
                <ShopLogo name={sh.name} slug={sh.slug} size="lg" />
                <span className="rounded-full bg-white/15 px-2.5 py-1 text-[11px] font-extrabold text-white">
                  {sh.product_count.toLocaleString()} {bn ? 'পণ্য' : 'products'}
                </span>
              </div>
              <div className="px-4 py-3.5">
                <b className="block truncate text-[15px] font-black tracking-tight text-[#0b3436] group-hover:text-[#087f72]">{sh.name}</b>
                <span className="mt-0.5 block truncate text-[12.5px] font-semibold text-[#5b7377]">{bn ? sh.niche_bn : nicheEn(sh)}</span>
                <span className="mt-2.5 inline-block rounded-full bg-[#e8f6f3] px-2.5 py-1 text-[11px] font-extrabold text-[#075e59]">
                  {bn ? `নিট লাভের ${sh.profit_share_pct}% পর্যন্ত` : `Up to ${sh.profit_share_pct}% of net profit`}
                </span>
              </div>
            </Link>
          ))}
          {!shops.length && Array.from({ length: 10 }).map((_, i) => <div key={i} className="skeleton h-[168px] rounded-3xl" />)}
        </div>
      </section>

      {/* ---------- Trending Products ---------- */}
      <section className="container-app pb-9 sm:pb-12">
        <SectionHead title={bn ? 'জনপ্রিয় পণ্য' : 'Trending Products'} to="/products" linkLabel={bn ? 'সব দেখুন' : 'View All'} />
        {products === null
          ? <ProductSkeletonGrid n={6} />
          : trending.length
            ? <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-6">
                {trending.map(p => <ProductCard key={p.id} p={p} />)}
              </div>
            : <p className="rounded-3xl border border-[#dce8e6] bg-white p-10 text-center font-bold text-[#5b7377]">
                {bn ? 'পণ্য লোড হচ্ছে…' : 'Products are loading…'}
              </p>}
      </section>

      {/* ---------- Reseller banner ---------- */}
      <section className="container-app pb-9 sm:pb-12">
        <div className="relative overflow-hidden rounded-[28px] bg-gradient-to-r from-[#075e59] via-[#087f72] to-[#0b3436] px-6 py-8 text-white shadow-xl shadow-[#075e59]/25 sm:px-10 sm:py-10">
          <TrendingUp aria-hidden className="absolute -right-4 -top-6 h-44 w-44 text-white/10" />
          <div className="relative flex flex-wrap items-center gap-6">
            <span className="grid h-16 w-16 shrink-0 place-items-center rounded-3xl bg-white/15 ring-1 ring-white/25">
              <Users size={30} className="text-[#f4c542]" />
            </span>
            <div className="min-w-[220px] flex-1">
              <p className="flex items-center gap-1.5 text-[12px] font-extrabold uppercase tracking-[.18em] text-[#f4c542]">
                <Crown size={14} /> RibhLife Reseller Program
              </p>
              <h2 className="mt-1.5 text-[24px] font-black leading-tight tracking-tight sm:text-[30px]">
                {bn ? 'পণ্য শেয়ার করুন। সফল বিক্রিতে আয় করুন।' : 'Share products. Earn from successful sales.'}
              </h2>
              <p className="mt-1.5 text-[14px] font-medium text-white/75">
                {bn
                  ? `ডেলিভারি হওয়া অর্ডারে নিট লাভের ${share}% পর্যন্ত কমিশন।`
                  : `Earn up to ${share}% of net profit on every delivered order.`}
              </p>
            </div>
            <Link to="/register"
              className="inline-flex shrink-0 items-center gap-2 rounded-full bg-[#f4c542] px-7 py-3.5 text-[15px] font-black text-[#0b3436] shadow-lg transition hover:bg-[#ffd166] active:scale-[.97]">
              {bn ? 'যোগ দিন' : 'Join Now'} <ArrowRight size={17} />
            </Link>
          </div>
        </div>
      </section>

      {/* ---------- trust row ---------- */}
      <section className="border-t border-[#dce8e6] bg-white">
        <div className="container-app grid grid-cols-2 gap-5 py-8 lg:grid-cols-4">
          {[
            { icon: Truck, t: bn ? 'ক্যাশ অন ডেলিভারি' : 'Cash on Delivery', d: bn ? 'নিশ্চিন্তে অর্ডার করুন' : 'Shop with confidence' },
            { icon: RotateCcw, t: bn ? 'সহজ রিটার্ন' : 'Easy Returns', d: bn ? 'রিটার্ন নীতি দেখুন' : 'See our return policy' },
            { icon: PackageSearch, t: bn ? 'অর্ডার ট্র্যাকিং' : 'Order Tracking', d: bn ? 'যেকোনো সময় অবস্থা দেখুন' : 'Track your order anytime' },
            { icon: Headset, t: bn ? 'সাপোর্ট' : 'Support', d: 'ribhlife@gmail.com' },
          ].map(x => (
            <div key={x.t} className="flex items-center gap-3">
              <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-[#e8f6f3] text-[#087f72]"><x.icon size={21} /></span>
              <div className="min-w-0">
                <b className="block truncate text-[13.5px] font-extrabold text-[#0b3436]">{x.t}</b>
                <span className="block truncate text-[12px] font-semibold text-[#5b7377]">{x.d}</span>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
